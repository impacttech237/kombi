import { Hono } from 'hono';
import { z } from 'zod';
import { messageErreurZod } from '@kombi/shared';
import { creerAuth } from '../auth/auth.js';
import { effacerEntreprise } from '../services/suppression.js';
import type { AppEnv } from '../types.js';

export const compte = new Hono<AppEnv>();

compte.get('/', async (c) => {
  const u = await c.env.DB.prepare('SELECT nom, email, telephone FROM utilisateur WHERE id = ?').bind(c.get('utilisateurId')).first();
  return c.json(u ?? {});
});

const zProfil = z.object({ nom: z.string().trim().min(1, 'Nom requis').max(120), telephone: z.string().trim().max(32).nullish() });
compte.patch('/', async (c) => {
  const corps = zProfil.safeParse(await c.req.json().catch(() => null));
  if (!corps.success) return c.json({ erreur: messageErreurZod(corps.error) }, 400);
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE utilisateur SET nom = ?, telephone = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(corps.data.nom, corps.data.telephone || null, c.get('utilisateurId')),
    c.env.DB.prepare('UPDATE user SET name = ? WHERE id = (SELECT auth_id FROM utilisateur WHERE id = ?)').bind(corps.data.nom, c.get('utilisateurId')),
  ]);
  return c.json({ ok: true });
});

/**
 * Suppression du compte (exigée par les boutiques d'applications). Mot de passe redemandé. Une
 * entreprise dont la personne est seule membre est effacée ; si d'autres y travaillent et qu'elle
 * en est la seule administratrice, elle doit d'abord nommer quelqu'un.
 */
compte.delete('/', async (c) => {
  const motDePasse = z.object({ motDePasse: z.string().min(1) }).safeParse(await c.req.json().catch(() => null));
  if (!motDePasse.success) return c.json({ erreur: 'Mot de passe requis' }, 400);
  try {
    await creerAuth(c.env.DB, c.env).api.verifyPassword({ body: { password: motDePasse.data.motDePasse }, headers: c.req.raw.headers });
  } catch {
    return c.json({ erreur: 'Mot de passe incorrect' }, 403);
  }
  const id = c.get('utilisateurId');
  const { results } = await c.env.DB.prepare(
    `SELECT e.id, e.raison_sociale AS nom,
            (SELECT COUNT(*) FROM membre_entreprise x WHERE x.entreprise_id = e.id) AS membres,
            (SELECT COUNT(*) FROM membre_entreprise x WHERE x.entreprise_id = e.id AND x.role = 'admin' AND x.utilisateur_id <> ?) AS autresAdmins
       FROM membre_entreprise m JOIN entreprise e ON e.id = m.entreprise_id WHERE m.utilisateur_id = ?`,
  ).bind(id, id).all<{ id: string; nom: string; membres: number; autresAdmins: number }>();
  const bloquante = results.find((e) => e.membres > 1 && e.autresAdmins === 0);
  if (bloquante) return c.json({ erreur: `Nommez d'abord un autre administrateur pour « ${bloquante.nom} »` }, 409);

  for (const e of results) if (e.membres === 1) await effacerEntreprise(c.env, e.id);
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM membre_entreprise WHERE utilisateur_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM user WHERE id = (SELECT auth_id FROM utilisateur WHERE id = ?)').bind(id),
    c.env.DB.prepare('DELETE FROM utilisateur WHERE id = ?').bind(id),
  ]);
  return c.json({ ok: true });
});

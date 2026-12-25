import { Hono } from 'hono';
import { z } from 'zod';
import { peut, zDateISO, messageErreurZod } from '@kombi/shared';
import { requirePermission } from '../middleware/permission.js';
import { nomsMembres } from '../services/equipe.js';
import { stubEntreprise, type AppEnv } from '../types.js';

export const caisse = new Hono<AppEnv>();

/** La journée : ventes, encaissements par moyen de paiement, vendeurs. Réduite selon le rôle. */
caisse.get('/jour', requirePermission('vente:read'), async (c) => {
  const jour = zDateISO.optional().safeParse(c.req.query('jour') || undefined);
  if (!jour.success) return c.json({ erreur: 'Date invalide' }, 400);
  const entrepriseId = c.get('entrepriseId');
  const [r, noms] = await Promise.all([
    stubEntreprise(c.env, entrepriseId).resumeJour(jour.data), nomsMembres(c.env, entrepriseId),
  ]);
  const parVendeur = r.parVendeur.map((v) => ({ ...v, nom: (v.caissierId && noms.get(v.caissierId)) || 'Autre' }));
  if (peut(c.get('role'), 'compta:read')) return c.json({ ...r, parVendeur });
  // Sans accès aux finances : ni marge, ni dépenses, ni montants attendus en caisse (le comptage du
  // soir se fait à l'aveugle), et seulement ses propres ventes.
  return c.json({
    jour: r.jour, nbVentes: r.nbVentes, ventes: r.ventes, ventesCredit: r.ventesCredit, topArticles: r.topArticles,
    parVendeur: parVendeur.filter((v) => v.caissierId === c.get('utilisateurId')),
  });
});

const zCloture = z.object({
  especes: z.number().int().min(0, 'Montant compté invalide'),
  note: z.string().trim().max(200).nullish(),
  regulariser: z.boolean().optional(),
});

/** Comptage de fin de journée. Le caissier ne voit pas l'écart ; le patron, si. */
caisse.post('/cloture', requirePermission('caisse:cloturer'), async (c) => {
  const corps = zCloture.safeParse(await c.req.json().catch(() => null));
  if (!corps.success) return c.json({ erreur: messageErreurZod(corps.error) }, 400);
  const finance = peut(c.get('role'), 'compta:read');
  const res = await stubEntreprise(c.env, c.get('entrepriseId')).enregistrerPointage(
    'especes', corps.data.especes, { utilisateurId: c.get('utilisateurId'), role: c.get('role') },
    { note: corps.data.note ?? null, regulariser: peut(c.get('role'), 'tresorerie:manage') && !!corps.data.regulariser },
  );
  return c.json(finance ? res : { id: res.id }, 201);
});

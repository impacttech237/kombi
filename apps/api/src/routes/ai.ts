import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { messageErreurZod } from '@kombi/shared';
import type { Interlocuteur } from '../agents/kombi-agent.js';
import type { AppEnv } from '../types.js';

export const ai = new Hono<AppEnv>();

const agentDe = (c: Context<AppEnv>) => c.env.KOMBI_AGENT.get(c.env.KOMBI_AGENT.idFromName(c.get('entrepriseId')));

async function interlocuteur(c: Context<AppEnv>): Promise<Interlocuteur> {
  const entrepriseId = c.get('entrepriseId');
  const utilisateurId = c.get('utilisateurId');
  const [u, e] = await Promise.all([
    c.env.DB.prepare('SELECT nom FROM utilisateur WHERE id = ?').bind(utilisateurId).first<{ nom: string }>(),
    c.env.DB.prepare('SELECT raison_sociale FROM entreprise WHERE id = ?').bind(entrepriseId).first<{ raison_sociale: string }>(),
  ]);
  return { entrepriseId, utilisateurId, role: c.get('role'), nom: u?.nom ?? '', entrepriseNom: e?.raison_sociale ?? '' };
}

const zMessage = z.object({ message: z.string().trim().min(1, 'Écris ta question').max(1000, 'Message trop long') });

ai.post('/chat', async (c) => {
  const corps = zMessage.safeParse(await c.req.json().catch(() => null));
  if (!corps.success) return c.json({ erreur: messageErreurZod(corps.error) }, 400);
  return c.json(await agentDe(c).discuter(await interlocuteur(c), corps.data.message));
});

/** Valide ou refuse une fiche proposée par l'assistant — seul chemin par lequel il écrit. */
ai.post('/propositions/:id', async (c) => {
  const accepte = (await c.req.json().catch(() => null))?.accepte === true;
  const r = await agentDe(c).repondre(await interlocuteur(c), c.req.param('id'), accepte);
  return c.json(r, r.ok ? 200 : 409);
});

ai.get('/history', async (c) => c.json({ messages: await agentDe(c).historique(c.get('utilisateurId')) }));
ai.delete('/history', async (c) => { await agentDe(c).effacerHistorique(c.get('utilisateurId')); return c.json({ ok: true }); });

ai.get('/rappels', async (c) => c.json({ rappels: await agentDe(c).rappels(c.get('utilisateurId')) }));
ai.post('/rappels', async (c) => {
  const corps = z.object({ type: z.literal('resume_matin'), actif: z.boolean() }).safeParse(await c.req.json().catch(() => null));
  if (!corps.success) return c.json({ erreur: messageErreurZod(corps.error) }, 400);
  await agentDe(c).reglerRappel(await interlocuteur(c), corps.data.type, corps.data.actif);
  return c.json({ ok: true });
});

import { Hono } from 'hono';
import { z } from 'zod';
import { zDateISO, zMontantPositif, zMontantPositifOuNul, messageErreurZod } from '@kombi/shared';
import { requirePermission } from '../middleware/permission.js';
import { stubEntreprise, type AppEnv } from '../types.js';

const zCaisse = z.enum(['especes', 'mtnMomo', 'orangeMoney', 'banque']);
const zOperation = z.object({
  type: z.enum(['depart', 'apport', 'retrait', 'transfert']),
  de: zCaisse.nullish(), vers: zCaisse.nullish(),
  montant: zMontantPositif, frais: zMontantPositifOuNul.optional(),
  motif: z.string().trim().max(160).nullish(), dateOperation: zDateISO.nullish(), clientUuid: z.string().nullish(),
});

export const tresorerie = new Hono<AppEnv>();
const acteur = (c: { get(k: 'utilisateurId'): string; get(k: 'role'): string }) => ({ utilisateurId: c.get('utilisateurId'), role: c.get('role') });

tresorerie.get('/operations', requirePermission('compta:read'), async (c) =>
  c.json({ operations: await stubEntreprise(c.env, c.get('entrepriseId')).listerOperationsTresorerie() }));

/** Solde de départ, apport ou retrait du patron, transfert entre caisses. */
tresorerie.post('/operations', requirePermission('tresorerie:manage'), async (c) => {
  const corps = zOperation.safeParse(await c.req.json().catch(() => null));
  if (!corps.success) return c.json({ erreur: messageErreurZod(corps.error) }, 400);
  const res = await stubEntreprise(c.env, c.get('entrepriseId')).operationTresorerie(corps.data, acteur(c as never));
  return c.json(res, res.deja ? 200 : 201);
});

/** Passe l'écart d'un comptage en charge ou en produit : le solde Kombi rejoint l'argent compté. */
tresorerie.post('/pointages/:id/regulariser', requirePermission('tresorerie:manage'), async (c) => {
  await stubEntreprise(c.env, c.get('entrepriseId')).regulariserPointage(c.req.param('id'), acteur(c as never));
  return c.json({ ok: true });
});

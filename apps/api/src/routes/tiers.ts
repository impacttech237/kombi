import { Hono } from 'hono';
import { z } from 'zod';
import { messageErreurZod } from '@kombi/shared';
import { requirePermission } from '../middleware/permission.js';
import { stubEntreprise, type AppEnv } from '../types.js';

export const tiers = new Hono<AppEnv>();

tiers.get('/', requirePermission('tiers:read'), async (c) => {
  const liste = await stubEntreprise(c.env, c.get('entrepriseId')).listerTiers();
  return c.json({ tiers: liste });
});

tiers.post('/', requirePermission('tiers:manage'), async (c) => {
  const body = await c.req.json().catch(() => null);
  const nom = String(body?.nom ?? '').trim();
  if (!nom) return c.json({ erreur: 'Nom requis' }, 400);
  const type = ['client', 'fournisseur', 'les_deux'].includes(body?.type) ? body.type : 'client';
  const id = await stubEntreprise(c.env, c.get('entrepriseId')).creerTiers({
    type, nom, niu: body?.niu ? String(body.niu).trim() : undefined,
    telephone: body?.telephone ? String(body.telephone).trim() : undefined,
    email: body?.email ? String(body.email).trim() : undefined,
    adresse: body?.adresse ? String(body.adresse).trim() : undefined,
    clientUuid: body?.clientUuid ? String(body.clientUuid).trim() : undefined,
  });
  return c.json({ tiersId: id }, 201);
});

const zModif = z.object({
  type: z.enum(['client', 'fournisseur', 'les_deux']).optional(), nom: z.string().trim().min(1, 'Nom requis').max(120).optional(),
  niu: z.string().trim().max(32).nullish(), telephone: z.string().trim().max(32).nullish(),
  email: z.string().trim().max(160).nullish(), adresse: z.string().trim().max(200).nullish(),
});
tiers.patch('/:id', requirePermission('tiers:manage'), async (c) => {
  const corps = zModif.safeParse(await c.req.json().catch(() => null));
  if (!corps.success) return c.json({ erreur: messageErreurZod(corps.error) }, 400);
  await stubEntreprise(c.env, c.get('entrepriseId')).modifierTiers(c.req.param('id'), corps.data);
  return c.json({ ok: true });
});

/** Retire un contact des listes (son historique reste), ou le remet (`{ actif: true }`). */
tiers.post('/:id/archiver', requirePermission('facture:manage'), async (c) => {
  await stubEntreprise(c.env, c.get('entrepriseId')).archiverTiers(c.req.param('id'), (await c.req.json().catch(() => null))?.actif === true);
  return c.json({ ok: true });
});

/** Fiche tiers : coordonnées, solde et historique des opérations. */
tiers.get('/:id', requirePermission('tiers:read'), async (c) => {
  const fiche = await stubEntreprise(c.env, c.get('entrepriseId')).getTiersDetail(c.req.param('id'));
  if (!fiche) return c.json({ erreur: 'Tiers introuvable' }, 404);
  return c.json(fiche);
});

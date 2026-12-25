import { Hono } from 'hono';
import { peut, zDateISO, type Permission } from '@kombi/shared';
import { csv } from '../lib/csv.js';
import { stubEntreprise, type AppEnv } from '../types.js';

const EXPORTS = {
  journal: 'compta:read', balance: 'compta:read', ventes: 'rapport:read', depenses: 'rapport:read', produits: 'stock:manage',
} as const satisfies Record<string, Permission>;

export const exports_ = new Hono<AppEnv>();

/** Export CSV pour Excel ou le comptable. `debut` inclus, `fin` exclu. */
exports_.get('/:quoi', async (c) => {
  const quoi = c.req.param('quoi') as keyof typeof EXPORTS;
  if (!Object.hasOwn(EXPORTS, quoi)) return c.json({ erreur: 'Export inconnu' }, 404);
  if (!peut(c.get('role'), EXPORTS[quoi])) return c.json({ erreur: 'Accès refusé' }, 403);
  const debut = zDateISO.safeParse(c.req.query('debut') ?? '1900-01-01');
  const fin = zDateISO.safeParse(c.req.query('fin') ?? '2999-12-31');
  if (!debut.success || !fin.success) return c.json({ erreur: 'Période invalide' }, 400);
  const lignes = await stubEntreprise(c.env, c.get('entrepriseId')).exporterLignes(quoi, debut.data, fin.data);
  return new Response(csv(lignes), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="kombi-${quoi}.csv"` },
  });
});

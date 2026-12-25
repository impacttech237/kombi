import { Hono } from 'hono';
import { typesVisibles } from '../agents/outils.js';
import { stubEntreprise, type AppEnv } from '../types.js';

export const recherche = new Hono<AppEnv>();

/** Recherche globale (Ctrl K) : articles, contacts, factures, dépenses, commandes — selon le rôle. */
recherche.get('/', async (c) => {
  const q = (c.req.query('q') ?? '').trim().slice(0, 80);
  if (q.length < 2) return c.json({ resultats: [] });
  return c.json({ resultats: await stubEntreprise(c.env, c.get('entrepriseId')).rechercher(q, typesVisibles(c.get('role'))) });
});

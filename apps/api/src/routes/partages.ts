import { Hono } from 'hono';
import { z } from 'zod';
import { peut, messageErreurZod } from '@kombi/shared';
import { lirePartage, signerPartage } from '../lib/jeton-partage.js';
import { documentPDF } from '../services/documents.js';
import { stubEntreprise, type AppEnv } from '../types.js';

const zPartage = z.object({ type: z.enum(['facture', 'vente']), id: z.string().min(1).max(64) });

/** Crée un lien public (90 jours) vers le PDF d'une facture ou d'un reçu, à envoyer au client. */
export const partages = new Hono<AppEnv>();
partages.post('/', async (c) => {
  const corps = zPartage.safeParse(await c.req.json().catch(() => null));
  if (!corps.success) return c.json({ erreur: messageErreurZod(corps.error) }, 400);
  const { type, id } = corps.data;
  if (!peut(c.get('role'), type === 'facture' ? 'facture:read' : 'vente:read')) return c.json({ erreur: 'Accès refusé' }, 403);
  const stub = stubEntreprise(c.env, c.get('entrepriseId'));
  const doc = (type === 'facture' ? await stub.getFacture(id) : await stub.getVente(id)) as unknown as { numero?: string | null } | null;
  if (!doc) return c.json({ erreur: 'Document introuvable' }, 404);
  if (type === 'facture' && !doc.numero) return c.json({ erreur: 'Émettez le document avant de l’envoyer' }, 400);
  const jeton = await signerPartage(c.env.BETTER_AUTH_SECRET, { entrepriseId: c.get('entrepriseId'), type, id });
  return c.json({ url: `${new URL(c.req.url).origin}/p/${jeton}` }, 201);
});

/** Lecture publique d'un document partagé — la signature du jeton tient lieu d'autorisation. */
export const documentPublic = new Hono<AppEnv>();
documentPublic.get('/:jeton', async (c) => {
  const p = await lirePartage(c.env.BETTER_AUTH_SECRET, c.req.param('jeton'));
  const doc = p && await documentPDF(c.env, p.entrepriseId, p.type, p.id);
  if (!doc) return c.text('Ce lien n’est plus valable. Demandez-en un nouveau à l’entreprise.', 404);
  doc.headers.set('x-robots-tag', 'noindex, nofollow');
  doc.headers.set('cache-control', 'private, no-store');
  doc.headers.set('referrer-policy', 'no-referrer');
  return doc;
});

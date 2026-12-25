import { Hono } from 'hono';
import { z } from 'zod';
import { peut, zModePaiement, zMontantPositif, zMontantPositifOuNul, zTauxTva, zDateISO, messageErreurZod } from '@kombi/shared';
import { requirePermission } from '../middleware/permission.js';
import { stubEntreprise, regimeFiscalDe, type AppEnv } from '../types.js';

const zProduit = z.object({
  nom: z.string().trim().min(1, 'Nom requis').max(120),
  sku: z.string().trim().max(64).nullish(),
  prixVente: zMontantPositifOuNul,
  seuilAlerte: zMontantPositifOuNul.optional().default(0),
  unite: z.string().trim().max(32).nullish(),
  stockInitial: zMontantPositifOuNul.optional(),
  coutInitial: zMontantPositifOuNul.optional(),
});

const zModifProduit = z.object({
  nom: z.string().trim().min(1, 'Nom requis').max(120).optional(),
  sku: z.string().trim().max(64).nullish(),
  prixVente: zMontantPositifOuNul.optional(),
  seuilAlerte: zMontantPositifOuNul.optional(),
  unite: z.string().trim().min(1).max(32).optional(),
});

const zEntreeStock = z.object({
  quantite: zMontantPositif,
  coutUnitaire: zMontantPositifOuNul,
  modePaiement: zModePaiement.nullish(),
  aCredit: z.boolean().optional().default(false),
  tiersId: z.string().nullish(),
  tauxTva: zTauxTva.optional().default(0),
  dateOperation: zDateISO.nullish(),
  dateEcheance: zDateISO.nullish(),
  clientUuid: z.string().nullish(),
}).refine((v) => v.aCredit || v.modePaiement, { message: 'Mode de paiement requis (ou achat à crédit)' })
  .refine((v) => !v.aCredit || v.tiersId, { message: 'Un fournisseur est requis pour un achat à crédit' });

const zAjustement = z.object({
  delta: z.coerce.number().int().refine((v) => v !== 0, { message: 'Écart requis (positif ou négatif)' }),
  motif: z.string().trim().min(1, 'Motif requis (casse, vol, écart d\'inventaire…)').max(160),
});

export const produits = new Hono<AppEnv>();

/** Liste des produits (avec niveau de stock et alerte de rupture). */
produits.get('/', async (c) => {
  const role = c.get('role');
  if (!peut(role, 'stock:read') && !peut(role, 'vente:create')) return c.json({ erreur: 'Accès refusé' }, 403);
  const liste = await stubEntreprise(c.env, c.get('entrepriseId')).listerProduits() as unknown as Record<string, unknown>[];
  // Le caissier a besoin du catalogue pour vendre, pas du coût d'achat.
  return c.json({ produits: peut(role, 'stock:read') ? liste : liste.map(({ cout_moyen_pondere: _, ...p }) => p) });
});

/** Articles à recommander (rythme de vente des 30 derniers jours) et stock qui dort. */
produits.get('/conseils', requirePermission('stock:read'), async (c) => {
  return c.json(await stubEntreprise(c.env, c.get('entrepriseId')).conseilsStock());
});

produits.get('/:id/mouvements', requirePermission('stock:read'), async (c) => {
  return c.json({ mouvements: await stubEntreprise(c.env, c.get('entrepriseId')).mouvementsProduit(c.req.param('id')) });
});

produits.patch('/:id', requirePermission('stock:manage'), async (c) => {
  const corps = zModifProduit.safeParse(await c.req.json().catch(() => null));
  if (!corps.success) return c.json({ erreur: messageErreurZod(corps.error) }, 400);
  await stubEntreprise(c.env, c.get('entrepriseId')).modifierProduit(c.req.param('id'), corps.data, { utilisateurId: c.get('utilisateurId'), role: c.get('role') });
  return c.json({ ok: true });
});

/** Retire un article du catalogue, ou le remet (`{ actif: true }`). */
produits.post('/:id/archiver', requirePermission('stock:manage'), async (c) => {
  const actif = (await c.req.json().catch(() => null))?.actif === true;
  await stubEntreprise(c.env, c.get('entrepriseId')).archiverProduit(c.req.param('id'), actif, { utilisateurId: c.get('utilisateurId'), role: c.get('role') });
  return c.json({ ok: true });
});

/** Crée un produit. */
produits.post('/', requirePermission('stock:manage'), async (c) => {
  const corps = zProduit.safeParse(await c.req.json().catch(() => null));
  if (!corps.success) return c.json({ erreur: messageErreurZod(corps.error) }, 400);
  const p = corps.data;

  const id = await stubEntreprise(c.env, c.get('entrepriseId')).creerProduit({
    nom: p.nom, sku: p.sku ?? null, prixVente: p.prixVente, seuilAlerte: p.seuilAlerte,
    unite: p.unite ?? undefined, stockInitial: p.stockInitial, coutInitial: p.coutInitial,
  }, { utilisateurId: c.get('utilisateurId'), role: c.get('role') });
  return c.json({ produitId: id }, 201);
});

/** Approvisionnement : entrée en stock (met à jour le CMP + écriture d'achat). */
produits.post('/:id/entree', requirePermission('stock:manage'), async (c) => {
  const corps = zEntreeStock.safeParse(await c.req.json().catch(() => null));
  if (!corps.success) return c.json({ erreur: messageErreurZod(corps.error) }, 400);
  const e = corps.data;

  const regimeFiscal = await regimeFiscalDe(c.env, c.get('entrepriseId'));
  const res = await stubEntreprise(c.env, c.get('entrepriseId')).entrerStock({
    produitId: c.req.param('id'), quantite: e.quantite, coutUnitaire: e.coutUnitaire,
    modePaiement: e.modePaiement ?? null, aCredit: e.aCredit, tiersId: e.tiersId ?? null,
    tauxTva: e.tauxTva, regimeFiscal, dateOperation: e.dateOperation ?? null, clientUuid: e.clientUuid ?? null,
    dateEcheance: e.dateEcheance ?? null,
  }, { utilisateurId: c.get('utilisateurId'), role: c.get('role') });
  return c.json(res);
});

/** Ajustement d'inventaire (casse, vol, écart constaté) — corrige le stock physique. */
produits.post('/:id/ajustement', requirePermission('stock:manage'), async (c) => {
  const corps = zAjustement.safeParse(await c.req.json().catch(() => null));
  if (!corps.success) return c.json({ erreur: messageErreurZod(corps.error) }, 400);
  const a = corps.data;

  const res = await stubEntreprise(c.env, c.get('entrepriseId')).ajusterStock(
    { produitId: c.req.param('id'), delta: a.delta, motif: a.motif },
    { utilisateurId: c.get('utilisateurId'), role: c.get('role') },
  );
  return c.json(res);
});

import { Hono } from 'hono';
import { z } from 'zod';
import { CATEGORIES_DEPENSE, compteDeCategorie, zModePaiement, zMontantPositif, zTauxTva, zDateISO, messageErreurZod } from '@kombi/shared';
import { requirePermission } from '../middleware/permission.js';
import { stubEntreprise, regimeFiscalDe, type AppEnv } from '../types.js';
import { monterRoutesPiece } from '../services/pieces.js';

const zDepense = z.object({
  categorie: z.enum(CATEGORIES_DEPENSE.map((c) => c.code) as [string, ...string[]], {
    errorMap: () => ({ message: 'Catégorie de dépense invalide' }),
  }),
  libelle: z.string().trim().min(1, 'Libellé requis').max(160),
  montant: zMontantPositif,
  modePaiement: zModePaiement,
  tiersId: z.string().nullish(),
  recurrente: z.boolean().optional().default(false),
  clientUuid: z.string().nullish(),
  tauxTva: zTauxTva.optional().default(0),
  dateOperation: zDateISO.nullish(),
  agence: z.string().trim().max(80).nullish(),
});

export const depenses = new Hono<AppEnv>();

depenses.get('/', requirePermission('depense:read'), async (c) => {
  const liste = await stubEntreprise(c.env, c.get('entrepriseId')).listerDepenses();
  return c.json({ depenses: liste });
});

depenses.get('/categories', requirePermission('depense:read'), (c) => c.json({ categories: CATEGORIES_DEPENSE }));

/** Total des dépenses du jour (tableau de bord). */
depenses.get('/jour', requirePermission('depense:read'), async (c) => {
  const total = await stubEntreprise(c.env, c.get('entrepriseId')).depensesDuJour();
  return c.json({ total });
});

/** Enregistre une dépense réglée → génère l'écriture comptable (débit charge / crédit trésorerie). */
depenses.post('/', requirePermission('depense:manage'), async (c) => {
  const corps = zDepense.safeParse(await c.req.json().catch(() => null));
  if (!corps.success) return c.json({ erreur: messageErreurZod(corps.error) }, 400);
  const d = corps.data;

  const regimeFiscal = await regimeFiscalDe(c.env, c.get('entrepriseId'));
  const res = await stubEntreprise(c.env, c.get('entrepriseId')).creerDepense({
    categorie: d.categorie, compteNumero: compteDeCategorie(d.categorie), libelle: d.libelle,
    montant: d.montant, modePaiement: d.modePaiement,
    tiersId: d.tiersId ?? null, recurrente: d.recurrente, clientUuid: d.clientUuid ?? null,
    tauxTva: d.tauxTva, regimeFiscal, dateOperation: d.dateOperation ?? null, agence: d.agence ?? null,
  }, { utilisateurId: c.get('utilisateurId'), role: c.get('role') });
  return c.json(res, res.deja ? 200 : 201);
});

/** Charges fixes du mois dernier pas encore saisies ce mois-ci. */
depenses.get('/a-payer', requirePermission('depense:read'), async (c) =>
  c.json({ charges: await stubEntreprise(c.env, c.get('entrepriseId')).chargesAPayer() }));

/** Annule une dépense saisie par erreur (contre-passation, l'écriture d'origine reste). */
depenses.post('/:id/annuler', requirePermission('depense:manage'), async (c) => {
  const motif = String((await c.req.json().catch(() => null))?.motif ?? '').trim().slice(0, 160) || null;
  await stubEntreprise(c.env, c.get('entrepriseId')).annulerDepense(c.req.param('id'), motif, { utilisateurId: c.get('utilisateurId'), role: c.get('role') });
  return c.json({ ok: true });
});

/** Analyse des dépenses (répartition, évolution, budget, fournisseurs, inhabituelles…). */
depenses.get('/analyse', requirePermission('depense:read'), async (c) => {
  const debut = c.req.query('debut');
  const fin = c.req.query('fin');
  const periode = debut && fin ? { debut, fin } : undefined;
  const agence = c.req.query('agence') || undefined;
  const analyse = await stubEntreprise(c.env, c.get('entrepriseId')).analyseDepenses(periode, 6, agence);
  return c.json(analyse);
});

/**
 * Détail des dépenses d'une catégorie (drill-down depuis l'écran Analyse — retour testeur
 * 2026-09-04 : « je devrais pouvoir cliquer sur une catégorie pour voir les transactions »).
 */
depenses.get('/categorie/:categorie', requirePermission('depense:read'), async (c) => {
  const debut = c.req.query('debut');
  const fin = c.req.query('fin');
  const periode = debut && fin ? { debut, fin } : undefined;
  const agence = c.req.query('agence') || undefined;
  const liste = await stubEntreprise(c.env, c.get('entrepriseId')).depensesParCategorie(c.req.param('categorie'), periode, agence);
  return c.json({ depenses: liste });
});

// ── Pièce justificative (photo/scan d'un reçu ou d'une facture fournisseur) ──
// Fichier stocké dans R2 (bucket DOCS) ; seule la clé est gardée côté DO (voir migration v11,
// schema.ts). L'OCR (extraction de texte) tourne côté navigateur (Tesseract.js, apps/web) — le
// serveur ne stocke que le fichier tel quel, pas de texte extrait.
monterRoutesPiece(depenses, {
  segment: 'depense', permissionLire: 'depense:read', permissionGerer: 'depense:manage',
  introuvable: 'Dépense introuvable',
  existe: (stub, id) => stub.depenseExiste(id),
  attacher: (stub, id, cle) => stub.attacherPieceDepense(id, cle),
  lireCle: (stub, id) => stub.getPieceDepense(id),
});

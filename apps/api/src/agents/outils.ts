/**
 * Outils de l'assistant Kombi.
 *
 * Trois garde-fous, tous côté serveur (jamais confiés au modèle) :
 *  1. chaque outil porte la permission du geste équivalent dans l'application : un outil interdit au
 *     rôle n'est même pas présenté au modèle ;
 *  2. un outil d'ÉCRITURE n'écrit rien : il dépose une proposition que la personne valide d'un bouton
 *     (`executerProposition`, qui revérifie le rôle) ;
 *  3. l'auteur journalisé est la vraie personne, pas « système ».
 */
import { tool, type ToolSet } from 'ai';
import { z } from 'zod';
import {
  CATEGORIES_DEPENSE, compteDeCategorie, peut, zDateISO, zModePaiement, zMontantPositif,
  type Permission, type RoleMembre,
} from '@kombi/shared';
import type { EntrepriseDO } from '../do/entreprise-do.js';
import { fcfa, type Garde } from './garde.js';
import { stubEntreprise, type Bindings } from '../types.js';

/** Vue typée directe du DO : les types RPC réduisent `Record<string, unknown>` à `never`. */
type Stub = { [K in keyof EntrepriseDO]: EntrepriseDO[K] };
export const stubType = (env: Bindings, entrepriseId: string) => stubEntreprise(env, entrepriseId) as unknown as Stub;

export interface Proposition { action: string; titre: string; lignes: string[]; donnees: unknown }

export interface ContexteOutils {
  stub: Stub;
  role: RoleMembre;
  /** Enregistre une proposition à valider. */
  proposer(p: Proposition): Promise<void>;
  /** Cache les identifiants et retient les montants. Absent : résultats bruts (lecture directe). */
  garde?: Garde;
  /** Prévenu de chaque lecture, avec son résultat brut. */
  lu?(nom: string, donnees: unknown): void;
}

const MODES: Record<string, string> = {
  especes: 'espèces', mtn_momo: 'MTN MoMo', orange_money: 'Orange Money', virement: 'virement', cheque: 'chèque', autre: 'autre',
};

// ── Actions (écriture) : schéma + résumé lisible + exécution ──────────────────────────────

// Le modèle écrit souvent les nombres et les oui/non entre guillemets : on les accepte.
const zEntier = z.coerce.number().int();
const zOui = z.preprocess((v) => (v === 'true' ? true : v === 'false' || v === '' ? false : v), z.boolean().optional());

const zLigne = z.object({
  designation: z.string().min(1).max(120), quantite: zEntier.positive(),
  prixUnitaire: zEntier.min(0).describe("Prix donné par la personne ; 0 pour prendre celui de l'article"),
  produitId: z.string().optional().describe("Identifiant de l'article s'il vient de chercher_article"),
});

const CODES_CATEGORIE = CATEGORIES_DEPENSE.map((c) => c.code) as [string, ...string[]];

interface Execution { stub: Stub; acteur: { utilisateurId: string; role: string }; regimeFiscal: string | null; cle: string }

interface ActionDef<S extends z.ZodTypeAny> {
  permission: Permission;
  description: string;
  schema: S;
  resume(d: z.infer<S>): { titre: string; lignes: string[] };
  executer(d: z.infer<S>, x: Execution): Promise<string>;
}
const action = <S extends z.ZodTypeAny>(a: ActionDef<S>) => a;

export const ACTIONS = {
  enregistrer_vente: action({
    permission: 'vente:create',
    description: 'Prépare une vente encaissée tout de suite, ou à crédit si aCredit (il faut alors le client).',
    schema: z.object({
      lignes: z.array(zLigne).min(1).max(30), modePaiement: zModePaiement.optional(),
      aCredit: zOui, tiersId: z.string().optional(), dateEcheance: zDateISO.optional(),
    }).refine((v) => v.aCredit ? !!v.tiersId : !!v.modePaiement, { message: 'Mode de paiement requis, ou client si la vente est à crédit' }),
    resume: (d) => ({
      titre: d.aCredit ? 'Vente à crédit' : 'Vente',
      lignes: [
        ...d.lignes.map((l) => `${l.quantite} × ${l.designation} — ${fcfa(l.quantite * l.prixUnitaire)}`),
        `Total : ${fcfa(d.lignes.reduce((t, l) => t + l.quantite * l.prixUnitaire, 0))}`,
        d.aCredit ? `À crédit${d.dateEcheance ? `, à payer avant le ${d.dateEcheance}` : ''}` : `Payé en ${MODES[d.modePaiement!]}`,
      ],
    }),
    executer: async (d, x) => {
      const r = await x.stub.enregistrerVente({
        lignes: d.lignes, modePaiement: d.aCredit ? null : d.modePaiement ?? null, aCredit: !!d.aCredit, tiersId: d.tiersId ?? null,
        dateEcheance: d.dateEcheance ?? null, caissierId: x.acteur.utilisateurId, clientUuid: x.cle, regimeFiscal: x.regimeFiscal,
      }, x.acteur);
      return `Vente enregistrée : ${fcfa(r.totalTtc)}.`;
    },
  }),
  creer_depense: action({
    permission: 'depense:manage',
    description: 'Prépare une dépense déjà payée.',
    schema: z.object({
      categorie: z.enum(CODES_CATEGORIE), libelle: z.string().min(1).max(160).describe('Ce qui a été payé, en deux ou trois mots : « Taxi », « Loyer du magasin »'), montant: zMontantPositif, modePaiement: zModePaiement,
      recurrente: zOui.describe('Vrai si elle revient tous les mois'),
    }),
    resume: (d) => ({
      titre: 'Dépense',
      lignes: [d.libelle, CATEGORIES_DEPENSE.find((c) => c.code === d.categorie)!.label, fcfa(d.montant), `Payée en ${MODES[d.modePaiement]}`],
    }),
    executer: async (d, x) => {
      await x.stub.creerDepense({
        categorie: d.categorie, compteNumero: compteDeCategorie(d.categorie), libelle: d.libelle, montant: d.montant,
        modePaiement: d.modePaiement, recurrente: !!d.recurrente, clientUuid: x.cle, regimeFiscal: x.regimeFiscal,
      }, x.acteur);
      return `Dépense enregistrée : ${fcfa(d.montant)}.`;
    },
  }),
  creer_contact: action({
    permission: 'tiers:manage',
    description: 'Prépare la création d’un client ou d’un fournisseur.',
    schema: z.object({ nom: z.string().min(1).max(120), type: z.enum(['client', 'fournisseur']), telephone: z.string().max(32).optional() }),
    resume: (d) => ({ titre: d.type === 'client' ? 'Nouveau client' : 'Nouveau fournisseur', lignes: [d.nom, ...(d.telephone ? [d.telephone] : [])] }),
    executer: async (d, x) => {
      await x.stub.creerTiers({ type: d.type, nom: d.nom, telephone: d.telephone, clientUuid: x.cle });
      return `${d.nom} est ajouté à tes contacts.`;
    },
  }),
  creer_facture: action({
    permission: 'facture:manage',
    description: 'Prépare un brouillon de facture ou de devis (la personne l’émettra elle-même).',
    schema: z.object({ type: z.enum(['facture', 'devis']), tiersId: z.string(), lignes: z.array(zLigne).min(1).max(30), dateEcheance: zDateISO.optional() }),
    resume: (d) => ({
      titre: d.type === 'facture' ? 'Brouillon de facture' : 'Brouillon de devis',
      lignes: [
        ...d.lignes.map((l) => `${l.quantite} × ${l.designation} — ${fcfa(l.quantite * l.prixUnitaire)}`),
        `Total : ${fcfa(d.lignes.reduce((t, l) => t + l.quantite * l.prixUnitaire, 0))}`,
      ],
    }),
    executer: async (d, x) => {
      await x.stub.creerFacture({ ...d, dateEcheance: d.dateEcheance ?? null, regimeFiscal: x.regimeFiscal, clientUuid: x.cle });
      return 'Brouillon créé. Tu peux le relire et l’émettre dans Factures.';
    },
  }),
  encaisser_vente_credit: action({
    permission: 'vente:create',
    description: 'Prépare l’encaissement (total ou partiel) d’une vente à crédit.',
    schema: z.object({ venteId: z.string(), client: z.string(), montant: zMontantPositif, modePaiement: zModePaiement }),
    resume: (d) => ({ titre: 'Encaissement', lignes: [d.client, fcfa(d.montant), `Reçu en ${MODES[d.modePaiement]}`] }),
    executer: async (d, x) => {
      await x.stub.payerVente(d.venteId, d.montant, d.modePaiement, x.acteur, x.cle);
      return `Encaissement enregistré : ${fcfa(d.montant)}.`;
    },
  }),
  encaisser_facture: action({
    permission: 'facture:manage',
    description: 'Prépare l’encaissement (total ou partiel) d’une facture émise.',
    schema: z.object({ factureId: z.string(), numero: z.string(), montant: zMontantPositif, modePaiement: zModePaiement }),
    resume: (d) => ({ titre: 'Encaissement de facture', lignes: [d.numero, fcfa(d.montant), `Reçu en ${MODES[d.modePaiement]}`] }),
    executer: async (d, x) => {
      await x.stub.payerFacture(d.factureId, d.montant, d.modePaiement, x.acteur, x.cle);
      return `Encaissement enregistré : ${fcfa(d.montant)}.`;
    },
  }),
  payer_fournisseur: action({
    permission: 'achat:manage',
    description: 'Prépare le règlement (total ou partiel) d’une dette fournisseur.',
    schema: z.object({ achatId: z.string(), fournisseur: z.string(), montant: zMontantPositif, modePaiement: zModePaiement }),
    resume: (d) => ({ titre: 'Règlement fournisseur', lignes: [d.fournisseur, fcfa(d.montant), `Payé en ${MODES[d.modePaiement]}`] }),
    executer: async (d, x) => {
      await x.stub.payerAchat(d.achatId, d.montant, d.modePaiement, x.acteur, x.cle);
      return `Règlement enregistré : ${fcfa(d.montant)}.`;
    },
  }),
  entree_stock: action({
    permission: 'stock:manage',
    description: 'Prépare un réapprovisionnement payé comptant.',
    schema: z.object({
      produitId: z.string(), article: z.string(), quantite: zMontantPositif, coutUnitaire: zEntier.min(0), modePaiement: zModePaiement,
    }),
    resume: (d) => ({ titre: 'Entrée en stock', lignes: [`${d.quantite} × ${d.article}`, `Coût : ${fcfa(d.quantite * d.coutUnitaire)}`, `Payé en ${MODES[d.modePaiement]}`] }),
    executer: async (d, x) => {
      const r = await x.stub.entrerStock({ ...d, clientUuid: x.cle, regimeFiscal: x.regimeFiscal }, x.acteur);
      return `Stock à jour : ${r.nouveauStock} en rayon.`;
    },
  }),
  creer_commande: action({
    permission: 'commande:manage',
    description: 'Prépare une commande client ou une mission à suivre.',
    schema: z.object({ libelle: z.string().min(1).max(160), tiersId: z.string().optional(), montant: zMontantPositif.optional(), datePrevue: zDateISO.optional() }),
    resume: (d) => ({ titre: 'Commande', lignes: [d.libelle, ...(d.montant ? [fcfa(d.montant)] : []), ...(d.datePrevue ? [`Pour le ${d.datePrevue}`] : [])] }),
    executer: async (d, x) => {
      await x.stub.creerCommande({ libelle: d.libelle, tiersId: d.tiersId ?? null, montant: d.montant ?? null, datePrevue: d.datePrevue ?? null, clientUuid: x.cle });
      return 'Commande créée.';
    },
  }),
} as const;

export type NomAction = keyof typeof ACTIONS;

/** Exécute une proposition validée par la personne. Revérifie rôle et données. */
export async function executerProposition(nom: string, donnees: unknown, x: Execution): Promise<string> {
  const def = (ACTIONS as Record<string, ActionDef<z.ZodTypeAny>>)[nom];
  if (!def) throw new Error('Action inconnue');
  if (!peut(x.acteur.role as RoleMembre, def.permission)) throw new Error('Tu n’as pas le droit de faire cette action');
  return def.executer(def.schema.parse(donnees), x);
}

const simple = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/s\b/g, '').trim();
interface Article { id: string; nom: string; prix_vente: number }
/** Relie chaque ligne à l'article du catalogue et complète son prix. Rend un message pour le modèle si un article ou un prix manque. */
export function completerLignes(lignes: z.infer<typeof zLigne>[], articles: Article[]): z.infer<typeof zLigne>[] | string {
  const faites: z.infer<typeof zLigne>[] = [];
  for (const l of lignes) {
    const nom = simple(l.designation);
    const exact = articles.filter((a) => a.id === l.produitId || simple(a.nom) === nom);
    const proches = exact.length ? exact : articles.filter((a) => simple(a.nom).includes(nom));
    if (proches.length > 1) return `Plusieurs articles correspondent à « ${l.designation} » : ${proches.slice(0, 5).map((a) => a.nom).join(', ')}. Demande lequel.`;
    const a = proches[0];
    const prixUnitaire = l.prixUnitaire || a?.prix_vente || 0;
    if (!prixUnitaire) return `« ${l.designation} » n'a pas de prix connu. Demande son prix.`;
    faites.push({ designation: a?.nom ?? l.designation, quantite: l.quantite, prixUnitaire, produitId: a?.id });
  }
  return faites;
}

// ── Lecture ───────────────────────────────────────────────────────────────────────────────

const vide = z.object({});
const zPeriode = z.object({ debut: zDateISO.describe('Premier jour inclus'), fin: zDateISO.describe('Premier jour EXCLU') });

/** Outils que ce rôle peut utiliser — les autres ne sont pas transmis au modèle. */
export function outilsPour({ stub, role, proposer, garde, lu }: ContexteOutils): ToolSet {
  const outils: ToolSet = {};
  const lire = <S extends z.ZodTypeAny>(
    nom: string, permission: Permission, description: string, inputSchema: S, execute: (d: z.infer<S>) => Promise<unknown>,
  ) => {
    if (!peut(role, permission)) return;
    outils[nom] = tool({ description, inputSchema, execute: (async (d: z.infer<S>) => {
      const r = await execute(garde ? garde.rendre(d) : d);
      lu?.(nom, r);
      return garde ? garde.montrer(r) : r;
    }) as never }) as ToolSet[string];
  };

  lire('ma_journee', 'vente:read', "Ventes d'aujourd'hui (ou d'un autre jour) : nombre, total, crédit, articles les plus vendus.",
    z.object({ jour: zDateISO.optional() }), async ({ jour }) => {
      const r = await stub.resumeJour(jour);
      const base = { jour: r.jour, nbVentes: r.nbVentes, ventes: r.ventes, ventesACredit: r.ventesCredit, topArticles: r.topArticles, veille: r.veille };
      return peut(role, 'compta:read') ? { ...base, margeBrute: r.marge, depenses: r.depenses, encaissements: r.encaissements } : base;
    });
  lire('chercher', 'tiers:read', 'Cherche un article, un client, un fournisseur, une facture ou une commande par son nom. Donne son identifiant.',
    z.object({ texte: z.string().min(2) }), ({ texte }) => stub.rechercher(texte, typesVisibles(role)));
  lire('stock', 'stock:read', 'Articles en rupture ou en stock bas, articles à recommander et stock qui dort.', vide, async () => {
    const [c, p] = await Promise.all([stub.conseilsStock(), stub.listerProduits()]);
    const bas = (p as { nom: string; stock_actuel: number; en_alerte: number }[]).filter((x) => x.en_alerte).slice(0, 20)
      .map((x) => ({ nom: x.nom, stock: x.stock_actuel }));
    return { nbArticles: p.length, enAlerte: bas, aCommander: c.aCommander.slice(0, 10), dorment: c.dormants.slice(0, 10), valeurDuStock: c.valeurStock };
  });
  lire('chercher_article', 'stock:read', 'Prix, stock et identifiant des articles dont le nom contient ce texte.',
    z.object({ texte: z.string().min(1) }), async ({ texte }) =>
      (await stub.listerProduits() as { id: string; nom: string; prix_vente: number; stock_actuel: number }[])
        .filter((p) => p.nom.toLowerCase().includes(String(texte).toLowerCase())).slice(0, 10)
        .map((p) => ({ produitId: p.id, nom: p.nom, prix: p.prix_vente, stock: p.stock_actuel })));
  lire('on_me_doit', 'vente:read', "Clients qui doivent de l'argent : ventes à crédit, et factures non payées.", vide, async () => {
    const credit = await stub.listerVentesACredit() as { id: string; tiers_nom: string; total_ttc: number; regle: number; enRetard: boolean; date_echeance: string | null }[];
    const factures = peut(role, 'facture:read')
      ? await stub.listerFacturesImpayees() as { id: string; numero: string; tiers_nom: string; montantDu: number; enRetard: boolean; date_echeance: string | null }[] : [];
    const parClient = new Map<string, { client: string; reste: number; montantEnRetard: number }>();
    for (const [client, reste, retard] of [...credit.map((v) => [v.tiers_nom, v.total_ttc - v.regle, v.enRetard] as const), ...factures.map((f) => [f.tiers_nom, f.montantDu, f.enRetard] as const)]) {
      const c = parClient.get(client) ?? { client, reste: 0, montantEnRetard: 0 };
      c.reste += reste; if (retard) c.montantEnRetard += reste;
      parClient.set(client, c);
    }
    return {
      parClient: [...parClient.values()].sort((a, b) => b.reste - a.reste).slice(0, 20),
      ventesACredit: credit.slice(0, 20).map((v) => ({ venteId: v.id, client: v.tiers_nom, reste: v.total_ttc - v.regle, enRetard: v.enRetard, echeance: v.date_echeance })),
      factures: factures.slice(0, 20).map((f) => ({ factureId: f.id, numero: f.numero, client: f.tiers_nom, reste: f.montantDu, enRetard: f.enRetard, echeance: f.date_echeance })),
      total: credit.reduce((t, v) => t + v.total_ttc - v.regle, 0) + factures.reduce((t, f) => t + f.montantDu, 0),
    };
  });
  lire('je_dois', 'achat:read', 'Dettes envers les fournisseurs.', vide, async () => {
    const d = await stub.listerDettesFournisseurs() as { id: string; tiers_nom: string; total_ttc: number; regle: number; enRetard: boolean; date_echeance: string | null }[];
    return { dettes: d.slice(0, 20).map((x) => ({ achatId: x.id, fournisseur: x.tiers_nom, reste: x.total_ttc - x.regle, enRetard: x.enRetard, echeance: x.date_echeance })),
      total: d.reduce((t, x) => t + x.total_ttc - x.regle, 0) };
  });
  lire('argent_disponible', 'compta:read', 'Argent disponible en caisse, Mobile Money et banque, et prévision à 30 jours.', vide, async () => ({
    soldes: await stub.soldesTresorerie(), prevision30Jours: await stub.previsionTresorerie(30),
  }));
  lire('depenses', 'depense:read', 'Analyse des dépenses : total, catégories, hausses, charges fixes restant à payer ce mois.', zPeriode.partial(), async ({ debut, fin }) => {
    const a = await stub.analyseDepenses(debut && fin ? { debut, fin } : undefined);
    return { periode: a.periode, total: a.total, parCategorie: a.parCategorie, enHausse: a.postesEnHausse, budget: a.budget, chargesAPayer: await stub.chargesAPayer() };
  });
  lire('ce_mois', 'compta:read', 'Chiffre d’affaires, marge et dépenses du mois comparés au mois dernier, et seuil de rentabilité.', vide, async () => ({
    comparaison: await stub.comparaisonMensuelle(), seuil: await stub.seuilRentabilite(),
  }));
  lire('bilan_periode', 'rapport:read', 'Chiffre d’affaires, marge, dépenses, meilleurs articles et meilleurs clients sur une période.', zPeriode, async ({ debut, fin }) => {
    const r = await stub.rapport({ type: 'personnalise', periode: { debut, fin } });
    return { periode: r.periode, stats: r.stats, articles: r.produits.slice(0, 5), clients: r.clients.slice(0, 5) };
  });
  lire('a_decider', 'decision:read', 'Les trois problèmes les plus coûteux du moment, avec leur cause et quoi faire.', vide, () => stub.problemesPrioritaires());

  for (const [nom, def] of Object.entries(ACTIONS) as [string, ActionDef<z.ZodTypeAny>][]) {
    if (!peut(role, def.permission)) continue;
    outils[nom] = tool({
      description: `${def.description} N'enregistre RIEN : affiche une fiche que la personne valide elle-même.`,
      inputSchema: def.schema,
      execute: (async (recu: unknown) => {
        let d = garde ? garde.rendre(recu) : recu;
        if (nom === 'enregistrer_vente' || nom === 'creer_facture') {
          const v = d as { lignes: z.infer<typeof zLigne>[] };
          const lignes = completerLignes(v.lignes, await stub.listerProduits() as unknown as Article[]);
          if (typeof lignes === 'string') return { erreur: lignes };
          d = { ...v, lignes };
        }
        const fiche = def.resume(d);
        for (const l of fiche.lignes) garde?.retenir(l);
        await proposer({ action: nom, ...fiche, donnees: d });
        return { statut: 'En attente de validation par la personne. Rien n’est encore enregistré.' };
      }) as never,
    }) as ToolSet[string];
  }
  return outils;
}

/** Types de résultats qu'un rôle a le droit de voir dans la recherche globale. */
export function typesVisibles(role: RoleMembre): string[] {
  return ([['produit', 'stock:read'], ['produit', 'vente:create'], ['tiers', 'tiers:read'], ['facture', 'facture:read'],
    ['depense', 'depense:read'], ['commande', 'commande:read']] as [string, Permission][])
    .filter(([, p]) => peut(role, p)).map(([t]) => t);
}


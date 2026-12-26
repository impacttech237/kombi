/**
 * Réponses calculées, sans modèle : exactes et immédiates. Elles servent aux questions les plus courantes,
 * et de repli quand la réponse du modèle contient un montant que les données ne justifient pas.
 */
import { fcfa } from './garde.js';

const gras = (n: number) => `**${fcfa(n)}**`;
const s = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const liste = (l: string[]) => l.map((x) => `- ${x}`).join('\n');
const date = (d: string) => d.slice(0, 10).split('-').reverse().join('/');
type D = any; // eslint-disable-line @typescript-eslint/no-explicit-any -- résultats des outils de lecture

/** Une phrase par outil de lecture, à partir de ce que l'outil a renvoyé. */
export const DIRE: Record<string, (d: D) => string> = {
  ma_journee: (d) => [
    d.nbVentes ? `${s(d.nbVentes, 'vente')} pour ${gras(d.ventes)}${d.ventesACredit > 0 ? `, dont ${fcfa(d.ventesACredit)} à crédit` : ''}.` : 'Aucune vente enregistrée.',
    d.nbVentes && d.margeBrute !== undefined && `Marge : ${gras(d.margeBrute)}.`,
    d.depenses > 0 && `Dépenses : ${gras(d.depenses)}.`,
    d.topArticles?.[0] && `Article le plus vendu : ${d.topArticles[0].designation}.`,
    d.veille?.ventes > 0 && `La veille : ${fcfa(d.veille.ventes)}.`,
  ].filter(Boolean).join('\n'),
  on_me_doit: (d) => d.total <= 0 ? "Personne ne te doit d'argent." : `On te doit ${gras(d.total)}.\n${liste(
    d.parClient.slice(0, 5).map((c: D) => `${c.client} : ${fcfa(c.reste)}${c.montantEnRetard > 0 ? `, dont ${fcfa(c.montantEnRetard)} en retard` : ''}`))}${
    d.parClient.length > 5 ? `\nEt ${s(d.parClient.length - 5, 'autre client')}, dans « À recevoir, à payer ».` : ''}`,
  je_dois: (d) => d.total <= 0 ? "Tu ne dois rien à tes fournisseurs." : `Tu dois ${gras(d.total)}.\n${liste(
    d.dettes.slice(0, 5).map((x: D) => `${x.fournisseur} : ${fcfa(x.reste)}${x.enRetard ? ', en retard' : x.echeance ? `, avant le ${date(x.echeance)}` : ''}`))}`,
  argent_disponible: ({ soldes: a, prevision30Jours: p }) => `Tu as ${gras(a.especes + a.mtnMomo + a.orangeMoney + a.banque)}.\n${liste([
    `Caisse : ${fcfa(a.especes)}`, `MTN MoMo : ${fcfa(a.mtnMomo)}`, `Orange Money : ${fcfa(a.orangeMoney)}`, `Banque : ${fcfa(a.banque)}`])}\nDans 30 jours, si chacun paie à temps : ${fcfa(p.soldeProjete)}.`,
  ce_mois: ({ comparaison: { moisCourant: m, moisPrecedent: a } }) => [
    m.resultat >= 0 ? `Ce mois-ci, il te reste ${gras(m.resultat)}.` : `Ce mois-ci, tu perds ${gras(-m.resultat)}.`,
    liste([`Ventes : ${fcfa(m.ca)}`, `Coût des articles vendus : ${fcfa(m.cogs)}`, `Dépenses : ${fcfa(m.depenses)}`]),
    a.ca > 0 && `Le mois dernier : ${fcfa(a.ca)} de ventes et ${a.resultat >= 0 ? fcfa(a.resultat) : `une perte de ${fcfa(-a.resultat)}`}${a.resultat >= 0 ? ' de reste' : ''}.`,
  ].filter(Boolean).join('\n'),
  bilan_periode: ({ stats: m, articles }) => [
    `Ventes : ${gras(m.ca)}. Marge : ${gras(m.marge)}. Dépenses : ${gras(m.depenses)}.`,
    articles?.length > 0 && DIRE.articles!(articles),
  ].filter(Boolean).join('\n'),
  articles: (l) => !l.length ? "Pas encore de vente ce mois-ci : je ne peux pas comparer tes articles." :
    `${l[0].designation} te rapporte le plus : ${gras(l[0].marge)} de marge.${l.length > 1 ? `\nEnsuite :\n${liste(l.slice(1, 4).map((a: D) => `${a.designation} : ${fcfa(a.marge)}`))}` : ''}`,
  stock: (d) => [
    d.enAlerte.length ? `${s(d.enAlerte.length, 'article')} à surveiller.\n${liste(d.enAlerte.slice(0, 6).map((x: D) => `${x.nom} : ${x.stock} en stock`))}` : 'Aucun article ne manque.',
    d.aCommander[0] && `À commander d'abord : ${d.aCommander[0].quantiteConseillee} × ${d.aCommander[0].nom}.`,
  ].filter(Boolean).join('\n'),
  depenses: (d) => `Dépenses : ${gras(d.total)}.${d.parCategorie.length ? `\n${liste(d.parCategorie.slice(0, 5).map((c: D) => `${c.libelle} : ${fcfa(c.total)}`))}` : ''}`,
  a_decider: (l) => !l.length ? 'Rien ne presse en ce moment.' : liste(l.map((p: D) => `${p.probleme} : ${fcfa(p.impactFinancier)}. ${p.actionSuggeree}.`)),
};

const simple = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const COURANTES: [RegExp, string][] = [
  [/^combien (j ai|ai je|on a) gagne ce mois( ci)?$/, 'ce_mois'],
  [/^quel article (me )?rapporte le plus$/, 'articles'],
  [/^combien de ventes? (aujourd hui|j ai fait aujourd hui)$/, 'ma_journee'],
  [/^(combien j ai vendu|qu est ce que j ai vendu) aujourd hui$/, 'ma_journee'],
  [/^qui me doit de l argent$/, 'on_me_doit'],
  [/^(a qui je dois|qui je dois|je dois combien|combien je dois)( de l argent)?$/, 'je_dois'],
  [/^combien (d argent )?(j ai|il me reste)( en caisse)?$/, 'argent_disponible'],
  [/^(qu est ce qui|quels articles) (manque|manquent|va manquer|vont manquer)$/, 'stock'],
];
/** Lecture à faire pour une question courante, ou `null` si elle demande le modèle. Seule une question exacte est reconnue. */
export const questionCourante = (texte: string) => COURANTES.find(([r]) => r.test(simple(texte)))?.[1] ?? null;

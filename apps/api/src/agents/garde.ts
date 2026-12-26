/**
 * Garde-fou des réponses de l'assistant.
 *  - Le modèle ne voit jamais d'identifiant technique : chaque UUID devient une référence courte (`ref3`).
 *  - Les montants lui arrivent déjà écrits (« 4 700 FCFA ») : il les recopie au lieu de les recomposer.
 *  - Un montant de sa réponse qui ne vient ni d'un outil ni de la conversation est refusé.
 */
export const fcfa = (n: number) => `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;

const UUID = /[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/gi;
const ARGENT = /^(ventes|ventesACredit|montant\w*|marge\w*|depenses|especes|mtnMomo|orangeMoney|banque|reste|total\w*|prix\w*|valeur\w*|cout\w*|ca|ca_ht|cogs|resultat|moisCourant|moisPrecedent|moyenneHistorique|ecart|plafond\w*|impactFinancier|solde\w*|entreesAttendues|sortiesAttendues|creancesEnRetard|chargesFixes\w*|seuilCa\w*)$/;

export class Garde {
  private readonly refs = new Map<string, string>();
  private readonly connus = new Set<number>();

  /** Prépare le résultat d'un outil pour le modèle, et retient ses nombres. */
  montrer(v: unknown, cle = ''): unknown {
    if (typeof v === 'number') {
      this.connus.add(Math.abs(Math.round(v)));
      return ARGENT.test(cle) && !/Pct$/.test(cle) ? fcfa(v) : v;
    }
    if (typeof v === 'string') { this.retenir(v); return v.replace(UUID, (u) => this.ref(u)); }
    if (Array.isArray(v)) return v.map((x) => this.montrer(x, cle));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, this.montrer(x, k)]));
    return v;
  }

  /** Rend aux références leur identifiant, avant d'exécuter un outil. */
  rendre<T>(v: T): T {
    if (typeof v === 'string') return ([...this.refs].find(([, r]) => r === v)?.[0] ?? v) as T;
    if (Array.isArray(v)) return v.map((x) => this.rendre(x)) as T;
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, this.rendre(x)])) as T;
    return v;
  }

  /** Retient les nombres d'un texte déjà vu par la personne (question, conversation, fiche proposée). */
  retenir(texte: string): void {
    for (const m of texte.replace(UUID, ' ').matchAll(/\d+(?:[ \u00a0\u202f.]\d{3})*/g)) this.connus.add(lireNombre(m[0]));
  }

  /** Montants de la réponse que rien ne justifie. */
  inventes(texte: string): number[] {
    return [...texte.matchAll(/(\d+(?:[ \u00a0\u202f.]\d{3})*)(?:\*\*)?[ \u00a0\u202f]*(?:F ?CFA|XAF|francs?\b)/gi)]
      .map((m) => lireNombre(m[1]!)).filter((n) => !this.connus.has(n));
  }

  private ref(u: string): string {
    const cle = u.toLowerCase();
    if (!this.refs.has(cle)) this.refs.set(cle, `ref${this.refs.size + 1}`);
    return this.refs.get(cle)!;
  }
}
const lireNombre = (s: string) => Number(s.replace(/\D/g, ''));

/** Retire d'une réponse toute trace d'identifiant (« avec l'identifiant ref3 », « (ref3) »). */
export const sansReferences = (texte: string) => texte
  .replace(/\s*[([]?(?:,?\s*(?:avec|dont)?\s*(?:l['’]|son |pour )?(?:identifiant|référence|id)\s*(?:est|:)?\s*)?(?:\bref\d+\b|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})[)\]]?/gi, '').trim();

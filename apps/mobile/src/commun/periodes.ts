// COPIE de apps/web/src/lib/periodes.ts : modifier l'original puis lancer « npm run sync ».
import type { TypeRapport } from './api';
/** Mois 0-indexé. Arithmétique entière : `Date.setMonth` saute un mois quand le mois visé est plus court. */
export interface Repere { annee: number; mois: number }
const premier = (a: number, m: number) => new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 10);
/** Bornes [début, fin[ du mois, trimestre ou année qui contient le repère. */
export function bornes(type: TypeRapport, r: Repere): { debut: string; fin: string } {
  if (type === 'annuel') return { debut: premier(r.annee, 0), fin: premier(r.annee + 1, 0) };
  const [m, n] = type === 'trimestriel' ? [Math.floor(r.mois / 3) * 3, 3] : [r.mois, 1];
  return { debut: premier(r.annee, m), fin: premier(r.annee, m + n) };
}
export function decaler(type: TypeRapport, r: Repere, delta: number): Repere {
  const t = r.annee * 12 + r.mois + delta * (type === 'annuel' ? 12 : type === 'trimestriel' ? 3 : 1);
  return { annee: Math.floor(t / 12), mois: ((t % 12) + 12) % 12 };
}
export const nomPeriode = (type: TypeRapport, r: Repere) => type === 'annuel' ? String(r.annee) : type === 'trimestriel' ? `${['1er', '2e', '3e', '4e'][Math.floor(r.mois / 3)]} trimestre ${r.annee}`
  : new Date(r.annee, r.mois, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
/** Fin saisie comprise → borne exclue. */
export const lendemain = (j: string) => new Date(Date.parse(`${j}T00:00:00Z`) + 864e5).toISOString().slice(0, 10);

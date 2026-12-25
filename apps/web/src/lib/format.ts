import { formaterFCFA } from '@kombi/shared';
import { Banknote, Landmark, ReceiptText, Smartphone, type LucideIcon } from 'lucide-react';
import type { CompteArgent } from './api.js';

export const fcfa = (n: number) => formaterFCFA(Math.round(n));
export const nombre = (n: number) => Math.round(n).toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ');
/** 8 200 000 → « 8,2 M » ; 640 000 → « 640 k ». Pour les graphiques et petites cases seulement. */
export function abrege(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e9) return `${(n / 1e9).toFixed(1).replace('.', ',').replace(',0', '')} Md`;
  if (a >= 1e6) return `${(n / 1e6).toFixed(1).replace('.', ',').replace(',0', '')} M`;
  if (a >= 1e4) return `${Math.round(n / 1e3)} k`;
  return nombre(n);
}
/** Les dates du serveur sont soit 'AAAA-MM-JJ', soit 'AAAA-MM-JJ HH:MM:SS' en UTC. */
export function enDate(d: string): Date {
  if (d.length === 10) return new Date(`${d}T12:00:00`);
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(d) ? d : `${d.replace(' ', 'T')}Z`);
}
export const dateCourte = (d: string | null | undefined) =>
  d ? enDate(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sans date';
export const heure = (d: string) => (d.length > 10 ? enDate(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '');
export function jourRelatif(d: string): string {
  const x = enDate(d); const auj = new Date();
  const ecart = Math.round((new Date(auj.toDateString()).getTime() - new Date(x.toDateString()).getTime()) / 864e5);
  if (ecart === 0) return "Aujourd'hui";
  if (ecart === 1) return 'Hier';
  return x.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...(x.getFullYear() !== auj.getFullYear() && { year: 'numeric' }) });
}
export const pluriel = (n: number, un: string, plusieurs = `${un}s`) => `${nombre(n)} ${n > 1 ? plusieurs : un}`;
export const contient = (texte: string, cherche: string) => sansAccent(texte).includes(sansAccent(cherche));
const sansAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export interface Moyen { code: string; nom: string; Icone: LucideIcon; couleur: string }
export const MOYENS: Moyen[] = [
  { code: 'especes', nom: 'Espèces', Icone: Banknote, couleur: 'var(--k-especes)' },
  { code: 'orange_money', nom: 'Orange Money', Icone: Smartphone, couleur: 'var(--k-orange)' },
  { code: 'mtn_momo', nom: 'MTN MoMo', Icone: Smartphone, couleur: 'var(--k-momo)' },
  { code: 'virement', nom: 'Virement', Icone: Landmark, couleur: 'var(--k-banque)' },
  { code: 'cheque', nom: 'Chèque', Icone: ReceiptText, couleur: 'var(--k-banque)' },
];
export const nomMoyen = (code: string | null | undefined) => MOYENS.find((m) => m.code === code)?.nom ?? (code ? 'Autre' : 'À crédit');

export const COMPTES: { code: CompteArgent; nom: string; Icone: LucideIcon; couleur: string; numero: string }[] = [
  { code: 'especes', nom: 'Caisse', Icone: Banknote, couleur: 'var(--k-especes)', numero: '571' },
  { code: 'orangeMoney', nom: 'Orange Money', Icone: Smartphone, couleur: 'var(--k-orange)', numero: '5521' },
  { code: 'mtnMomo', nom: 'MTN MoMo', Icone: Smartphone, couleur: 'var(--k-momo)', numero: '5522' },
  { code: 'banque', nom: 'Banque', Icone: Landmark, couleur: 'var(--k-banque)', numero: '521' },
];
export const nomCompte = (c: string | null) => COMPTES.find((x) => x.code === c)?.nom ?? '';

/** Lien WhatsApp. Sans numéro, WhatsApp laisse choisir le contact. Indicatif du Cameroun par défaut. */
export function lienWhatsApp(telephone: string | null | undefined, texte: string): string {
  let n = (telephone ?? '').replace(/[^\d+]/g, '').replace(/^(\+|00)/, '');
  if (n.length === 9) n = `237${n}`;
  return `https://wa.me/${n.length >= 11 ? n : ''}?text=${encodeURIComponent(texte)}`;
}
export const nomRole: Record<string, string> = {
  admin: 'Administrateur', gerant: 'Gérant', caissier: 'Caissier', comptable: 'Comptable', employe: 'Employé', magasinier: 'Magasinier',
};
export const STATUTS: Record<string, { nom: string; ton: 'ok' | 'attente' | 'alerte' | 'neutre' }> = {
  brouillon: { nom: 'Brouillon', ton: 'neutre' }, envoyee: { nom: 'À encaisser', ton: 'attente' }, a_credit: { nom: 'À crédit', ton: 'attente' },
  payee_partiellement: { nom: 'Payée en partie', ton: 'attente' }, payee: { nom: 'Payée', ton: 'ok' }, regle: { nom: 'Réglé', ton: 'ok' },
  en_retard: { nom: 'En retard', ton: 'alerte' }, annulee: { nom: 'Annulée', ton: 'neutre' }, annule: { nom: 'Annulé', ton: 'neutre' },
};

/** Regroupe en gardant l'ordre (Object.groupBy manque sur les téléphones un peu anciens). */
export function parGroupe<T>(liste: T[], cle: (x: T) => string): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const x of liste) { const k = cle(x); const l = m.get(k); if (l) l.push(x); else m.set(k, [x]); }
  return [...m];
}

/** « 291 boîtes », « 3 kg », « 12 » : accorde les unités écrites en toutes lettres, pas les abréviations. */
export const enUnites = (n: number, unite?: string | null) =>
  !unite || unite === 'unite' ? nombre(n) : `${nombre(n)} ${Math.abs(n) > 1 && unite.length > 2 && !/[sxz.]$/i.test(unite) ? `${unite}s` : unite}`;

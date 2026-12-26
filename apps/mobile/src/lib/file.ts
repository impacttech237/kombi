/**
 * Saisies faites sans réseau. Chacune est écrite sur l'appareil avant l'envoi et porte un `clientUuid` :
 * le serveur déduplique dessus, un renvoi ne crée jamais de doublon. Même contrat que le site.
 */
import { randomUUID } from 'expo-crypto';
import * as a from '../commun/api';
import { effacer, ecrire, tous } from './disque';
import { ErreurApi } from './http';

export type TypeSaisie = 'vente' | 'depense' | 'tiers' | 'stock_entree' | 'paiement_vente' | 'paiement_facture' | 'paiement_achat' | 'tresorerie' | 'commande';
export interface Saisie {
  clientUuid: string; entrepriseId: string; type: TypeSaisie; payload: Record<string, unknown>;
  creeLe: number; auteur: string; erreur?: string;
}
export const uuid = () => randomUUID();
export function jourLocal(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const RAYON = 'saisies';
let auteur = '';
export const poserAuteur = (id: string) => { auteur = id; prevenir(); };
const memoire = new Map<string, Saisie>();
let charge = false;
const abonnes = new Set<() => void>();
let instantane: Saisie[] = [];
function prevenir() {
  if (!charge) { charge = true; for (const s of tous<Saisie>(RAYON)) memoire.set(s.clientUuid, s); }
  // Sur un téléphone partagé, chacun ne voit et n'envoie que ses propres saisies.
  instantane = [...memoire.values()].filter((s) => s.auteur === auteur).sort((x, y) => x.creeLe - y.creeLe);
  for (const f of abonnes) f();
}
const poser = (s: Saisie) => { ecrire(RAYON, s.clientUuid, s); memoire.set(s.clientUuid, s); prevenir(); };
const oter = (id: string) => { effacer(RAYON, id); memoire.delete(id); prevenir(); };
export const file = { lire: () => instantane, suivre: (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; } };

function rejouer(s: Saisie): Promise<unknown> {
  const { entrepriseId: e, clientUuid } = s;
  const faiteLe = jourLocal(new Date(s.creeLe));
  // Envoyée un autre jour, la saisie garde la date où elle a été faite.
  const dateOperation = (s.payload.dateOperation as string | null | undefined) ?? (faiteLe === jourLocal() ? null : faiteLe);
  const p = { ...s.payload, clientUuid, dateOperation } as never;
  const id = (k: string) => s.payload[k] as string;
  switch (s.type) {
    case 'vente': return a.enregistrerVente(e, p);
    case 'depense': return a.creerDepense(e, p);
    case 'tiers': return a.creerTiers(e, p);
    case 'stock_entree': return a.approvisionner(e, id('produitId'), p);
    case 'paiement_vente': return a.payerVente(e, id('venteId'), p);
    case 'paiement_facture': return a.payerFacture(e, id('factureId'), p);
    case 'paiement_achat': return a.payerAchat(e, id('achatId'), p);
    case 'tresorerie': return a.operationTresorerie(e, p);
    case 'commande': return a.creerCommande(e, p);
  }
}

let tour: Promise<unknown> = Promise.resolve();
function chacunSonTour<T>(f: () => Promise<T>): Promise<T> {
  const suite = tour.then(f);
  tour = suite.catch(() => {});
  return suite;
}
type Issue = { etat: 'envoye'; resultat: unknown } | { etat: 'attente' } | { etat: 'refuse'; erreur: Error };
async function envoyer(s: Saisie): Promise<Issue> {
  try { const resultat = await rejouer(s); oter(s.clientUuid); return { etat: 'envoye', resultat }; }
  catch (e) {
    if (!(e instanceof ErreurApi) || e.reessayable) return { etat: 'attente' };
    poser({ ...s, erreur: e.message });
    return { etat: 'refuse', erreur: e };
  }
}
/** Envoie ce qui attend, dans l'ordre. S'arrête à la première panne. Rend le nombre d'envois réussis. */
export function synchroniser(): Promise<number> {
  return chacunSonTour(async () => {
    let n = 0;
    for (const s of instantane.filter((x) => !x.erreur)) {
      const r = await envoyer(s);
      if (r.etat === 'attente') break;
      if (r.etat === 'envoye') n++;
    }
    return n;
  });
}
/** Rend le résultat du serveur, ou `null` si la saisie attend le réseau. Un refus est levé comme une erreur et rien n'est gardé. */
export async function enregistrer<T>(entrepriseId: string, type: TypeSaisie, payload: Record<string, unknown>, clientUuid = uuid()): Promise<T | null> {
  const s: Saisie = { clientUuid, entrepriseId, type, payload, creeLe: Date.now(), auteur };
  poser(s);
  const r = await chacunSonTour(() => (memoire.has(clientUuid) ? envoyer(s) : Promise.resolve<Issue>({ etat: 'attente' })));
  if (r.etat === 'refuse') { oter(clientUuid); throw r.erreur; }
  return r.etat === 'envoye' ? r.resultat as T : null;
}
export const reessayer = (s: Saisie) => { poser({ ...s, erreur: undefined }); return synchroniser(); };
export const abandonner = (s: Saisie) => oter(s.clientUuid);

/**
 * Lecture des données : affichage immédiat de la dernière version connue (gardée sur l'appareil,
 * donc lisible sans réseau), puis mise à jour en fond. Une saisie appelle `rafraichir()`.
 */
import { useState } from 'react';
import useSWR, { mutate, type Cache, type State } from 'swr';
import { db } from '../offline/db.js';
import { messageErreur } from './api.js';

const cache = new Map<string, State<unknown>>();
const aEcrire = new Set<string>();
let minuteur = 0;
function ecrire() {
  minuteur = 0;
  const lignes = [...aEcrire].flatMap((cle) => { const v = cache.get(cle)?.data; return v === undefined ? [] : [{ cle, valeur: v }]; });
  aEcrire.clear();
  void db.lectures.bulkPut(lignes).catch(() => {});
}
/** À appeler avant le premier rendu : recharge les dernières données lues sur cet appareil. */
export async function chargerCache() {
  await db.lectures.each((l) => { cache.set(l.cle, { data: l.valeur }); }).catch(() => {});
}
export async function viderCache() { cache.clear(); await db.lectures.clear().catch(() => {}); }

export const fournisseur = (): Cache => ({
  keys: () => cache.keys(),
  get: (cle) => cache.get(cle) as never,
  set: (cle, v) => {
    const change = cache.get(cle)?.data !== (v as State<unknown>).data;
    cache.set(cle, v as State<unknown>);
    if (change) { aEcrire.add(cle); minuteur ||= window.setTimeout(ecrire, 400); }
  },
  delete: (cle) => { cache.delete(cle); void db.lectures.delete(cle).catch(() => {}); },
});

/** `useDonnees(entrepriseId, 'produits', listerProduits)` ; `null` comme entreprise = ne pas charger. */
export function useDonnees<T>(entrepriseId: string | null | undefined | false, nom: string, lire: (entrepriseId: string) => Promise<T>) {
  const { data, error, isLoading, mutate: relire } = useSWR<T>(
    entrepriseId ? `${entrepriseId}/${nom}` : null, () => lire(entrepriseId as string),
  );
  return { data, erreur: error && data === undefined ? messageErreur(error) : '', charge: isLoading && data === undefined, relire };
}

/** Après une saisie : tout ce qui est affiché est relu. */
export const rafraichir = () => { void mutate(() => true); };

/** État d'un envoi de formulaire. `lancer` rend `true` si tout s'est bien passé. */
export function useEnvoi() {
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState('');
  async function lancer(fn: () => Promise<unknown>): Promise<boolean> {
    setCharge(true); setErreur('');
    try { await fn(); return true; }
    catch (e) { setErreur(messageErreur(e)); return false; }
    finally { setCharge(false); }
  }
  return { charge, erreur, setErreur, lancer };
}

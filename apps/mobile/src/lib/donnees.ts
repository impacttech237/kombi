/** Lecture des données : la dernière version connue s'affiche tout de suite (même sans réseau), puis elle est mise à jour en fond. */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { ecrire, lire as lireDisque, vider } from './disque';
import { messageErreur } from './http';

interface Case { data?: unknown; erreur: string; charge: boolean; le: number; lire?: () => Promise<unknown>; ecoute: Set<() => void>; encours?: Promise<void>; vu: object }
const cases = new Map<string, Case>();
const RAYON = 'lectures';
function caseDe(cle: string): Case {
  let c = cases.get(cle);
  if (!c) { c = { data: lireDisque(RAYON, cle), erreur: '', charge: false, le: 0, ecoute: new Set(), vu: {} }; cases.set(cle, c); }
  return c;
}
const prevenir = (c: Case) => { c.vu = {}; for (const f of c.ecoute) f(); };
function charger(cle: string, force = false): Promise<void> {
  const c = caseDe(cle);
  if (c.encours) return force ? c.encours.then(() => charger(cle)) : c.encours;
  if (!c.lire || (!force && Date.now() - c.le < 4000)) return Promise.resolve();
  c.charge = true; prevenir(c);
  c.encours = c.lire().then((d) => { c.data = d; c.erreur = ''; c.le = Date.now(); if (cases.get(cle) === c) ecrire(RAYON, cle, d); }, (e) => { c.erreur = messageErreur(e); })
    .finally(() => { c.charge = false; c.encours = undefined; prevenir(c); });
  return c.encours;
}

export function useDonnees<T>(entrepriseId: string | null | undefined | false, nom: string, lire: (entrepriseId: string) => Promise<T>) {
  const cle = entrepriseId ? `${entrepriseId}-${nom}` : null;
  const suivre = useCallback((f: () => void) => { if (!cle) return () => {}; const c = caseDe(cle); c.ecoute.add(f); return () => { c.ecoute.delete(f); }; }, [cle]);
  useSyncExternalStore(suivre, () => (cle ? caseDe(cle).vu : null), () => null);
  useEffect(() => { if (cle) { caseDe(cle).lire = () => lire(entrepriseId as string); void charger(cle); } }, [cle]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = cle ? caseDe(cle) : null;
  const data = c?.data as T | undefined;
  return {
    data, erreur: data === undefined ? c?.erreur ?? '' : '', charge: data === undefined && !c?.erreur,
    relire: () => (cle ? charger(cle, true) : Promise.resolve()),
    remplacer: (f: (d: T | undefined) => T | undefined) => { if (c) { c.data = f(data); prevenir(c); } },
  };
}
/** Après une saisie : tout ce qui est affiché est relu, le reste le sera à la prochaine ouverture. */
export const rafraichir = () => Promise.all([...cases].map(([cle, c]) => { c.le = 0; return c.ecoute.size ? charger(cle, true) : undefined; }));
export function viderLectures() { cases.clear(); vider(RAYON); }

export function useEnvoi() {
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState('');
  async function lancer(f: () => Promise<unknown>): Promise<boolean> {
    if (charge) return false;
    setCharge(true); setErreur('');
    let ok = true;
    try { await f(); } catch (e) { setErreur(messageErreur(e)); ok = false; }
    setCharge(false);
    return ok;
  }
  return { charge, erreur, setErreur, lancer };
}

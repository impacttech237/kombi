import { createContext, useCallback, useContext } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { Permission } from '@kombi/shared';
import type { EntrepriseResume } from './api.js';

export interface Espace {
  entreprise: EntrepriseResume; entreprises: EntrepriseResume[]; nom: string; id: string;
  peut: (p: Permission) => boolean; changer: (id: string) => void; recharger: () => Promise<unknown>; deconnecter: () => void;
}
export const ContexteEspace = createContext<Espace | null>(null);
export function useEspace(): Espace {
  const e = useContext(ContexteEspace);
  if (!e) throw new Error('Espace absent');
  return e;
}

/** Feuille ouverte par l'adresse (`?id=…`, `?nouveau=…`) : le bouton Retour du téléphone la ferme. */
export function useOuvert(nom: string): [string | null, (v: string | null) => void] {
  const [params, setParams] = useSearchParams();
  const lieu = useLocation();
  const aller = useNavigate();
  const changer = useCallback((v: string | null) => {
    if (v === null && (lieu.state as { ouvert?: boolean } | null)?.ouvert) { aller(-1); return; }
    const p = new URLSearchParams(params);
    if (v === null) p.delete(nom); else p.set(nom, v);
    setParams(p, v === null ? { replace: true } : { state: { ouvert: true } });
  }, [aller, lieu.state, nom, params, setParams]);
  return [params.get(nom), changer];
}

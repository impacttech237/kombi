/** Qui est connecté, dans quelle entreprise, avec quels droits. */
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { listerEntreprises, type EntrepriseResume } from '../commun/api';
import { peut as aLeDroit, type Permission } from '../commun/authz';
import type { RoleMembre } from '../commun/enums';
import { ecrire, effacer, lire } from './disque';
import { rafraichir, viderLectures } from './donnees';
import { poserAuteur, synchroniser } from './file';
import { appeler, authentifier, aUnJeton, chargerJeton, poserJeton, quandDeconnecte } from './http';

export interface Utilisateur { id: string; name: string; email: string }
interface Session {
  pret: boolean; utilisateur: Utilisateur | null; entreprises: EntrepriseResume[] | null; entreprise: EntrepriseResume | null;
  entrer: (route: 'sign-in' | 'sign-up', corps: Record<string, string>) => Promise<void>; sortir: () => Promise<void>;
  changer: (id: string) => void; renommer: (nom: string) => void; recharger: () => Promise<void>;
}
const Contexte = createContext<Session | null>(null);
const R = 'session';

export function FournisseurSession({ children }: { children: ReactNode }) {
  const [pret, setPret] = useState(false);
  const [utilisateur, setUtilisateur] = useState<Utilisateur | null>(null);
  const [entreprises, setEntreprises] = useState<EntrepriseResume[] | null>(null);
  const [choisie, setChoisie] = useState<string | null>(null);

  const recharger = useCallback(async () => { const l = await listerEntreprises(); setEntreprises(l); ecrire(R, 'entreprises', l); }, []);
  const accueillir = useCallback((u: Utilisateur) => {
    // Une autre personne se connecte sur ce téléphone : elle ne voit rien de la précédente.
    if (lire<Utilisateur>(R, 'dernier')?.id !== u.id) { viderLectures(); effacer(R, 'entreprises'); setEntreprises(null); }
    ecrire(R, 'utilisateur', u); ecrire(R, 'dernier', u); poserAuteur(u.id); setUtilisateur(u);
  }, []);
  const oublier = useCallback(async () => { await poserJeton(null); effacer(R, 'utilisateur'); poserAuteur(''); setUtilisateur(null); router.dismissTo('/'); }, []);

  useEffect(() => {
    quandDeconnecte(() => { void oublier(); });
    void chargerJeton().then((j) => {
      const u = lire<Utilisateur>(R, 'utilisateur');
      setEntreprises(lire<EntrepriseResume[]>(R, 'entreprises') ?? null); setChoisie(lire<string>(R, 'choisie') ?? null);
      if (j && u) { accueillir(u); void recharger().catch(() => {}); }
      setPret(true);
    });
  }, [accueillir, oublier, recharger]);

  // Envoi des saisies en attente : au démarrage, au retour dans l'appli, puis toutes les 30 secondes s'il en reste.
  useEffect(() => {
    if (!utilisateur) return;
    const envoyer = () => { if (aUnJeton()) void synchroniser().then((n) => { if (n) void rafraichir(); }); };
    const etat = AppState.addEventListener('change', (s) => { if (s === 'active') { envoyer(); void rafraichir(); } });
    const t = setInterval(envoyer, 30_000);
    envoyer();
    return () => { etat.remove(); clearInterval(t); };
  }, [utilisateur]);

  const v = useMemo<Session>(() => ({
    pret, utilisateur, entreprises, entreprise: entreprises?.find((e) => e.id === choisie) ?? entreprises?.[0] ?? null,
    entrer: async (route, corps) => { const u = await authentifier(route, corps); accueillir({ id: u.id, name: u.name, email: u.email }); await recharger(); },
    sortir: async () => { await appeler('/api/auth/sign-out', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => {}); viderLectures(); effacer(R, 'dernier'); effacer(R, 'entreprises'); setEntreprises(null); await oublier(); },
    changer: (id) => { ecrire(R, 'choisie', id); setChoisie(id); }, recharger,
    renommer: (name) => { if (!utilisateur) return; const u = { ...utilisateur, name }; ecrire(R, 'utilisateur', u); setUtilisateur(u); },
  }), [pret, utilisateur, entreprises, choisie, accueillir, oublier, recharger]);
  return <Contexte.Provider value={v}>{children}</Contexte.Provider>;
}
export function useSession(): Session { const s = useContext(Contexte); if (!s) throw new Error('Session absente'); return s; }

/** Entreprise ouverte. Pendant la fermeture de session l'écran existe encore un instant : on rend un espace sans droits au lieu de planter. */
const RIEN: EntrepriseResume = { id: '', raison_sociale: '', niu: null, secteur: 'commerce', regime_fiscal: 'igs', assujetti_tva: 0, role: 'aucun' };
export function useEspace() {
  const { entreprise: e, entreprises, utilisateur, changer } = useSession();
  const entreprise = e && utilisateur ? e : RIEN;
  return {
    entreprise, entreprises: entreprises ?? [], id: entreprise.id, nom: utilisateur?.name ?? '', moi: utilisateur?.id ?? '', changer,
    peut: (p: Permission) => entreprise.role !== 'aucun' && aLeDroit(entreprise.role as RoleMembre, p),
  };
}

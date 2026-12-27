import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { peut, type RoleMembre } from '@kombi/shared';
import { useSession, signOut } from './lib/auth.js';
import { listerEntreprises, type EntrepriseResume } from './lib/api.js';
import { ContexteEspace, type Espace as TEspace } from './lib/espace.js';
import { rafraichir, viderCache } from './lib/donnees.js';
import { mutationsDe } from './offline/db.js';
import { activerSyncAuto } from './offline/sync.js';
import { Coquille } from './components/Coquille.js';
import { Attente, Bouton, Confirmer, Vide } from './components/kit.js';
import { Marque } from './components/Marque.js';
import { ecranDe, ecransPour } from './nav.js';
import { Accueil } from './pages/Accueil.js';
import { Connexion } from './pages/Connexion.js';

const page = <K extends string>(charge: () => Promise<Record<K, React.ComponentType>>, nom: K) =>
  lazy(() => charge().then((m) => ({ default: m[nom] })));
const Caisse = page(() => import('./pages/Caisse.js'), 'Caisse');
const Ventes = page(() => import('./pages/Ventes.js'), 'Ventes');
const Stock = page(() => import('./pages/Stock.js'), 'Stock');
const Factures = page(() => import('./pages/Factures.js'), 'Factures');
const Commandes = page(() => import('./pages/Operations.js'), 'Operations');
const Contacts = page(() => import('./pages/Contacts.js'), 'Contacts');
const Argent = page(() => import('./pages/Argent.js'), 'Argent');
const Depenses = page(() => import('./pages/Depenses.js'), 'Depenses');
const Credits = page(() => import('./pages/Credits.js'), 'Credits');
const Rapports = page(() => import('./pages/Rapports.js'), 'Rapports');
const Rentabilite = page(() => import('./pages/Rentabilite.js'), 'Rentabilite');
const Comptabilite = page(() => import('./pages/Comptabilite.js'), 'Comptabilite');
const Pieces = page(() => import('./pages/Pieces.js'), 'Pieces');
const Decider = page(() => import('./pages/Decider.js'), 'Decider');
const Assistant = page(() => import('./pages/Assistant.js'), 'Assistant');
const Equipe = page(() => import('./pages/Equipe.js'), 'Equipe');
const Reglages = page(() => import('./pages/Reglages.js'), 'Reglages');
const Compte = page(() => import('./pages/Compte.js'), 'Compte');
const Bienvenue = lazy(() => import('./pages/Bienvenue.js').then((m) => ({ default: m.Bienvenue })));

const Vitrine = lazy(() => import('./vitrine/Vitrine.js').then((m) => ({ default: m.Vitrine })));

const Demarrage = () => <div className="k-demarrage" role="status" aria-label="Chargement"><Marque taille={60} /></div>;

/** Garde les droits au niveau de l'adresse : la carte de navigation est la seule source. */
function Pages({ entreprise }: { entreprise: EntrepriseResume }) {
  const { pathname } = useLocation();
  const ecran = ecranDe(pathname);
  if (ecran && !ecransPour(entreprise).some((e) => e.chemin === ecran.chemin)) return <Navigate to="/" replace />;
  return (
    <Suspense fallback={<div className="k-page"><Attente lignes={6} /></div>}>
      <Routes>
        <Route path="/" element={<Accueil />} />
        <Route path="/caisse" element={<Caisse />} />
        <Route path="/ventes" element={<Ventes />} />
        <Route path="/stock" element={<Stock />} />
        <Route path="/factures" element={<Factures />} />
        <Route path="/commandes" element={<Commandes />} />
        <Route path="/contacts" element={<Contacts />} />
        <Route path="/argent" element={<Argent />} />
        <Route path="/depenses" element={<Depenses />} />
        <Route path="/credits/:vue?" element={<Credits />} />
        <Route path="/rapports" element={<Rapports />} />
        <Route path="/rentabilite" element={<Rentabilite />} />
        <Route path="/comptabilite/:vue?" element={<Comptabilite />} />
        <Route path="/pieces" element={<Pieces />} />
        <Route path="/a-decider" element={<Decider />} />
        <Route path="/assistant" element={<Assistant />} />
        <Route path="/equipe" element={<Equipe />} />
        <Route path="/reglages" element={<Reglages />} />
        <Route path="/compte" element={<Compte />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

const lireCache = (): EntrepriseResume[] | null => {
  try { return JSON.parse(localStorage.getItem('kombi.entreprises') ?? 'null') as EntrepriseResume[] | null; } catch { return null; }
};

function Espace({ nom }: { nom: string }) {
  const [entreprises, setEntreprises] = useState<EntrepriseResume[] | null>(lireCache);
  const [activeId, setActiveId] = useState(() => localStorage.getItem('kombi.entreprise'));
  const [ajout, setAjout] = useState(false);
  const [panne, setPanne] = useState(false);
  const [sortie, setSortie] = useState(0);
  const aller = useNavigate();

  async function recharger() {
    try {
      const es = await listerEntreprises();
      localStorage.setItem('kombi.entreprises', JSON.stringify(es));
      setEntreprises(es); setPanne(false);
    } catch { if (!lireCache()) setPanne(true); }
  }
  useEffect(() => { void recharger(); return activerSyncAuto(rafraichir); }, []);
  useEffect(() => {
    const ouvrir = () => setAjout(true);
    window.addEventListener('kombi:ajouter-entreprise', ouvrir);
    return () => window.removeEventListener('kombi:ajouter-entreprise', ouvrir);
  }, []);

  const active = entreprises?.find((e) => e.id === activeId) ?? entreprises?.[0];
  useEffect(() => { if (active) localStorage.setItem('kombi.entreprise', active.id); }, [active]);

  async function quitter() {
    await viderCache();
    for (const c of ['kombi.entreprise', 'kombi.entreprises', 'kombi.logged', 'kombi.nom']) localStorage.removeItem(c);
    try { await signOut(); } finally { location.replace('/'); }
  }
  const espace = useMemo<TEspace | null>(() => active && entreprises ? {
    entreprise: active, entreprises, id: active.id, nom: nom || active.raison_sociale,
    peut: (p) => peut(active.role as RoleMembre, p),
    changer: (id) => { setActiveId(id); localStorage.setItem('kombi.entreprise', id); aller('/'); },
    recharger, deconnecter: () => { void mutationsDe(0).then((l) => { if (l.length) setSortie(l.length); else void quitter(); }); },
  } : null, [active, entreprises, nom, aller]);

  if (!entreprises) return panne
    ? <div className="k-demarrage"><Vide titre="Impossible de joindre Kombi" action={<Bouton onClick={() => void recharger()}>Réessayer</Bouton>}>Vérifie ta connexion internet.</Vide></div>
    : <Demarrage />;
  if (!espace || ajout) return (
    <Suspense fallback={<Demarrage />}>
      <Bienvenue annuler={espace ? () => setAjout(false) : undefined}
        cree={(id) => { setActiveId(id); localStorage.setItem('kombi.entreprise', id); void recharger().then(() => { setAjout(false); aller('/'); }); }} />
    </Suspense>
  );
  return (
    <ContexteEspace.Provider value={espace}>
      <Coquille key={espace.id}><Pages entreprise={espace.entreprise} /></Coquille>
      {sortie > 0 && (
        <Confirmer titre="Des saisies ne sont pas encore envoyées" bouton="Se déconnecter quand même" fermer={() => setSortie(0)} faire={quitter}>
          <p>{sortie > 1 ? `${sortie} saisies attendent` : 'Une saisie attend'} encore internet. Elles restent sur cet appareil et partiront quand tu te reconnecteras avec ce compte.</p>
        </Confirmer>
      )}
    </ContexteEspace.Provider>
  );
}

/** Sans compte ouvert : la page d'accueil à la racine, sauf dans l'application installée ou avec un lien reçu par email. */
function Dehors() {
  const { pathname, search } = useLocation();
  const installee = matchMedia('(display-mode: standalone)').matches;
  if (pathname !== '/' || installee || new URLSearchParams(search).has('token') || !navigator.onLine) return <Connexion key={pathname} creer={pathname === '/inscription'} />;
  return <Suspense fallback={<Demarrage />}><Vitrine /></Suspense>;
}

export function App() {
  const { data: session, isPending } = useSession();
  const [horsLigne] = useState(() => !navigator.onLine);
  const [vuUneFois, setVu] = useState(false);
  useEffect(() => { if (!isPending) setVu(true); }, [isPending]);
  useEffect(() => {
    if (!session) return;
    localStorage.setItem('kombi.logged', '1');
    localStorage.setItem('kombi.utilisateur', session.user.id);
    localStorage.setItem('kombi.nom', session.user.name ?? '');
  }, [session]);

  const dejaConnecte = localStorage.getItem('kombi.logged') === '1';
  if (session) return <Espace nom={session.user.name?.trim() ?? ''} />;
  // Sans réseau, on entre avec les dernières données gardées sur l'appareil.
  if (dejaConnecte && (horsLigne || !navigator.onLine)) return <Espace nom={localStorage.getItem('kombi.nom') ?? ''} />;
  if (isPending && !vuUneFois && dejaConnecte) return <Demarrage />;
  return <Dehors />;
}

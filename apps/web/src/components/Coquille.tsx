/** Cadre de l'application : barre latérale (ordinateur), barre du bas (téléphone), recherche Ctrl K, alertes, hors-ligne. */
import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Bell, Building2, Check, ChevronsUpDown, CloudOff, CloudUpload, Menu, Plus, Search, TriangleAlert, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { listerNotifications } from '../lib/api.js';
import { rafraichir, useDonnees } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { dateCourte, nomRole, pluriel } from '../lib/format.js';
import { abandonner, reessayer, synchroniser } from '../offline/sync.js';
import type { Mutation } from '../offline/db.js';
import { useEnLigne, useFile } from '../offline/useReseau.js';
import { barrePour, ecranDe, sectionsPour } from '../nav.js';
import { Bouton, Feuille, Ligne, Pastille, Rond, Vide } from './kit.js';
import { Marque } from './Marque.js';

const Commande = lazy(() => import('./Commande.js').then((m) => ({ default: m.Commande })));

const NOM_SAISIE: Record<Mutation['type'], string> = {
  vente: 'Vente', depense: 'Dépense', tiers: 'Contact', stock_entree: 'Entrée de stock', paiement_vente: 'Paiement reçu',
  paiement_facture: 'Paiement de facture', paiement_achat: 'Paiement fournisseur', tresorerie: "Mouvement d'argent", commande: 'Commande',
  operation_tache: 'Tâche', operation_commentaire: 'Commentaire', operation_cout: 'Coût', operation_echeance: 'Échéance',
  operation_piece: 'Pièce jointe', equipe_disponibilite: 'Disponibilité', equipe_frais: "Frais d'équipe",
};
const CHEMIN_NOTIF: Record<string, string> = {
  facture: '/factures', stock: '/stock', creance: '/credits', vente: '/credits', dette: '/credits/payer', charge: '/depenses', depense: '/depenses', fiscal: '/comptabilite', commande: '/commandes',
};
const cheminNotif = (type: string) => Object.entries(CHEMIN_NOTIF).find(([k]) => type.includes(k))?.[1] ?? '/a-decider';

export function Coquille({ children }: { children: ReactNode }) {
  const espace = useEspace();
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);
  const [cherche, setCherche] = useState(false);
  const [alertes, setAlertes] = useState(false);
  const [choix, setChoix] = useState(false);
  const notifs = useDonnees(espace.id, 'notifications', listerNotifications);
  const nb = notifs.data?.length ?? 0;

  useEffect(() => { setMenu(false); setCherche(false); setAlertes(false); setChoix(false); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    document.title = `${ecranDe(pathname)?.nom ?? 'Accueil'} · Kombi`;
    const clavier = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setCherche((o) => !o); }
    };
    window.addEventListener('keydown', clavier);
    return () => window.removeEventListener('keydown', clavier);
  }, [pathname]);

  const nav = (
    <nav className="k-nav" aria-label="Rubriques">
      {sectionsPour(espace.entreprise).map((s) => (
        <div key={s.titre}>
          {s.titre && <p>{s.titre}</p>}
          {s.ecrans.map((e) => (
            <NavLink key={e.chemin} to={e.chemin} end={e.chemin === '/'} onClick={() => setMenu(false)}><e.Icone />{e.nom}</NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
  const entreprise = (
    <button className="k-entreprise" onClick={() => setChoix(true)}>
      <Marque taille={38} />
      <span><b>{espace.entreprise.raison_sociale}</b><small>{nomRole[espace.entreprise.role] ?? espace.entreprise.role}</small></span>
      <ChevronsUpDown aria-hidden />
    </button>
  );

  return (
    <div className="k-app">
      <aside className="k-cote">{entreprise}{nav}</aside>
      <div className="k-corps">
        <header className="k-haut">
          <div className="k-haut-m">{entreprise}</div>
          <button className="k-haut-r" onClick={() => setCherche(true)}><Search /><span>Rechercher ou aller à</span><kbd>Ctrl K</kbd></button>
          <button className="k-ico" onClick={() => setAlertes(true)} aria-label={nb ? `${nb} alerte${nb > 1 ? "s" : ""}` : "Alertes"}><Bell />{nb > 0 && <i>{nb > 9 ? '9+' : nb}</i>}</button>
          <NavLink to="/compte" className="k-haut-c" aria-label="Mon compte"><Pastille nom={espace.nom} /></NavLink>
        </header>
        <EtatReseau />
        <main>{children}</main>
      </div>

      <nav className="k-bas" aria-label="Navigation principale">
        {barrePour(espace.entreprise).map((e) => (
          <NavLink key={e.chemin} to={e.chemin} end={e.chemin === '/'}><e.Icone /><span>{e.court ?? e.nom}</span></NavLink>
        ))}
        <button onClick={() => setMenu(true)} aria-expanded={menu}><Menu /><span>Menu</span></button>
      </nav>

      {menu && (
        <Dialog.Root open onOpenChange={setMenu}>
          <Dialog.Portal>
            <Dialog.Overlay className="k-voile" />
            <Dialog.Content className="k-tiroir" aria-describedby={undefined}>
              <div className="k-feuille-t"><Dialog.Title>Menu</Dialog.Title><Dialog.Close className="k-ico" aria-label="Fermer"><X /></Dialog.Close></div>
              {nav}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
      {cherche && <Suspense><Commande fermer={() => setCherche(false)} /></Suspense>}
      {alertes && <Alertes liste={notifs.data ?? []} fermer={() => setAlertes(false)} />}
      {choix && <ChoixEntreprise fermer={() => setChoix(false)} />}
    </div>
  );
}

function Alertes({ liste, fermer }: { liste: { type: string; gravite: string; libelle: string }[]; fermer: () => void }) {
  const aller = useNavigate();
  return (
    <Feuille titre="Alertes" fermer={fermer}>
      {liste.length === 0 ? <Vide Icone={Check} titre="Rien à signaler">Les retards, ruptures et échéances apparaîtront ici.</Vide> : (
        <div className="k-lignes">{liste.map((n, i) => (
          <Ligne key={i} avant={<Rond Icone={TriangleAlert} ton={n.gravite === 'critique' ? 'rouge' : 'ambre'} />} titre={n.libelle}
            onClick={() => { fermer(); aller(cheminNotif(n.type)); }} />
        ))}</div>
      )}
    </Feuille>
  );
}

function ChoixEntreprise({ fermer }: { fermer: () => void }) {
  const { entreprises, id, changer } = useEspace();
  return (
    <Feuille titre="Mes entreprises" fermer={fermer} pied={
      <Bouton bloc ton="doux" Icone={Plus} onClick={() => { fermer(); window.dispatchEvent(new Event('kombi:ajouter-entreprise')); }}>Ajouter une entreprise</Bouton>
    }>
      <div className="k-lignes">{entreprises.map((e) => (
        <Ligne key={e.id} avant={<Rond Icone={Building2} />} titre={e.raison_sociale} detail={nomRole[e.role] ?? e.role}
          droite={e.id === id ? <Check aria-label="Ouverte" className="k-vert" /> : undefined} onClick={() => { fermer(); if (e.id !== id) changer(e.id); }} />
      ))}</div>
    </Feuille>
  );
}

function EtatReseau() {
  const enLigne = useEnLigne();
  const { attente, refusees } = useFile();
  const [voir, setVoir] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  if (enLigne && !attente.length && !refusees.length) return null;
  const n = attente.length;
  return (
    <>
      <div className={`k-reseau ${refusees.length ? 'alerte' : enLigne ? 'attente' : ''}`} role="status">
        {refusees.length ? <TriangleAlert /> : enLigne ? <CloudUpload /> : <CloudOff />}
        <span>{refusees.length ? `${pluriel(refusees.length, 'saisie refusée', 'saisies refusées')} par le serveur`
          : enLigne ? `${pluriel(n, 'saisie')} à envoyer`
          : n ? `Hors ligne. ${pluriel(n, 'saisie gardée', 'saisies gardées')} sur cet appareil` : 'Hors ligne. Tu peux continuer à travailler'}</span>
        {(n > 0 || refusees.length > 0) && <button onClick={() => setVoir(true)}>Voir</button>}
      </div>
      {voir && (
        <Feuille titre="Saisies en attente" fermer={() => setVoir(false)} pied={n > 0 && enLigne && (
          <Bouton bloc charge={envoi} onClick={async () => {
            setEnvoi(true); const r = await synchroniser(); setEnvoi(false); rafraichir();
            if (r.envoyees) toast.success(`${pluriel(r.envoyees, 'saisie envoyée', 'saisies envoyées')}`);
          }}>Envoyer maintenant</Bouton>
        )}>
          <div className="k-lignes">
            {refusees.map((m) => (
              <div key={m.clientUuid} className="k-refus">
                <Ligne avant={<Rond Icone={TriangleAlert} ton="rouge" />} titre={NOM_SAISIE[m.type]} detail={m.erreur} droite={dateCourte(new Date(m.creeLe).toISOString())} />
                <div><Bouton petit ton="doux" onClick={() => void reessayer(m.clientUuid).then(rafraichir)}>Réessayer</Bouton>
                  <Bouton petit ton="texte" onClick={() => void abandonner(m.clientUuid)}>Abandonner cette saisie</Bouton></div>
              </div>
            ))}
            {attente.map((m) => <Ligne key={m.clientUuid} avant={<Rond Icone={CloudUpload} ton="gris" />} titre={NOM_SAISIE[m.type]}
              detail={dateCourte(new Date(m.creeLe).toISOString())} />)}
          </div>
        </Feuille>
      )}
    </>
  );
}

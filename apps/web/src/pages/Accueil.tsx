import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, CircleCheck, FileText, PackagePlus, ScrollText, ShoppingCart, Sparkles, TrendingDown, TrendingUp, TriangleAlert, Wallet } from 'lucide-react';
import {
  getCockpit, getParametresEntreprise, listerDecisions, listerOperationsTresorerie, listerProduits, listerVentesRecentes, resumeJour, soldesTresorerie, tendance7Jours,
} from '../lib/api.js';
import { useDonnees } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { COMPTES, enDate, fcfa, nombre, pluriel } from '../lib/format.js';
import { CHEMIN_DECISION } from '../nav.js';
import { Barres } from '../components/graphiques.js';
import { Attente, Badge, Bouton, Carte, Chiffre, Etat, Ligne, Rond, Vide } from '../components/kit.js';

export function Accueil() {
  const { nom, id, peut, entreprise } = useEspace();
  const aller = useNavigate();
  const ventes = peut('vente:read');
  const finance = peut('compta:read');
  const jour = useDonnees(ventes && id, 'jour', (e) => resumeJour(e));
  const tendance = useDonnees(ventes && id, 'tendance', tendance7Jours);
  const soldes = useDonnees(finance && id, 'soldes', soldesTresorerie);
  const cockpit = useDonnees(finance && id, 'cockpit', getCockpit);
  const decisions = useDonnees(peut('decision:read') && id, 'decisions', listerDecisions);
  const heure = new Date().getHours();
  const j = jour.data;
  const ecart = j?.veille && j.ventes > 0 && j.veille.ventes > 0 ? Math.round(((j.ventes - j.veille.ventes) / j.veille.ventes) * 100) : null;
  const total = soldes.data ? Object.values(soldes.data).reduce((s, x) => s + x, 0) : 0;
  const mois = cockpit.data?.comparaisonMensuelle;

  return (
    <div className="k-page large">
      <header className="k-entete"><div className="k-entete-t">
        <h1>{heure < 18 ? 'Bonjour' : 'Bonsoir'} {nom.split(' ')[0]}</h1>
        <p>{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      </div></header>

      {ventes ? (
        <section className="k-vedette">
          <div>
            <span>Ventes du jour</span>
            <strong className="k-gros">{j ? fcfa(j.ventes) : ' '}</strong>
            <span>{j && <>{pluriel(j.nbVentes, 'vente')}{j.nbFactures > 0 && ` et ${pluriel(j.nbFactures, 'facture')}`}{ecart !== null && Math.abs(ecart) <= 300 && `, ${ecart >= 0 ? '+' : ''}${ecart} % par rapport à hier`}{j.ventesCredit > 0 && `, dont ${fcfa(j.ventesCredit)} à crédit`}</>}</span>
          </div>
          <div className="k-rang">
            {peut('vente:create') && <Bouton Icone={ShoppingCart} onClick={() => aller('/caisse')}>Vendre</Bouton>}
            {peut('depense:manage') && <Bouton ton="doux" Icone={ScrollText} onClick={() => aller('/depenses?nouveau=1')}>Dépense</Bouton>}
            {peut('facture:manage') && <Bouton ton="doux" Icone={FileText} onClick={() => aller('/factures?nouveau=facture')}>Facture</Bouton>}
          </div>
        </section>
      ) : (
        <Carte nue>
          <Ligne avant={<Rond Icone={ArrowRight} />} titre="Voir les commandes en cours" onClick={() => aller(peut('stock:read') ? '/stock' : '/commandes')} />
        </Carte>
      )}

      {peut('entreprise:manage') && <Demarrage />}

      {finance && (
        <Carte titre="Argent disponible" action={<Link to="/argent">{soldes.data ? fcfa(total) : 'Voir'}</Link>}>
          <Etat d={soldes} lignes={1}>{(s) => (
            <div className="k-comptes">{COMPTES.map((c) => (
              <button key={c.code} className="k-compte" onClick={() => aller(`/argent?compte=${c.code}`)}>
                <span><c.Icone style={{ color: c.couleur }} />{c.nom}</span><b className={s[c.code] < 0 ? 'k-rouge' : ''}>{fcfa(s[c.code])}</b>
              </button>
            ))}</div>
          )}</Etat>
        </Carte>
      )}

      <div className="k-grille k-g21">
        <div className="k-pile">
          {ventes && (
            <Carte titre="Ventes des 7 derniers jours" action={<Link to="/ventes">Tout voir</Link>}>
              <Etat d={tendance}>{(t) => t.some((x) => x.total > 0) ? (
                <Barres nom="Ventes" accent={t.length - 1} data={t.map((x) => ({ label: enDate(x.jour).toLocaleDateString('fr-FR', { weekday: 'short' }), valeur: x.total }))} />
              ) : <Vide Icone={ShoppingCart} titre="Pas encore de vente cette semaine">Le graphique se remplit dès la première vente.</Vide>}</Etat>
            </Carte>
          )}
          {mois && (
            <div className="k-chiffres">
              <Chiffre nom="Ventes du mois" valeur={fcfa(mois.moisCourant.ca)} detail={<Variation pct={mois.variationCaPct} />} />
              <Chiffre nom="Marge du mois" valeur={fcfa(mois.moisCourant.marge)} detail={<Variation pct={mois.variationMargePct} />} />
              <Chiffre nom="Dépenses du mois" valeur={fcfa(mois.moisCourant.depenses)} detail={<Variation pct={mois.variationDepensesPct} inverse />} />
              <Chiffre nom="Il te reste" valeur={fcfa(mois.moisCourant.resultat)} ton={mois.moisCourant.resultat < 0 ? 'alerte' : 'ok'} detail="marge moins dépenses" />
            </div>
          )}
        </div>
        <div className="k-pile">
          {peut('decision:read') && (
            <Carte nue titre="À décider" action={(decisions.data?.length ?? 0) > 3 && <Link to="/a-decider">Tout voir</Link>}>
              {decisions.charge ? <Attente lignes={3} /> : decisions.data?.length ? decisions.data.slice(0, 3).map((d, i) => (
                <Ligne key={i} className="deux" avant={<Rond Icone={TriangleAlert} ton={d.urgence === 'haute' ? 'rouge' : 'ambre'} />} titre={d.probleme}
                  detail={d.actionSuggeree} onClick={() => aller(CHEMIN_DECISION[d.actionCible.page] ?? '/a-decider')} />
              )) : <Vide Icone={CircleCheck} titre="Tout va bien">Rien ne demande ton attention.</Vide>}
            </Carte>
          )}
          {j && j.topArticles.length > 0 && (
            <Carte nue titre="Les plus vendus aujourd'hui">
              {j.topArticles.slice(0, 5).map((a) => <Ligne key={a.designation} titre={a.designation} detail={pluriel(a.quantite, 'vendu')} droite={fcfa(a.montant)} />)}
            </Carte>
          )}
          <Carte nue><Ligne avant={<Rond Icone={Sparkles} />} titre="Poser une question à Kombi" detail={entreprise.secteur === 'service' ? 'Qui me doit de l’argent ?' : 'Quel article me rapporte le plus ?'} onClick={() => aller('/assistant')} /></Carte>
        </div>
      </div>
    </div>
  );
}

function Variation({ pct, inverse }: { pct: number | null; inverse?: boolean }) {
  if (pct === null) return <>pas de mois précédent</>;
  const bien = inverse ? pct <= 0 : pct >= 0;
  const Icone = pct >= 0 ? TrendingUp : TrendingDown;
  return <span className={bien ? 'k-vert' : 'k-rouge'} style={{ display: 'inline-flex', gap: 5, alignItems: 'center', fontSize: 13 }}><Icone style={{ width: 16, height: 16 }} />{pct > 0 ? '+' : ''}{Math.round(pct)} % sur un mois</span>;
}

/** Premiers pas : chaque étape se coche d'elle-même d'après les vraies données. Disparaît une fois terminé. */
function Demarrage() {
  const { id, entreprise } = useEspace();
  const aller = useNavigate();
  const service = entreprise.secteur === 'service';
  const produits = useDonnees(!service && id, 'produits', listerProduits);
  const ventes = useDonnees(id, 'ventes-recentes', listerVentesRecentes);
  const ops = useDonnees(id, 'operations-argent', listerOperationsTresorerie);
  const params = useDonnees(id, 'parametres', getParametresEntreprise);
  if (!ventes.data || !ops.data || !params.data || (!service && !produits.data)) return null;
  const etapes = [
    { fait: ops.data.length > 0, titre: "Dire combien tu as aujourd'hui", detail: 'Caisse, mobile money et banque', vers: '/argent?nouveau=depart', Icone: Wallet },
    ...(service ? [] : [{ fait: (produits.data?.length ?? 0) > 0, titre: 'Ajouter tes articles', detail: 'Nom, prix de vente, quantité en rayon', vers: '/stock?nouveau=1', Icone: PackagePlus }]),
    { fait: ventes.data.length > 0, titre: 'Enregistrer ta première vente', detail: 'Au comptant ou à crédit', vers: '/caisse', Icone: ShoppingCart },
    { fait: !!params.data.en_tete_facture || !!params.data.niu, titre: 'Personnaliser tes factures', detail: 'Adresse, NIU, couleur', vers: '/reglages', Icone: FileText },
  ];
  const faits = etapes.filter((e) => e.fait).length;
  if (faits === etapes.length || (ventes.data.length > 20)) return null;
  return (
    <Carte nue titre="Bien démarrer" action={<Badge ton="ok">{faits} sur {etapes.length}</Badge>}>
      <div className="k-etapes">{etapes.map((e) => (
        <Ligne key={e.titre} className={e.fait ? 'fait' : ''} avant={<Rond Icone={e.fait ? CircleCheck : e.Icone} ton={e.fait ? 'vert' : 'gris'} />}
          titre={e.titre} detail={e.detail} onClick={e.fait ? undefined : () => aller(e.vers)} droite={!e.fait && <ArrowRight className="k-doux" />} />
      ))}</div>
    </Carte>
  );
}

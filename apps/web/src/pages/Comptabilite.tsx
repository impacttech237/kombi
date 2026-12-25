import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Download, LockKeyhole, LockKeyholeOpen, ShieldAlert, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import {
  api, cloturerMois, definirBudget, etatsFinanciers, exporter, getBudget, journalAudit, listerClotures, listerMembres, previsionTresorerie, rouvrirMois, seuilRentabilite, simulerBaisseVentes, simulerRecrutement,
  type Budget, type Export, type LigneEtat,
} from '../lib/api.js';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { dateCourte, fcfa, heure, nombre, nomRole, pluriel } from '../lib/format.js';
import { lendemain } from '../lib/periodes.js';
import { jourLocal } from '../offline/db.js';
import { Badge, Bouton, Carte, Chiffre, Confirmer, Entier, Erreur, Etat, Fiche, Ligne, Montant, Onglets, Page, Rond, Texte, Vide } from '../components/kit.js';
import { Tableau } from './Rapports.js';

type Vue = 'etats' | 'budgets' | 'clotures' | 'exports' | 'journal';
export function Comptabilite() {
  const { peut } = useEspace();
  const { vue } = useParams();
  const aller = useNavigate();
  const vues: { value: Vue; label: string }[] = [{ value: 'etats', label: 'Résultat et bilan' }, ...(peut('budget:read') ? [{ value: 'budgets' as const, label: 'Budget et prévisions' }] : []), { value: 'clotures', label: 'Clôtures' }, { value: 'exports', label: 'Exports' }, ...(peut('audit:read') ? [{ value: 'journal' as const, label: 'Journal' }] : [])];
  const v = vues.find((x) => x.value === vue)?.value ?? 'etats';
  return (
    <Page large titre="Comptabilité" detail="Tenue toute seule à partir de tes ventes, achats et dépenses, selon le plan SYSCOHADA">
      <Onglets label="Rubrique" value={v} onChange={(x) => aller(x === 'etats' ? '/comptabilite' : `/comptabilite/${x}`, { replace: true })} options={vues} />
      {v === 'etats' ? <Etats /> : v === 'budgets' ? <Budgets /> : v === 'clotures' ? <Clotures /> : v === 'exports' ? <Exports /> : <Journal />}
    </Page>
  );
}

interface Igs { caCumule: number; regime: string; igs: { igsAnnuel: number; classe: number } | null }
const Lignes = ({ titre, lignes, total }: { titre: string; lignes: LigneEtat[]; total: number }) => <Tableau tete={['Compte', titre]} lignes={lignes.map((l) => [<span key="l"><small className="k-doux k-num">{l.numero}</small> {l.libelle}</span>, nombre(l.montant)])} pied={['Total', nombre(total)]} />;

function Etats() {
  const { id, entreprise } = useEspace();
  const [annee, setAnnee] = useState<number | undefined>();
  const igsRegime = entreprise.regime_fiscal === 'igs';
  const etats = useDonnees(id, `etats-${annee ?? 'cours'}`, (e) => etatsFinanciers(e, annee));
  const igs = useDonnees(igsRegime && annee === undefined && id, 'igs', (e) => api<Igs>('/api/fiscalite/igs', { entrepriseId: e }));
  return <Etat d={etats}>{(e) => <>
    {e.annees.length > 1 && <Onglets label="Année" value={String(e.annee)} onChange={(v) => setAnnee(Number(v))} options={e.annees.map((a) => ({ value: String(a), label: String(a) }))} />}
    <div className="k-chiffres">
      <Chiffre nom={`Gagné en ${e.annee}`} valeur={fcfa(e.resultat.produits)} /><Chiffre nom="Dépensé" valeur={fcfa(e.resultat.charges)} />
      <Chiffre nom={e.resultat.resultat >= 0 ? 'Bénéfice' : 'Perte'} valeur={fcfa(e.resultat.resultat)} ton={e.resultat.resultat < 0 ? 'alerte' : 'ok'} detail="avant impôt" />
      {igs.data?.igs && <Chiffre nom="Impôt IGS estimé" valeur={fcfa(igs.data.igs.igsAnnuel)} detail={`classe ${igs.data.igs.classe}, à déclarer avant le 15 avril`} />}
    </div>
    <div className="k-grille k-g2">
      <Carte titre="Compte de résultat"><Lignes titre="Produits" lignes={e.resultat.detailProduits} total={e.resultat.produits} /><div style={{ height: 16 }} /><Lignes titre="Charges" lignes={e.resultat.detailCharges} total={e.resultat.charges} /></Carte>
      <Carte titre="Bilan" action={<Badge ton={e.bilan.equilibre ? 'ok' : 'alerte'}>{e.bilan.equilibre ? 'Équilibré' : 'Écart à vérifier'}</Badge>}><Lignes titre="Ce que tu possèdes" lignes={e.bilan.actif} total={e.bilan.totalActif} /><div style={{ height: 16 }} /><Lignes titre="D'où vient l'argent" lignes={e.bilan.passif} total={e.bilan.totalPassif} /></Carte>
    </div>
    <p className="k-doux">Fais valider ces états par ton comptable avant une déclaration.</p>
  </>}</Etat>;
}

function Budgets() {
  const { id, peut } = useEspace();
  const mois = jourLocal().slice(0, 7);
  const budget = useDonnees(id, `budget-${mois}`, (e) => getBudget(e, mois));
  const seuil = useDonnees(id, 'seuil', seuilRentabilite);
  const [h, setH] = useState<'30' | '60' | '90'>('30');
  const prev = useDonnees(id, `prevision-${h}`, (e) => previsionTresorerie(e, Number(h) as 30));
  return (
    <div className="k-grille k-g2">
      <Carte titre="Dans les prochains jours" action={<Onglets label="Horizon" value={h} onChange={setH} options={[{ value: '30', label: '30 j' }, { value: '60', label: '60 j' }, { value: '90', label: '90 j' }]} />}>
        <Etat d={prev}>{(p) => <><Fiche lignes={[['Argent aujourd’hui', fcfa(p.soldeActuel)], ['À recevoir', `+${fcfa(p.entreesAttendues)}`], ['À payer', `-${fcfa(p.sortiesAttendues)}`], [`Dans ${h} jours`, <b key="b" className={p.soldeProjete < 0 ? 'k-rouge' : 'k-vert'} style={{ fontSize: 20 }}>{fcfa(p.soldeProjete)}</b>]]} />
          {p.creancesEnRetard > 0 && <p className="k-info ambre">{fcfa(p.creancesEnRetard)} en retard de paiement ne sont pas comptés dans ce que tu vas recevoir.</p>}</>}</Etat>
      </Carte>
      <Etat d={budget}>{(b) => <Objectifs key={mois + (b?.updated_at ?? '')} b={b} mois={mois} peut={peut('budget:manage')} />}</Etat>
      <Carte titre="Le minimum à vendre"><Etat d={seuil}>{(s) => s.seuilCaMensuel === null ? <Vide titre="Pas encore calculable">Il faut quelques ventes et tes charges fixes du mois.</Vide> : <>
        <strong className="k-gros" style={{ fontSize: 34 }}>{fcfa(s.seuilCaMensuel)}</strong><p className="k-doux">par mois pour ne pas perdre d'argent, avec {fcfa(s.chargesFixesMensuelles)} de charges fixes et {s.margeSurCoutsVariablesPct} % de marge.</p></>}</Etat></Carte>
      <Simulations />
    </div>
  );
}
function Objectifs({ b, mois, peut }: { b: Budget | null; mois: string; peut: boolean }) {
  const { id } = useEspace();
  const t = (n: number | null | undefined) => (n == null ? '' : String(n));
  const [ca, setCa] = useState(t(b?.ca_cible)); const [dep, setDep] = useState(t(b?.plafond_depenses)); const [marge, setMarge] = useState(t(b?.marge_cible_pct));
  const envoi = useEnvoi(); const n = (s: string) => (s ? Number(s) : null);
  return <Carte titre="Mes objectifs du mois"><form className="k-form" onSubmit={(e) => { e.preventDefault(); void envoi.lancer(async () => { await definirBudget(id, mois, { caCible: n(ca), plafondDepenses: n(dep), margeCiblePct: n(marge) }); toast.success('Objectifs enregistrés'); rafraichir(); }); }}>
    <Montant label="Je veux vendre" value={ca} onChange={setCa} readOnly={!peut} /><Montant label="Je ne veux pas dépenser plus de" value={dep} onChange={setDep} readOnly={!peut} /><Entier label="Marge visée" suffixe="%" value={marge} onChange={setMarge} readOnly={!peut} />
    {envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}{peut && <Bouton type="submit" ton="doux" charge={envoi.charge}>Enregistrer</Bouton>}
  </form></Carte>;
}
function Simulations() {
  const { id } = useEspace();
  const [pct, setPct] = useState(''); const [cout, setCout] = useState('');
  const [res, setRes] = useState<{ avant: number; apres: number } | null>(null);
  const envoi = useEnvoi();
  return <Carte titre="Et si…"><div className="k-form">
    <Entier label="… mes ventes baissaient de" suffixe="%" value={pct} onChange={(v) => { setPct(v.slice(0, 2)); setCout(''); setRes(null); }} />
    <Montant label="… j'embauchais ou j'investissais, par mois" value={cout} onChange={(v) => { setCout(v); setPct(''); setRes(null); }} />
    {envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}
    {res && <p className={`k-info${res.apres < 0 ? ' ambre' : ''}`}>Ta marge du mois passerait de {fcfa(res.avant)} à {fcfa(res.apres)}.</p>}
    <Bouton ton="doux" charge={envoi.charge} disabled={!Number(pct) && !Number(cout)} onClick={() => void envoi.lancer(async () => { const r = Number(pct) ? await simulerBaisseVentes(id, Number(pct)) : await simulerRecrutement(id, Number(cout)); setRes({ avant: r.margeActuelle, apres: r.margeProjetee }); })}>Calculer</Bouton>
  </div></Carte>;
}

const nomMois = (m: string) => new Date(`${m}-15T12:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
function Clotures() {
  const { id } = useEspace();
  const c = useDonnees(id, 'clotures', listerClotures);
  const [mois, setMois] = useState(() => { const d = new Date(); d.setDate(0); return jourLocal(d).slice(0, 7); });
  const [action, setAction] = useState<{ mois: string; ouvrir: boolean } | null>(null);
  return <div className="k-grille k-g2">
    <Carte titre="Clôturer un mois"><div className="k-form"><p className="k-doux">Une fois les comptes vérifiés, clôture le mois : plus aucune vente ni dépense ne pourra y être ajoutée par erreur.</p>
      <Texte label="Mois" type="month" value={mois} max={jourLocal().slice(0, 7)} onChange={setMois} /><Bouton Icone={LockKeyhole} disabled={!mois} onClick={() => setAction({ mois, ouvrir: false })}>Clôturer</Bouton></div></Carte>
    <Carte nue titre="Mois clôturés"><Etat d={c}>{(l) => l.length ? l.map((x) => <Ligne key={x.annee_mois} avant={<Rond Icone={LockKeyhole} />} titre={nomMois(x.annee_mois)} detail={`Clôturé le ${dateCourte(x.cloture_le)}`} droite={<Bouton petit ton="texte" Icone={LockKeyholeOpen} onClick={() => setAction({ mois: x.annee_mois, ouvrir: true })}>Rouvrir</Bouton>} />) : <Vide Icone={LockKeyhole} titre="Aucun mois clôturé" />}</Etat></Carte>
    {action && <Confirmer titre={`${action.ouvrir ? 'Rouvrir' : 'Clôturer'} ${nomMois(action.mois)} ?`} bouton={action.ouvrir ? 'Rouvrir' : 'Clôturer'} fermer={() => setAction(null)} faire={async () => { await (action.ouvrir ? rouvrirMois : cloturerMois)(id, action.mois); rafraichir(); }}><p>{action.ouvrir ? 'Il sera de nouveau possible de dater des opérations dans ce mois.' : "Plus rien ne pourra être daté dans ce mois. Tu pourras le rouvrir si besoin."}</p></Confirmer>}
  </div>;
}

const EXPORTS: { quoi: Export; nom: string; detail: string }[] = [
  { quoi: 'journal', nom: 'Journal comptable', detail: 'Toutes les écritures, pour ton comptable' }, { quoi: 'balance', nom: 'Balance', detail: 'Le total de chaque compte' },
  { quoi: 'ventes', nom: 'Ventes', detail: 'Une ligne par vente' }, { quoi: 'depenses', nom: 'Dépenses', detail: 'Une ligne par dépense' }, { quoi: 'produits', nom: 'Articles et stock', detail: 'Tes articles tels qu’ils sont aujourd’hui' },
];
function Exports() {
  const { id } = useEspace();
  const a = jourLocal();
  const [du, setDu] = useState(`${a.slice(0, 4)}-01-01`); const [au, setAu] = useState(a);
  const [charge, setCharge] = useState<Export | null>(null); const envoi = useEnvoi();
  return <Carte titre="Sortir mes données"><div className="k-form"><p className="k-doux">Des fichiers CSV qui s'ouvrent dans Excel. Tes données t'appartiennent.</p>
    <div className="k-duo"><Texte label="Du" type="date" value={du} onChange={(v) => v && setDu(v)} /><Texte label="Au" type="date" value={au} min={du} onChange={(v) => v && setAu(v)} /></div>
    {envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}
    <div className="k-lignes" style={{ margin: '0 -12px' }}>{EXPORTS.map((x) => <Ligne key={x.quoi} titre={x.nom} detail={x.detail} droite={<Bouton petit ton="doux" Icone={Download} charge={charge === x.quoi} aria-label={`Télécharger ${x.nom}`} onClick={() => { setCharge(x.quoi); void envoi.lancer(() => exporter(id, x.quoi, du, lendemain(au))).then(() => setCharge(null)); }}>Télécharger</Bouton>} />)}</div>
  </div></Carte>;
}

const ACTIONS: Record<string, string> = {
  'vente.enregistrer': 'Vente enregistrée', 'vente.annuler': 'Vente annulée', 'vente.payer': 'Paiement reçu', 'depense.creer': 'Dépense enregistrée', 'depense.annuler': 'Dépense annulée', 'stock.entree': 'Marchandise reçue', 'stock.ajuster': 'Quantité corrigée', 'stock.ajustement': 'Quantité corrigée',
  'facture.emettre': 'Facture validée', 'facture.payer': 'Facture encaissée', 'facture.avoir': 'Avoir créé', 'achat.payer': 'Fournisseur payé', 'mois.cloturer': 'Mois clôturé', 'mois.rouvrir': 'Mois rouvert', 'tresorerie.pointer': 'Argent compté', 'produit.modifier': 'Article modifié', 'produit.archiver': 'Article retiré',
};
function Journal() {
  const { id, peut } = useEspace();
  const j = useDonnees(id, 'journal', journalAudit);
  const membres = useDonnees(peut('membre:manage') && id, 'membres', listerMembres);
  const qui = (u: string, role: string) => membres.data?.find((m) => m.id === u)?.nom ?? (u === 'systeme' ? 'Kombi' : nomRole[role] ?? role);
  return <Etat d={j}>{(x) => <>
    <Carte nue><Ligne className="deux" avant={<Rond Icone={x.integrite.valide ? ShieldCheck : ShieldAlert} ton={x.integrite.valide ? 'vert' : 'rouge'} />} titre={x.integrite.valide ? 'Journal intact' : 'Le journal a été modifié'} detail={`${pluriel(x.integrite.nbLignes, 'ligne')}. Chaque ligne est scellée avec la précédente : une modification se verrait.`} /></Carte>
    <Carte nue>{x.entrees.length ? x.entrees.map((e) => <Ligne key={e.id} titre={ACTIONS[e.action] ?? e.action.replace(/[._]/g, ' ')} detail={qui(e.utilisateur_id, e.role)} droite={<small>{dateCourte(e.ts)}</small>} sousDroite={heure(e.ts)} />) : <Vide titre="Rien pour le moment" />}</Carte>
  </>}</Etat>;
}

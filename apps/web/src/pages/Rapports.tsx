import { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileText } from 'lucide-react';
import { getRapport, telechargerRapportCsv, type ParamsRapport, type TypeRapport } from '../lib/api.js';
import { useDonnees, useEnvoi } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { fcfa, nombre } from '../lib/format.js';
import { ouvrirPdf } from '../lib/partage.js';
import { bornes, decaler, lendemain, nomPeriode, type Repere } from '../lib/periodes.js';
import { jourLocal } from '../offline/db.js';
import { Barres, Classement } from '../components/graphiques.js';
import { Bouton, Carte, Chiffre, Erreur, Etat, Onglets, Page, Texte, Vide } from '../components/kit.js';

const TYPES: { value: TypeRapport; label: string }[] = [{ value: 'mensuel', label: 'Mois' }, { value: 'trimestriel', label: 'Trimestre' }, { value: 'annuel', label: 'Année' }, { value: 'personnalise', label: 'Dates au choix' }];
const pct = (x: number | null) => x === null ? undefined : `${x > 0 ? '+' : ''}${Math.round(x)} % sur la période d'avant`;

export function Rapports() {
  const { id } = useEspace();
  const auj = new Date();
  const [type, setType] = useState<TypeRapport>('mensuel');
  const [r, setR] = useState<Repere>({ annee: auj.getFullYear(), mois: auj.getMonth() });
  const [du, setDu] = useState(`${jourLocal().slice(0, 7)}-01`); const [au, setAu] = useState(jourLocal());
  const envoi = useEnvoi();
  const avant = bornes(type, decaler(type, r, -1));
  const p: ParamsRapport = type === 'personnalise' ? { type, debut: du, fin: lendemain(au < du ? du : au) } : { type, ...bornes(type, r), debutComparaison: avant.debut, finComparaison: avant.fin };
  const rapport = useDonnees(id, `rapport-${p.debut}-${p.fin}`, (e) => getRapport(e, p));
  const futur = type !== 'personnalise' && bornes(type, r).fin > jourLocal();
  const qs = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <Page large titre="Rapports" actions={<>
      <Bouton ton="doux" Icone={Download} charge={envoi.charge} onClick={() => void envoi.lancer(() => telechargerRapportCsv(id, p))}>Tableur</Bouton>
      <Bouton ton="doux" Icone={FileText} onClick={() => void ouvrirPdf(id, `/api/rapports/pdf?${qs}`)}>PDF</Bouton>
    </>}>
      {envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}
      <Onglets label="Période" value={type} onChange={setType} options={TYPES} />
      {type === 'personnalise' ? <div className="k-duo"><Texte label="Du" type="date" value={du} onChange={(v) => v && setDu(v)} /><Texte label="Au" type="date" value={au} min={du} onChange={(v) => v && setAu(v)} /></div> : (
        <div className="k-rang" style={{ justifyContent: 'center' }}>
          <button className="k-ico" aria-label="Période précédente" onClick={() => setR(decaler(type, r, -1))}><ChevronLeft /></button>
          <h2 style={{ minWidth: 200, textAlign: 'center', fontSize: 19 }}>{nomPeriode(type, r)}</h2>
          <button className="k-ico" aria-label="Période suivante" disabled={futur} style={futur ? { opacity: .3 } : undefined} onClick={() => setR(decaler(type, r, 1))}><ChevronRight /></button>
        </div>
      )}
      <Etat d={rapport}>{(x) => <>
        <div className="k-chiffres">
          <Chiffre nom="Ventes" valeur={fcfa(x.stats.ca)} detail={x.comparaison && pct(x.comparaison.variationCaPct)} />
          <Chiffre nom="Marge" valeur={fcfa(x.stats.marge)} detail={x.comparaison && pct(x.comparaison.variationMargePct)} />
          <Chiffre nom="Dépenses" valeur={fcfa(x.stats.depenses)} detail={x.comparaison && pct(x.comparaison.variationDepensesPct)} />
          <Chiffre nom="Il te reste" valeur={fcfa(x.stats.resultat)} ton={x.stats.resultat < 0 ? 'alerte' : 'ok'} detail="marge moins dépenses" />
        </div>
        <div className="k-grille k-g2">
          <Carte titre="Où part l'argent des ventes"><Barres nom="Montant" data={[{ label: 'Ventes', valeur: x.stats.ca }, { label: 'Coût des articles', valeur: x.stats.cogs }, { label: 'Dépenses', valeur: x.stats.depenses }, { label: 'Reste', valeur: x.stats.resultat }]} /></Carte>
          <Carte titre="Dépenses par poste">{x.depenses.parCategorie.length ? <Classement data={x.depenses.parCategorie.map((c) => ({ cle: c.categorie, nom: c.libelle, valeur: c.total }))} /> : <Vide titre="Aucune dépense" />}</Carte>
          <Carte titre="Meilleurs articles">{x.produits.length ? <Tableau tete={['Article', 'Vendus', 'Ventes', 'Marge']} lignes={x.produits.slice(0, 10).map((a) => [a.designation, nombre(a.quantite), nombre(a.ca_ht), nombre(a.marge)])} /> : <Vide titre="Aucune vente" />}</Carte>
          <Carte titre="Meilleurs clients">{x.clients.length ? <Tableau tete={['Client', 'Ventes', 'Montant', 'Marge']} lignes={x.clients.slice(0, 10).map((a) => [a.nom, nombre(a.nb_ventes), nombre(a.ca_ht), nombre(a.marge)])} /> : <Vide titre="Aucun client" />}</Carte>
        </div>
        {x.delaiMoyenPaiement.jours !== null && <p className="k-doux">Tes clients paient en moyenne {Math.round(x.delaiMoyenPaiement.jours)} jours après la facture.</p>}
      </>}</Etat>
    </Page>
  );
}

export const Tableau = ({ tete, lignes, pied }: { tete: string[]; lignes: React.ReactNode[][]; pied?: React.ReactNode[] }) => (
  <div className="k-tableau"><table><thead><tr>{tete.map((t, i) => <th key={t} className={i ? 'n' : ''}>{t}</th>)}</tr></thead>
    <tbody>{lignes.map((l, i) => <tr key={i}>{l.map((c, j) => <td key={j} className={j ? 'n' : ''}>{c}</td>)}</tr>)}</tbody>
    {pied && <tfoot><tr>{pied.map((c, j) => <td key={j} className={j ? 'n' : ''}>{c}</td>)}</tr></tfoot>}</table></div>
);

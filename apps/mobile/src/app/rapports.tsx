import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { getRapport, type ParamsRapport, type TypeRapport } from '../commun/api';
import { bornes, decaler, lendemain, nomPeriode, type Repere } from '../commun/periodes';
import { Bouton, Carte, Chiffre, Chiffres, Classement, DateChamp, Duo, Erreur, Etat, Ligne, Onglets, Page, T, Vide } from '../composants/kit';
import { ouvrirDocument } from '../composants/pieces';
import { useDonnees, useEnvoi } from '../lib/donnees';
import { jourLocal } from '../lib/file';
import { fcfa, nombre, pluriel } from '../lib/format';
import { useEspace } from '../lib/session';

const TYPES: { value: TypeRapport; label: string }[] = [{ value: 'mensuel', label: 'Mois' }, { value: 'trimestriel', label: 'Trimestre' }, { value: 'annuel', label: 'Année' }, { value: 'personnalise', label: 'Dates au choix' }];
const pct = (x: number | null | undefined) => x == null ? undefined : `${x > 0 ? '+' : ''}${Math.round(x)} % sur la période d'avant`;
export default function Rapports() {
  const { id } = useEspace(); const auj = new Date(); const [type, setType] = useState<TypeRapport>('mensuel'); const [r, setR] = useState<Repere>({ annee: auj.getFullYear(), mois: auj.getMonth() });
  const [du, setDu] = useState(`${jourLocal().slice(0, 7)}-01`); const [au, setAu] = useState(jourLocal); const envoi = useEnvoi();
  const avant = bornes(type, decaler(type, r, -1)); const p: ParamsRapport = type === 'personnalise' ? { type, debut: du, fin: lendemain(au < du ? du : au) } : { type, ...bornes(type, r), debutComparaison: avant.debut, finComparaison: avant.fin };
  const rapport = useDonnees(id, `rapport-${p.debut}-${p.fin}`, (e) => getRapport(e, p)); const futur = type !== 'personnalise' && bornes(type, r).fin > jourLocal();
  const sortir = (f: 'pdf' | 'csv') => void envoi.lancer(() => ouvrirDocument(id, `/api/rapports/${f}?${Object.entries(p).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&')}`, `rapport-${p.debut}.${f}`, f === 'pdf' ? 'application/pdf' : 'text/csv'));
  return (
    <Page>
      <Onglets label="Période" value={type} onChange={setType} options={TYPES} />
      {type === 'personnalise' ? <Duo><DateChamp label="Du" value={du} max={jourLocal()} onChange={(v) => v && setDu(v)} /><DateChamp label="Au" value={au} min={du} onChange={(v) => v && setAu(v)} /></Duo>
        : <View style={{ flexDirection: 'row', alignItems: 'center' }}><Bouton ton="texte" Icone={ChevronLeft} label="Période précédente" onClick={() => setR(decaler(type, r, -1))} /><T s="h2" style={{ flex: 1, textAlign: 'center' }}>{nomPeriode(type, r)}</T><Bouton ton="texte" Icone={ChevronRight} label="Période suivante" disabled={futur} onClick={() => setR(decaler(type, r, 1))} /></View>}
      <Etat d={rapport}>{(x) => <>
        <Chiffres>
          <Chiffre nom="Ventes" valeur={fcfa(x.stats.ca)} detail={pct(x.comparaison?.variationCaPct)} /><Chiffre nom="Marge" valeur={fcfa(x.stats.marge)} detail={pct(x.comparaison?.variationMargePct)} />
          <Chiffre nom="Dépenses" valeur={fcfa(x.stats.depenses)} detail={pct(x.comparaison?.variationDepensesPct)} /><Chiffre nom="Il te reste" valeur={fcfa(x.stats.resultat)} ton={x.stats.resultat < 0 ? 'alerte' : 'ok'} detail="marge moins dépenses" />
        </Chiffres>
        {!!envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}
        <Duo><Bouton bloc ton="doux" Icone={FileText} charge={envoi.charge} onClick={() => sortir('pdf')}>PDF</Bouton><Bouton bloc ton="doux" Icone={FileSpreadsheet} charge={envoi.charge} onClick={() => sortir('csv')}>Tableur</Bouton></Duo>
        <Carte titre="Où part l'argent des ventes"><Classement sansPart data={[{ cle: 'v', nom: 'Ventes', valeur: x.stats.ca }, { cle: 'c', nom: 'Coût des articles', valeur: x.stats.cogs }, { cle: 'd', nom: 'Dépenses', valeur: x.stats.depenses }, { cle: 'r', nom: 'Reste', valeur: x.stats.resultat }]} /></Carte>
        <Carte titre="Dépenses par poste">{x.depenses.parCategorie.length ? <Classement data={x.depenses.parCategorie.map((c) => ({ cle: c.categorie, nom: c.libelle, valeur: c.total }))} /> : <Vide titre="Aucune dépense" />}</Carte>
        <Carte nue titre="Meilleurs articles">{x.produits.length ? x.produits.slice(0, 10).map((a) => <Ligne key={a.designation} titre={a.designation} detail={pluriel(a.quantite, 'vendu')} droite={fcfa(a.ca_ht)} sousDroite={`marge ${nombre(a.marge)}`} />) : <Vide titre="Aucune vente" />}</Carte>
        <Carte nue titre="Meilleurs clients">{x.clients.length ? x.clients.slice(0, 10).map((a) => <Ligne key={a.tiers_id ?? a.nom} titre={a.nom} detail={pluriel(a.nb_ventes, 'achat')} droite={fcfa(a.ca_ht)} sousDroite={`marge ${nombre(a.marge)}`} />) : <Vide titre="Aucun client" />}</Carte>
        {x.delaiMoyenPaiement.jours !== null && <T s="doux">Tes clients paient en moyenne {Math.round(x.delaiMoyenPaiement.jours)} jours après la facture.</T>}
      </>}</Etat>
    </Page>
  );
}

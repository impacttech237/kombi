import { Ban, Paperclip, Plus, Repeat, ScrollText } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { analyserDepenses, annulerDepense, chargesAPayer, listerDepenses, supprimerPieceDepense, type ChargeAPayer, type Depense } from '../commun/api';
import { CATEGORIES_DEPENSE } from '../commun/depenses';
import { TAUX_TVA_EFFECTIF } from '../commun/tva';
import { annoncer, Badge, Bascule, Bouton, Carte, Chiffre, Chiffres, ChoixMoyen, Classement, DateChamp, Erreur, Etat, Feuille, Fiche, Formulaire, Info, Jour, Ligne, Liste, Montant, Onglets, Page, Recherche, Rond, T, Texte, Vide } from '../composants/kit';
import { BoutonPhoto, BoutonPiece, envoyerPhoto } from '../composants/pieces';
import { ChampTiers, type TiersChoisi } from '../composants/tiers';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees';
import { enregistrer, jourLocal, uuid } from '../lib/file';
import { contient, dateCourte, fcfa, jourRelatif, nomMoyen, parGroupe, pluriel } from '../lib/format';
import { useOuvert } from '../lib/ouvert';
import { useEspace } from '../lib/session';
import { useC } from '../lib/theme';

const nomCat = (c: string) => CATEGORIES_DEPENSE.find((x) => x.code === c)?.label ?? c;
export default function Depenses() {
  const { id, peut } = useEspace(); const C = useC(); const depenses = useDonnees(id, 'depenses', listerDepenses); const aPayer = useDonnees(id, 'charges-a-payer', chargesAPayer);
  const [vue, setVue] = useState<'liste' | 'analyse'>('liste'); const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [max, setMax] = useState(60);
  const [ouvert, setOuvert] = useOuvert('id'); const [nouveau, setNouveau] = useOuvert('nouveau'); const [modele, setModele] = useState<ChargeAPayer | null>(null);
  const l = depenses.data ?? []; const gere = peut('depense:manage'); const mois = jourLocal().slice(0, 7);
  const filtrees = l.filter((d) => (!cat || d.categorie === cat) && (!q || contient(`${d.libelle} ${d.tiers_nom ?? ''}`, q))); const choisie = l.find((d) => d.id === ouvert);
  return (
    <Page>
      <Onglets label="Affichage" value={vue} onChange={setVue} options={[{ value: 'liste', label: 'Dépenses' }, { value: 'analyse', label: 'Où part mon argent' }]} />
      {vue === 'analyse' ? <Analyse ouvrir={(c) => { setCat(c); setVue('liste'); }} /> : <>
        {l.length > 0 && <T s="doux">{fcfa(l.filter((d) => d.date.startsWith(mois)).reduce((s, d) => s + d.montant, 0))} ce mois-ci</T>}
        {gere && <Bouton bloc Icone={Plus} onClick={() => setNouveau('1')}>Nouvelle dépense</Bouton>}
        {gere && !!aPayer.data?.length && <Carte nue titre="À payer ce mois-ci">{aPayer.data.map((c) => <Ligne key={c.categorie + c.libelle} avant={<Rond Icone={Repeat} ton="ambre" />} titre={c.libelle} detail={`Payé la dernière fois le ${dateCourte(c.dernierPaiement)}`} droite={fcfa(c.montant)} sousDroite={<T s="petit" c="action">Payer</T>} onClick={() => setModele(c)} />)}</Carte>}
        {l.length > 8 && <View style={{ flexDirection: 'row' }}><Recherche value={q} onChange={setQ} placeholder="Libellé ou fournisseur" /></View>}
        {!!cat && <Bouton bloc petit ton="doux" onClick={() => setCat('')}>{`${nomCat(cat)} : tout afficher`}</Bouton>}
        <Carte nue><Etat d={depenses}>{() => !filtrees.length ? <Vide Icone={ScrollText} titre={l.length ? 'Aucune dépense trouvée' : 'Aucune dépense'}>{!l.length && 'Loyer, transport, électricité : note tout ce qui sort pour connaître ton vrai bénéfice.'}</Vide> : <>
          {parGroupe(filtrees.slice(0, max), (d) => d.date.slice(0, 10)).map(([j, d]) => <View key={j}><Jour droite={fcfa(filtrees.filter((x) => x.date.startsWith(j)).reduce((s, x) => s + x.montant, 0))}>{jourRelatif(j)}</Jour>
            {d.map((x) => <Ligne key={x.id} avant={<Rond Icone={x.recurrente ? Repeat : ScrollText} ton="gris" />} titre={x.libelle} detail={[nomCat(x.categorie), nomMoyen(x.mode_paiement)].join(' · ')} droite={fcfa(x.montant)} sousDroite={x.piece_cle && <Paperclip size={15} color={C.gris} accessibilityLabel="Reçu joint" />} onClick={() => setOuvert(x.id)} />)}</View>)}
          {filtrees.length > max && <Bouton bloc ton="texte" onClick={() => setMax(max + 100)}>Voir plus</Bouton>}
        </>}</Etat></Carte>
      </>}
      {choisie && <Detail d={choisie} fermer={() => setOuvert(null)} />}
      {(!!nouveau || modele) && <Nouvelle modele={modele} fermer={() => { if (modele) setModele(null); else setNouveau(null); }} />}
    </Page>
  );
}
function Analyse({ ouvrir }: { ouvrir: (categorie: string) => void }) {
  const { id } = useEspace(); const a = useDonnees(id, 'analyse-depenses', (e) => analyserDepenses(e));
  return <Etat d={a}>{(x) => { const depasse = (x.budget?.ecart ?? 0) > 0; return <>
    <Chiffres>
      <Chiffre nom="Ce mois-ci" valeur={fcfa(x.total)} />
      {x.budget?.plafondDepenses != null && <Chiffre nom="Budget du mois" valeur={fcfa(x.budget.plafondDepenses)} ton={depasse ? 'alerte' : 'ok'} detail={depasse ? `dépassé de ${fcfa(x.budget.ecart!)}` : `reste ${fcfa(-(x.budget.ecart ?? 0))}`} />}
      <Chiffre nom="Sans justificatif" valeur={String(x.sansJustificatif.length)} ton={x.sansJustificatif.length > 0 && 'attente'} />
    </Chiffres>
    <Carte titre="Par poste">{x.parCategorie.length ? <Classement ouvrir={ouvrir} data={x.parCategorie.map((c) => ({ cle: c.categorie, nom: c.libelle, valeur: c.total }))} /> : <Vide titre="Rien ce mois-ci" />}</Carte>
    <Carte titre="Mois par mois"><Classement sansPart data={x.evolutionMensuelle.map((m, i) => ({ cle: `${i}`, nom: m.moisLabel, valeur: m.total }))} max={12} /></Carte>
    {x.postesEnHausse.length > 0 && <Carte nue titre="En hausse">{x.postesEnHausse.map((p) => <Ligne key={p.categorie} titre={p.libelle} detail={`${fcfa(p.moisPrecedent)} le mois dernier`} droite={fcfa(p.moisCourant)} sousDroite={<T s="petit" c="rouge">+{fcfa(p.deltaMontant)}</T>} />)}</Carte>}
    {x.inhabituelles.length > 0 && <Carte nue titre="Inhabituel">{x.inhabituelles.map((p) => <Ligne key={p.categorie} titre={p.libelle} detail={`${fcfa(p.moyenneHistorique)} en temps normal`} droite={fcfa(p.total)} />)}</Carte>}
    {x.topFournisseurs.length > 0 && <Carte nue titre="À qui tu paies le plus">{x.topFournisseurs.map((f) => <Ligne key={f.nom} titre={f.nom} detail={pluriel(f.nb, 'dépense')} droite={fcfa(f.total)} />)}</Carte>}
    {x.parAgence.length > 1 && <Carte titre="Par point de vente"><Classement data={x.parAgence.map((c) => ({ cle: c.agence, nom: c.agence, valeur: c.total }))} /></Carte>}
  </>; }}</Etat>;
}
function Nouvelle({ modele, fermer }: { modele: ChargeAPayer | null; fermer: () => void }) {
  const { id, entreprise } = useEspace();
  const [categorie, setCategorie] = useState(modele?.categorie ?? 'autre'); const [libelle, setLibelle] = useState(modele?.libelle ?? ''); const [montant, setMontant] = useState(modele ? String(modele.montant) : ''); const [moyen, setMoyen] = useState(modele?.modePaiement ?? 'especes');
  const [fixe, setFixe] = useState(!!modele); const [date, setDate] = useState(jourLocal); const [agence, setAgence] = useState(''); const [tiers, setTiers] = useState<TiersChoisi | null>(modele?.tiersId ? { id: modele.tiersId, nom: modele.tiersNom ?? '', telephone: null } : null);
  const [tva, setTva] = useState(false); const [plus, setPlus] = useState(false); const [photo, setPhoto] = useState<string | null>(null); const [u] = useState(uuid); const envoi = useEnvoi();
  return (
    <Formulaire titre={modele ? `Payer : ${modele.libelle}` : 'Nouvelle dépense'} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={!Number(montant)} bouton={Number(montant) ? `Enregistrer ${fcfa(Number(montant))}` : 'Enregistrer'} valider={() => void envoi.lancer(async () => {
      const r = await enregistrer<{ depenseId: string }>(id, 'depense', { categorie, libelle: libelle.trim() || nomCat(categorie), montant: Number(montant), modePaiement: moyen, recurrente: fixe, agence: agence.trim() || null, tiersId: tiers?.id ?? null, tauxTva: tva ? TAUX_TVA_EFFECTIF : 0, ...(date !== jourLocal() && { dateOperation: date }) }, u);
      let sansPhoto = !!photo && !r;
      if (photo && r) await envoyerPhoto(id, `/api/depenses/${r.depenseId}/piece`, photo).catch(() => { sansPhoto = true; });
      annoncer(sansPhoto ? 'Dépense gardée, mais pas la photo : ajoute-la quand le réseau reviendra' : r ? 'Dépense enregistrée' : 'Gardée sur ce téléphone, envoi au retour du réseau', sansPhoto ? 'alerte' : 'ok'); void rafraichir(); fermer();
    })}>
      <Montant label="Montant" value={montant} onChange={setMontant} autoFocus={!modele} />
      <Liste label="Pour quoi ?" value={categorie} onChange={setCategorie} options={CATEGORIES_DEPENSE.map((c) => ({ value: c.code, label: c.label }))} />
      <Texte label="Précision" value={libelle} onChange={setLibelle} maxLength={160} aide="Facultatif" /><ChoixMoyen value={moyen} onChange={setMoyen} />
      <BoutonPhoto texte={photo ? 'Reçu joint, changer' : 'Joindre le reçu'} choisie={setPhoto} />
      <Bascule label="Revient chaque mois" detail="Kombi te la rappellera" value={fixe} onChange={setFixe} />
      {!plus ? <Bouton bloc ton="texte" onClick={() => setPlus(true)}>Date, fournisseur, point de vente</Bouton> : <>
        <DateChamp label="Date" value={date} max={jourLocal()} onChange={(v) => setDate(v || jourLocal())} /><ChampTiers type="fournisseur" value={tiers} onChange={setTiers} facultatif /><Texte label="Point de vente" value={agence} onChange={setAgence} maxLength={80} aide="Si tu en as plusieurs" />
        {entreprise.regime_fiscal !== 'igs' && !!entreprise.assujetti_tva && <Bascule label="TVA récupérable de 19,25 %" detail="Seulement avec une facture qui la mentionne" value={tva} onChange={setTva} />}
      </>}
    </Formulaire>
  );
}
function Detail({ d, fermer }: { d: Depense; fermer: () => void }) {
  const { id, peut } = useEspace(); const [annuler, setAnnuler] = useState(false); const [motif, setMotif] = useState(''); const piece = useEnvoi(); const retrait = useEnvoi(); const gere = peut('depense:manage'); const chemin = `/api/depenses/${d.id}/piece`;
  return (
    <Feuille titre={fcfa(d.montant)} detail={d.libelle} fermer={fermer}>
      <Fiche lignes={[['Poste', nomCat(d.categorie)], ['Date', dateCourte(d.date)], ['Payé par', nomMoyen(d.mode_paiement)], d.tiers_nom && ['Fournisseur', d.tiers_nom], d.agence && ['Point de vente', d.agence], !!d.recurrente && ['Fréquence', <Badge key="b">Chaque mois</Badge>]]} />
      {!!piece.erreur && <Erreur>{piece.erreur}</Erreur>}
      {d.piece_cle ? <><BoutonPiece chemin={chemin} nom={d.libelle} pdf={d.piece_cle.endsWith('.pdf')} texte="Voir le reçu" />{gere && <Bouton bloc ton="texte" charge={piece.charge} onClick={() => void piece.lancer(async () => { await supprimerPieceDepense(id, d.id); await rafraichir(); })}>Retirer le reçu</Bouton>}</>
        : gere ? <BoutonPhoto texte="Joindre le reçu" charge={piece.charge} choisie={(uri) => void piece.lancer(async () => { await envoyerPhoto(id, chemin, uri); annoncer('Reçu joint'); await rafraichir(); })} /> : <Info>Aucun reçu joint.</Info>}
      {gere && <Bouton bloc ton="texte" Icone={Ban} onClick={() => setAnnuler(true)}>Annuler cette dépense</Bouton>}
      {annuler && <Formulaire titre="Annuler cette dépense ?" danger fermer={() => setAnnuler(false)} bouton="Annuler la dépense" charge={retrait.charge} erreur={retrait.erreur} valider={() => void retrait.lancer(async () => { await annulerDepense(id, d.id, motif.trim()); annoncer('Dépense annulée'); void rafraichir(); fermer(); })}>
        <T s="doux">{fcfa(d.montant)} reviennent sur le compte utilisé. La trace reste dans le journal.</T><Texte label="Raison" value={motif} onChange={setMotif} maxLength={160} aide="Facultatif" /></Formulaire>}
    </Feuille>
  );
}

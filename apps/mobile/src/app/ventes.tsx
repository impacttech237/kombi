import { FileText, LockKeyhole, ShoppingCart } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { cloturerCaisse, listerVentesRecentes, resumeJour } from '../commun/api';
import { DetailVente } from '../composants/DetailVente';
import { Bascule, Bouton, Carte, Chiffre, Chiffres, DateChamp, Etat, Feuille, Fiche, Formulaire, Info, Jour, Ligne, Montant, Onglets, Page, Pastille, Rond, Statut, T, Texte, Vide } from '../composants/kit';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees';
import { jourLocal } from '../lib/file';
import { COMPTES, enDate, fcfa, heure, jourRelatif, MOYENS, nombre, nomMoyen, parGroupe, pluriel } from '../lib/format';
import { useOuvert } from '../lib/ouvert';
import { useEspace } from '../lib/session';

export default function Ventes() {
  const { peut } = useEspace(); const [vue, setVue] = useState<'jour' | 'liste'>('jour'); const [ouvert, setOuvert] = useOuvert('id'); const [cloture, setCloture] = useState(false);
  return (
    <Page>
      <Onglets label="Affichage" value={vue} onChange={setVue} options={[{ value: 'jour', label: 'Ma journée' }, { value: 'liste', label: 'Toutes les ventes' }]} />
      {peut('caisse:cloturer') && <Bouton bloc ton="doux" Icone={LockKeyhole} onClick={() => setCloture(true)}>Compter la caisse</Bouton>}
      {vue === 'jour' ? <Journee /> : <Liste ouvrir={setOuvert} />}
      {ouvert && <DetailVente venteId={ouvert} fermer={() => setOuvert(null)} />}
      {cloture && <Cloture fermer={() => setCloture(false)} />}
    </Page>
  );
}
function Journee() {
  const { id } = useEspace(); const auj = jourLocal(); const [jour, setJour] = useState(auj);
  const r = useDonnees(id, `jour-${jour}`, (e) => resumeJour(e, jour));
  return <>
    <DateChamp label="Jour" value={jour} max={auj} onChange={(v) => setJour(v || auj)} />
    <Etat d={r}>{(j) => <>
      <Chiffres>
        <Chiffre nom="Ventes" valeur={fcfa(j.ventes)} detail={[pluriel(j.nbVentes, 'vente'), j.nbFactures > 0 && pluriel(j.nbFactures, 'facture')].filter(Boolean).join(', ')} /><Chiffre nom="Dont à crédit" valeur={fcfa(j.ventesCredit)} />
        {j.marge !== undefined && <Chiffre nom="Marge" valeur={fcfa(j.marge)} detail="prix de vente moins coût" />}{j.depenses !== undefined && <Chiffre nom="Dépenses" valeur={fcfa(j.depenses)} />}
      </Chiffres>
      {j.encaissements && j.decaissements && <Carte nue titre="Argent du jour">{COMPTES.map((c) => <Ligne key={c.code} avant={<Rond Icone={c.Icone} ton="gris" couleur={c.couleur} />} titre={c.nom} detail={`Sorti ${nombre(j.decaissements![c.code])}`} droite={<T s="montant" c={j.encaissements![c.code] ? 'ok' : 'gris'}>+{nombre(j.encaissements![c.code])}</T>} />)}</Carte>}
      {j.parVendeur.length > 0 && <Carte nue titre="Par vendeur">{j.parVendeur.map((v) => <Ligne key={v.caissierId ?? 'x'} avant={<Pastille nom={v.nom} />} titre={v.nom} detail={pluriel(v.nb, 'vente')} droite={fcfa(v.total)} />)}</Carte>}
      <Carte nue titre="Articles vendus">{j.topArticles.length ? j.topArticles.map((a) => <Ligne key={a.designation} titre={a.designation} detail={pluriel(a.quantite, 'vendu')} droite={fcfa(a.montant)} />) : <Vide Icone={ShoppingCart} titre="Aucune vente ce jour" />}</Carte>
    </>}</Etat>
  </>;
}
function Liste({ ouvrir }: { ouvrir: (id: string) => void }) {
  const { id } = useEspace(); const ventes = useDonnees(id, 'ventes-recentes', listerVentesRecentes); const [max, setMax] = useState(60);
  return <Carte nue><Etat d={ventes}>{(l) => !l.length ? <Vide Icone={ShoppingCart} titre="Aucune vente">Tes ventes apparaîtront ici.</Vide> : <>
    {parGroupe(l.slice(0, max), (v) => jourLocal(enDate(v.date))).map(([j, x]) => <View key={j}>
      <Jour droite={fcfa(l.filter((v) => v.statut !== 'annulee' && jourLocal(enDate(v.date)) === j).reduce((s, v) => s + v.total_ttc, 0))}>{jourRelatif(j)}</Jour>
      {x.map((v) => { const M = MOYENS.find((m) => m.code === v.mode_paiement); return <Ligne key={v.id} avant={<Rond Icone={M?.Icone ?? FileText} ton="gris" couleur={M?.couleur} />} titre={v.tiers_nom ?? 'Vente au comptoir'} detail={[heure(v.date), nomMoyen(v.mode_paiement)].filter(Boolean).join(' · ')} droite={fcfa(v.total_ttc)} sousDroite={v.statut !== 'payee' && <Statut code={v.statut} />} onClick={() => ouvrir(v.id)} />; })}
    </View>)}
    {l.length > max && <Bouton bloc ton="texte" onClick={() => setMax(max + 100)}>Voir plus</Bouton>}
  </>}</Etat></Carte>;
}
/** Comptage de fin de journée. Le caissier compte sans voir le montant attendu : c'est ce qui rend le comptage utile. */
function Cloture({ fermer }: { fermer: () => void }) {
  const { id, peut } = useEspace(); const [especes, setEspeces] = useState(''); const [note, setNote] = useState(''); const [regul, setRegul] = useState(false);
  const [bilan, setBilan] = useState<{ soldeCalcule?: number; ecart?: number } | null>(null); const envoi = useEnvoi();
  if (bilan) return (
    <Feuille titre="Caisse comptée" fermer={fermer} pied={<Bouton bloc onClick={fermer}>Terminé</Bouton>}>
      {bilan.ecart === undefined ? <Vide Icone={LockKeyhole} titre="C'est noté">Ton comptage est transmis au responsable.</Vide> : <>
        <Fiche lignes={[['Compté', fcfa(Number(especes))], ['Attendu', fcfa(bilan.soldeCalcule ?? 0)], ['Écart', <T key="e" s="montant" c={bilan.ecart === 0 ? 'ok' : 'rouge'}>{bilan.ecart > 0 ? '+' : ''}{fcfa(bilan.ecart)}</T>]]} />
        {bilan.ecart === 0 ? <Info>La caisse est juste.</Info> : <T s="doux">{bilan.ecart < 0 ? "Il manque de l'argent : cherche une dépense ou un retrait non saisi." : "Il y a trop d'argent : cherche une vente non saisie."}{regul && " L'écart a été passé en comptabilité."}</T>}
      </>}
    </Feuille>
  );
  return (
    <Formulaire titre="Compter la caisse" detail="Compte les billets et les pièces, puis écris le total" fermer={fermer} bouton="Enregistrer le comptage" charge={envoi.charge} erreur={envoi.erreur} bloque={especes === ''}
      valider={() => void envoi.lancer(async () => { setBilan(await cloturerCaisse(id, { especes: Number(especes), note: note.trim() || null, regulariser: regul })); void rafraichir(); })}>
      <Montant label="Espèces comptées" value={especes} onChange={setEspeces} autoFocus /><Texte label="Remarque" value={note} onChange={setNote} maxLength={200} aide="Facultatif" />
      {peut('tresorerie:manage') && <Bascule label="Corriger la caisse si le compte est différent" detail="L'écart est enregistré, le solde devient celui que tu as compté" value={regul} onChange={setRegul} />}
    </Formulaire>
  );
}

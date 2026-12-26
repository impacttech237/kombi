import { useLocalSearchParams } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight, ClipboardCheck, Wallet } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { enregistrerPointage, listerMouvementsTresorerie, listerOperationsTresorerie, regulariserPointage, soldesTresorerie, type CompteArgent } from '../../commun/api';
import { annoncer, Bouton, Carte, DateChamp, Etat, Formulaire, Info, Jour, Ligne, Liste, Montant, Page, Rond, T, Texte, Vedette, vibrer, Vide } from '../../composants/kit';
import { rafraichir, useDonnees, useEnvoi } from '../../lib/donnees';
import { enregistrer, jourLocal, uuid } from '../../lib/file';
import { COMPTES, fcfa, jourRelatif, nomCompte, parGroupe } from '../../lib/format';
import { useEspace } from '../../lib/session';
import { useC } from '../../lib/theme';

const OPS = {
  apport: { nom: "Mettre de l'argent", aide: 'Argent personnel que tu ajoutes à ton affaire' }, retrait: { nom: "Prendre de l'argent", aide: 'Argent que tu sors pour toi, ce n’est pas une dépense' },
  transfert: { nom: "Déplacer de l'argent", aide: 'De la caisse vers la banque, par exemple' }, depart: { nom: 'Solde de départ', aide: 'Ce que tu avais avant de commencer avec Kombi' },
};
type Op = keyof typeof OPS;
export default function Argent() {
  const { id, peut } = useEspace(); const C = useC(); const { nouveau } = useLocalSearchParams<{ nouveau?: string }>();
  const soldes = useDonnees(id, 'soldes', soldesTresorerie); const mvts = useDonnees(id, 'mouvements', listerMouvementsTresorerie);
  const [compte, setCompte] = useState<CompteArgent | null>(null); const [op, setOp] = useState<Op | null>(null); const [compter, setCompter] = useState(false); const [max, setMax] = useState(50);
  useEffect(() => { if (nouveau && nouveau in OPS) setOp(nouveau as Op); }, [nouveau]);
  const gere = peut('tresorerie:manage'); const choisi = COMPTES.find((c) => c.code === compte);
  const liste = (mvts.data ?? []).filter((m) => !choisi || m.compte_numero === choisi.numero || (choisi.code === 'banque' && m.compte_numero.startsWith('52')));
  return (
    <Page>
      <Vedette nom="Tout ton argent" valeur={soldes.data ? fcfa(Object.values(soldes.data).reduce((s, x) => s + x, 0)) : ' '}>
        {gere && ([['apport', 'Mettre'], ['retrait', 'Prendre'], ['transfert', 'Déplacer']] as [Op, string][]).map(([o, n]) => <View key={o} style={{ flex: 1 }}><Bouton bloc petit ton="clair" onClick={() => setOp(o)}>{n}</Bouton></View>)}
      </Vedette>
      <Etat d={soldes} lignes={2}>{(s) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{COMPTES.map((c) => (
        <Pressable key={c.code} accessibilityRole="button" accessibilityState={{ selected: compte === c.code }} onPress={() => { vibrer(); setCompte(compte === c.code ? null : c.code); }} style={{ flexGrow: 1, flexBasis: '44%', backgroundColor: C.surface, borderRadius: 18, borderWidth: 2, borderColor: compte === c.code ? C.vert : 'transparent', padding: 14, gap: 4 }}>
          <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center' }}><c.Icone size={18} color={C[c.couleur]} /><T s="petit" numberOfLines={1}>{c.nom}</T></View><T s="montant" c={s[c.code] < 0 ? 'rouge' : 'encre'} numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 18 }}>{fcfa(s[c.code])}</T>
        </Pressable>
      ))}</View>}</Etat>
      {gere && soldes.data && Object.values(soldes.data).some((x) => x < 0) && <><Info ambre>Un compte est en dessous de zéro : il manque sans doute ton solde de départ ou un apport.</Info><Bouton bloc ton="texte" onClick={() => setOp('depart')}>Ajouter le solde de départ</Bouton></>}
      {peut('caisse:cloturer') && <Bouton bloc ton="doux" Icone={ClipboardCheck} onClick={() => setCompter(true)}>Compter mon argent</Bouton>}
      <Carte nue titre={choisi?.nom ?? 'Mouvements'}><Etat d={mvts}>{() => !liste.length ? <Vide Icone={Wallet} titre="Aucun mouvement" action={gere && <Bouton onClick={() => setOp('depart')}>Ajouter mon solde de départ</Bouton>}>Commence par dire combien tu as aujourd'hui.</Vide> : <>
        {parGroupe(liste.slice(0, max), (m) => m.date.slice(0, 10)).map(([j, l]) => <View key={j}><Jour>{jourRelatif(j)}</Jour>{l.map((m) => <Ligne key={m.id + m.compte_numero} avant={<Rond Icone={m.montant_net >= 0 ? ArrowDownLeft : ArrowUpRight} ton={m.montant_net >= 0 ? 'vert' : 'gris'} />} titre={m.libelle} detail={COMPTES.find((c) => m.compte_numero.startsWith(c.numero))?.nom ?? 'Banque'} droite={<T s="montant" c={m.montant_net >= 0 ? 'ok' : 'encre'}>{m.montant_net > 0 ? '+' : ''}{fcfa(m.montant_net)}</T>} />)}</View>)}
        {liste.length > max && <Bouton bloc ton="texte" onClick={() => setMax(max + 100)}>Voir plus</Bouton>}
      </>}</Etat></Carte>
      {op && <FormOperation key={op} type={op} fermer={() => setOp(null)} />}
      {compter && <Compter soldes={soldes.data} fermer={() => setCompter(false)} />}
    </Page>
  );
}
function FormOperation({ type, fermer }: { type: Op; fermer: () => void }) {
  const { id } = useEspace(); const ops = useDonnees(id, 'operations-argent', listerOperationsTresorerie); const o = OPS[type];
  const [montant, setMontant] = useState(''); const [frais, setFrais] = useState(''); const [motif, setMotif] = useState(''); const [date, setDate] = useState(jourLocal);
  const [de, setDe] = useState<CompteArgent>('especes'); const [vers, setVers] = useState<CompteArgent>(type === 'transfert' ? 'banque' : 'especes'); const [u, setU] = useState(uuid); const envoi = useEnvoi();
  const choix = COMPTES.map((c) => ({ value: c.code, label: c.nom })); const sort = type === 'retrait' || type === 'transfert'; const entre = type !== 'retrait';
  const deja = ops.data?.filter((x) => x.type === 'depart') ?? [];
  return (
    <Formulaire titre={o.nom} detail={o.aide} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bouton="Enregistrer" bloque={!Number(montant) || (type === 'transfert' && de === vers)} valider={() => void envoi.lancer(async () => {
      const r = await enregistrer(id, 'tresorerie', { type, de: sort ? de : null, vers: entre ? vers : null, montant: Number(montant), frais: Number(frais) || 0, motif: motif.trim() || null, ...(date !== jourLocal() && { dateOperation: date }) }, u);
      annoncer(r ? 'Enregistré' : 'Gardé sur ce téléphone, envoi au retour du réseau'); void rafraichir();
      if (type === 'depart') { setMontant(''); setU(uuid()); const reste = COMPTES.find((c) => c.code !== vers && !deja.some((d) => d.compte_vers === c.code)); if (reste) { setVers(reste.code); return; } }
      fermer();
    })}>
      {type === 'depart' && deja.length > 0 && <Info>Déjà enregistré : {deja.map((d) => `${nomCompte(d.compte_vers)} ${fcfa(d.montant)}`).join(', ')}</Info>}
      <Montant label="Montant" value={montant} onChange={setMontant} autoFocus />
      {sort && <Liste label="Depuis" value={de} onChange={(v) => setDe(v as CompteArgent)} options={choix} />}
      {entre && <Liste label={type === 'transfert' ? 'Vers' : 'Où est cet argent ?'} value={vers} onChange={(v) => setVers(v as CompteArgent)} options={choix} aide={type === 'transfert' && de === vers ? 'Choisis deux comptes différents' : undefined} />}
      {type === 'transfert' && <Montant label="Frais de transfert" value={frais} onChange={setFrais} aide="Pris sur le compte de départ, comptés en dépense" />}
      {type !== 'depart' && <Texte label="Remarque" value={motif} onChange={setMotif} maxLength={160} aide="Facultatif" />}
      <DateChamp label="Date" value={date} max={jourLocal()} onChange={setDate} />
    </Formulaire>
  );
}
function Compter({ soldes, fermer }: { soldes?: Record<CompteArgent, number>; fermer: () => void }) {
  const { id, peut } = useEspace(); const [compte, setCompte] = useState<CompteArgent>('especes'); const [montant, setMontant] = useState(''); const [res, setRes] = useState<{ id: string; ecart: number } | null>(null); const envoi = useEnvoi();
  const corrige = !!res && res.ecart !== 0 && peut('tresorerie:manage');
  return (
    <Formulaire titre="Compter mon argent" detail="Compare ce que tu as vraiment avec ce que Kombi calcule" fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={montant === ''} bouton={res ? (corrige ? 'Corriger le solde' : 'Terminé') : 'Comparer'} valider={() => void envoi.lancer(async () => {
      if (!res) { setRes(await enregistrerPointage(id, compte, Number(montant))); return; }
      if (corrige) { await regulariserPointage(id, res.id); annoncer('Solde corrigé'); }
      void rafraichir(); fermer();
    })}>
      <Liste label="Quel compte ?" value={compte} disabled={!!res} onChange={(v) => setCompte(v as CompteArgent)} options={COMPTES.map((c) => ({ value: c.code, label: c.nom }))} />
      <Montant label="Combien as-tu vraiment ?" value={montant} onChange={setMontant} editable={!res} autoFocus />
      {res && (res.ecart === 0 ? <Info>C'est juste.</Info> : <Info ambre>Kombi attendait {fcfa(soldes?.[compte] ?? Number(montant) - res.ecart)}. {res.ecart < 0 ? `Il manque ${fcfa(-res.ecart)} : cherche une dépense ou un retrait non saisi avant de corriger.` : `Il y a ${fcfa(res.ecart)} de trop : cherche une vente non saisie avant de corriger.`}</Info>)}
    </Formulaire>
  );
}

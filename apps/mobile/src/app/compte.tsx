import Constants from 'expo-constants';
import { KeyRound, LogOut, Pencil, Trash2 } from 'lucide-react-native';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { majCompte, monCompte, supprimerCompte, type MonCompte } from '../commun/api';
import { annoncer, Bascule, Bouton, Carte, Confirmer, Etat, Fiche, Formulaire, Ligne, Onglets, Page, Rond, T, Texte } from '../composants/kit';
import { useDonnees, useEnvoi } from '../lib/donnees';
import { file } from '../lib/file';
import { pluriel } from '../lib/format';
import { changerMotDePasse } from '../lib/http';
import { useSession } from '../lib/session';
import { choisirTheme, useChoixTheme } from '../lib/theme';
import { reglerVerrou, verrouActif, verrouPossible } from '../lib/verrou';

export default function Compte() {
  const { sortir, utilisateur } = useSession(); const c = useDonnees(utilisateur?.id, 'compte', () => monCompte()); const theme = useChoixTheme();
  const [forme, setForme] = useState<'moi' | 'mdp' | 'sortir' | 'supprimer' | null>(null); const fin = () => setForme(null); const [possible, setPossible] = useState(false); const [verrou, setVerrou] = useState(verrouActif);
  const attente = useSyncExternalStore(file.suivre, file.lire, file.lire).length;
  useEffect(() => { void verrouPossible().then(setPossible); }, []);
  return (
    <Page>
      <Carte titre="Moi"><Etat d={c} lignes={2}>{(x) => <><Fiche lignes={[['Nom', x.nom], ['Téléphone', x.telephone ?? 'Non indiqué'], ['Email', x.email]]} /><Bouton bloc ton="doux" Icone={Pencil} onClick={() => setForme('moi')}>Modifier</Bouton></>}</Etat></Carte>
      <Carte titre="Affichage"><Onglets label="Thème" value={theme} onChange={choisirTheme} options={[{ value: 'auto', label: 'Auto' }, { value: 'clair', label: 'Clair' }, { value: 'sombre', label: 'Sombre' }]} /></Carte>
      {possible && <Carte><Bascule label="Verrouiller Kombi" detail="Empreinte, visage ou code du téléphone à l'ouverture" value={verrou} onChange={(v) => void reglerVerrou(v).then((ok) => { if (ok) setVerrou(v); })} /></Carte>}
      <Carte nue>
        <Ligne avant={<Rond Icone={KeyRound} ton="gris" />} titre="Changer de mot de passe" onClick={() => setForme('mdp')} />
        <Ligne avant={<Rond Icone={LogOut} ton="gris" />} titre="Se déconnecter" onClick={() => setForme('sortir')} />
        <Ligne avant={<Rond Icone={Trash2} ton="rouge" />} titre="Supprimer mon compte" detail="Efface aussi les entreprises dont tu es seul responsable" onClick={() => setForme('supprimer')} />
      </Carte>
      <T s="petit" style={{ textAlign: 'center' }}>Kombi {Constants.expoConfig?.version}</T>
      {forme === 'moi' && c.data && <Identite c={c.data} fermer={() => { fin(); void c.relire(); }} />}
      {forme === 'mdp' && <MotDePasse fermer={fin} />}
      {forme === 'sortir' && <Confirmer titre="Se déconnecter ?" bouton="Se déconnecter" fermer={fin} faire={sortir}>{attente ? `${pluriel(attente, 'saisie')} ${attente > 1 ? 'ne sont pas encore parties' : "n'est pas encore partie"} : elles restent sur ce téléphone et partiront à ta prochaine connexion.` : 'Tu pourras te reconnecter à tout moment avec ton adresse et ton mot de passe.'}</Confirmer>}
      {forme === 'supprimer' && <Suppression fermer={fin} />}
    </Page>
  );
}
function Identite({ c, fermer }: { c: MonCompte; fermer: () => void }) {
  const { renommer } = useSession(); const [nom, setNom] = useState(c.nom); const [tel, setTel] = useState(c.telephone ?? ''); const envoi = useEnvoi();
  return <Formulaire titre="Mes informations" fermer={fermer} bouton="Enregistrer" bloque={nom.trim().length < 2} charge={envoi.charge} erreur={envoi.erreur} valider={() => void envoi.lancer(async () => { await majCompte({ nom: nom.trim(), telephone: tel.trim() || null }); renommer(nom.trim()); annoncer('Enregistré'); fermer(); })}>
    <Texte label="Nom" value={nom} onChange={setNom} autoCapitalize="words" /><Texte label="Téléphone" value={tel} onChange={setTel} keyboardType="phone-pad" /></Formulaire>;
}
function MotDePasse({ fermer }: { fermer: () => void }) {
  const [ancien, setAncien] = useState(''); const [neuf, setNeuf] = useState(''); const envoi = useEnvoi();
  return <Formulaire titre="Changer de mot de passe" detail="Les autres appareils seront déconnectés" fermer={fermer} bouton="Changer" bloque={!ancien || neuf.length < 8} charge={envoi.charge} erreur={envoi.erreur} valider={() => void envoi.lancer(async () => { await changerMotDePasse(ancien, neuf); annoncer('Mot de passe changé'); fermer(); })}>
    <Texte label="Actuel" value={ancien} onChange={setAncien} secureTextEntry autoCapitalize="none" autoComplete="current-password" /><Texte label="Nouveau" value={neuf} onChange={setNeuf} secureTextEntry autoCapitalize="none" autoComplete="new-password" aide="8 caractères au moins" /></Formulaire>;
}
function Suppression({ fermer }: { fermer: () => void }) {
  const { sortir } = useSession(); const [mdp, setMdp] = useState(''); const envoi = useEnvoi();
  return <Formulaire titre="Supprimer définitivement ?" danger bouton="Supprimer mon compte" fermer={fermer} bloque={!mdp} charge={envoi.charge} erreur={envoi.erreur} valider={() => void envoi.lancer(async () => { await supprimerCompte(mdp); await sortir(); })}>
    <T s="doux">Ventes, factures, stock et comptes seront effacés pour toujours. Personne ne pourra les récupérer. Pour garder une copie, exporte d'abord tes données sur le site Kombi.</T><Texte label="Ton mot de passe" value={mdp} onChange={setMdp} secureTextEntry autoCapitalize="none" autoComplete="current-password" /></Formulaire>;
}

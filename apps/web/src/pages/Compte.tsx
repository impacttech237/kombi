import { useState } from 'react';
import { LogOut, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { authClient } from '../lib/auth.js';
import { majCompte, monCompte, supprimerCompte, type MonCompte } from '../lib/api.js';
import { useDonnees, useEnvoi, viderCache } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { appliquerTheme, themeChoisi, type Theme } from '../lib/theme.js';
import { Bouton, Carte, Erreur, Etat, Formulaire, Onglets, Page, Texte } from '../components/kit.js';

export function Compte() {
  const { deconnecter } = useEspace();
  const c = useDonnees('moi', 'compte', () => monCompte());
  const [theme, setTheme] = useState<Theme>(themeChoisi); const [supprimer, setSupprimer] = useState(false);
  return (
    <Page titre="Mon compte" actions={<Bouton ton="doux" Icone={LogOut} onClick={deconnecter}>Se déconnecter</Bouton>}>
      <div className="k-grille k-g2">
        <Carte titre="Moi"><Etat d={c} lignes={2}>{(x) => <Identite c={x} />}</Etat></Carte>
        <div className="k-pile">
          <Carte titre="Affichage"><Onglets label="Thème" value={theme} onChange={(t) => { setTheme(t); appliquerTheme(t); }} options={[{ value: 'auto', label: 'Comme le téléphone' }, { value: 'clair', label: 'Clair' }, { value: 'sombre', label: 'Sombre' }]} /></Carte>
          <Carte titre="Mot de passe"><MotDePasse /></Carte>
          <Carte titre="Supprimer mon compte"><p className="k-doux" style={{ marginBottom: 12 }}>Efface ton compte et les entreprises dont tu es seul responsable. Pense à exporter tes données avant.</p><Bouton ton="texte" Icone={Trash2} onClick={() => setSupprimer(true)}>Supprimer mon compte</Bouton></Carte>
        </div>
      </div>
      {supprimer && <Suppression fermer={() => setSupprimer(false)} />}
    </Page>
  );
}
function Identite({ c }: { c: MonCompte }) {
  const [nom, setNom] = useState(c.nom); const [tel, setTel] = useState(c.telephone ?? ''); const envoi = useEnvoi();
  return <form className="k-form" onSubmit={(e) => { e.preventDefault(); void envoi.lancer(async () => { await majCompte({ nom: nom.trim(), telephone: tel.trim() || null }); toast.success('Enregistré'); }); }}>
    <Texte label="Nom" value={nom} onChange={setNom} required /><Texte label="Téléphone" type="tel" value={tel} onChange={setTel} /><Texte label="Email" value={c.email} onChange={() => {}} readOnly />
    {envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}<div><Bouton type="submit" charge={envoi.charge}>Enregistrer</Bouton></div></form>;
}
function MotDePasse() {
  const [ancien, setAncien] = useState(''); const [neuf, setNeuf] = useState(''); const envoi = useEnvoi();
  return <form className="k-form" onSubmit={(e) => { e.preventDefault(); void envoi.lancer(async () => {
    const r = await authClient.changePassword({ currentPassword: ancien, newPassword: neuf, revokeOtherSessions: true });
    if (r.error) throw new Error(r.error.code === 'INVALID_PASSWORD' ? 'Mot de passe actuel incorrect' : 'Changement impossible');
    setAncien(''); setNeuf(''); toast.success('Mot de passe changé, les autres appareils sont déconnectés');
  }); }}>
    <Texte label="Actuel" type="password" autoComplete="current-password" value={ancien} onChange={setAncien} required /><Texte label="Nouveau" type="password" autoComplete="new-password" minLength={8} value={neuf} onChange={setNeuf} required aide="8 caractères au moins" />
    {envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}<div><Bouton type="submit" ton="doux" charge={envoi.charge}>Changer</Bouton></div></form>;
}
function Suppression({ fermer }: { fermer: () => void }) {
  const [mdp, setMdp] = useState(''); const envoi = useEnvoi();
  return <Formulaire titre="Supprimer définitivement ?" danger bouton="Supprimer mon compte" fermer={fermer} bloque={!mdp} charge={envoi.charge} erreur={envoi.erreur} valider={() => void envoi.lancer(async () => { await supprimerCompte(mdp); await viderCache(); localStorage.clear(); location.replace('/'); })}>
    <p className="k-doux">Ventes, factures, stock et comptes seront effacés pour toujours. Personne ne pourra les récupérer.</p><Texte label="Ton mot de passe" type="password" autoComplete="current-password" value={mdp} onChange={setMdp} />
  </Formulaire>;
}

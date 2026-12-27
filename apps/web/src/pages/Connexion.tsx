import { useEffect, useState } from 'react';
import { CloudOff, ReceiptText, Wallet } from 'lucide-react';
import { authClient, signIn, signUp } from '../lib/auth.js';
import { configPublique } from '../lib/api.js';
import { Bouton, Erreur, Texte } from '../components/kit.js';
import { Duo } from '../components/Duo.js';
import { Marque, Mot } from '../components/Marque.js';

const ERREURS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Adresse email ou mot de passe incorrect',
  USER_ALREADY_EXISTS: 'Un compte existe déjà avec cette adresse. Connecte-toi.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Un compte existe déjà avec cette adresse. Connecte-toi.',
  PASSWORD_TOO_SHORT: 'Le mot de passe doit avoir au moins 8 caractères',
  INVALID_EMAIL: 'Adresse email invalide',
  INVALID_TOKEN: 'Ce lien a expiré. Demande-en un nouveau.',
};
type Mode = 'entrer' | 'creer' | 'oubli' | 'nouveau';
const TITRES: Record<Mode, [string, string]> = {
  entrer: ['Content de te revoir', 'Se connecter'], creer: ['Créer ton compte', 'Créer mon compte'],
  oubli: ['Mot de passe oublié', 'Recevoir le lien'], nouveau: ['Choisis un nouveau mot de passe', 'Enregistrer'],
};

export function Connexion({ creer }: { creer?: boolean }) {
  const jeton = new URLSearchParams(location.search).get('token');
  const [mode, setMode] = useState<Mode>(jeton ? 'nouveau' : creer ? 'creer' : 'entrer');
  useEffect(() => { document.title = mode === 'creer' ? 'Créer mon compte · Kombi' : 'Connexion · Kombi'; }, [mode]);
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [mdp, setMdp] = useState('');
  const [erreur, setErreur] = useState('');
  const [info, setInfo] = useState('');
  const [charge, setCharge] = useState(false);
  const [oubli, setOubli] = useState(false);
  useEffect(() => { configPublique().then((c) => setOubli(c.motDePasseOublie)).catch(() => {}); }, []);
  const passer = (m: Mode) => { setMode(m); setErreur(''); setInfo(''); };

  async function soumettre() {
    setErreur(''); setInfo(''); setCharge(true);
    try {
      const mail = email.trim().toLowerCase();
      const r = mode === 'creer' ? await signUp.email({ email: mail, password: mdp, name: nom.trim() })
        : mode === 'entrer' ? await signIn.email({ email: mail, password: mdp })
        : mode === 'oubli' ? await authClient.requestPasswordReset({ email: mail, redirectTo: `${location.origin}/` })
        : await authClient.resetPassword({ newPassword: mdp, token: jeton! });
      if (r.error) {
        setErreur(ERREURS[r.error.code ?? ''] ?? (r.error.status === 429 ? 'Trop de tentatives. Patiente quelques minutes.' : 'La demande a échoué. Vérifie les informations saisies.'));
      } else if (mode === 'oubli') setInfo('Si un compte existe avec cette adresse, un lien vient de partir. Il est valable une heure.');
      else if (mode === 'nouveau') { history.replaceState(null, '', '/'); setMdp(''); setMode('entrer'); setInfo('Mot de passe changé. Connecte-toi.'); }
    } catch { setErreur('Impossible de joindre Kombi. Vérifie ta connexion internet.'); }
    finally { setCharge(false); }
  }

  return (
    <div className="k-porte">
      <section className="k-porte-g">
        <Mot className="k-porte-mot" />
        <h1>Ta boutique, tes comptes, ta poche.</h1>
        <ul>
          <li><ReceiptText />Chaque vente met à jour le stock, l'argent et la comptabilité</li>
          <li><Wallet />Espèces, MTN MoMo, Orange Money et banque au même endroit</li>
          <li><CloudOff />Tu continues à vendre quand internet coupe</li>
        </ul>
        <Duo />
      </section>
      <form className="k-porte-d" onSubmit={(e) => { e.preventDefault(); void soumettre(); }}>
        <div className="k-porte-m"><Marque taille={48} /></div>
        <h2>{TITRES[mode][0]}</h2>
        {mode === 'creer' && <Texte label="Ton nom" value={nom} onChange={setNom} autoComplete="name" required minLength={2} />}
        {mode !== 'nouveau' && <Texte label="Adresse email" type="email" value={email} onChange={setEmail} autoComplete="email" inputMode="email" required />}
        {mode !== 'oubli' && <Texte label="Mot de passe" type="password" value={mdp} onChange={setMdp} required
          autoComplete={mode === 'entrer' ? 'current-password' : 'new-password'} minLength={mode === 'entrer' ? undefined : 8} aide={mode === 'entrer' ? undefined : '8 caractères au moins'} />}
        {info && <p className="k-info" role="status">{info}</p>}
        {erreur && <Erreur>{erreur}</Erreur>}
        <Bouton bloc type="submit" charge={charge}>{TITRES[mode][1]}</Bouton>
        {mode === 'entrer' && oubli && <Bouton ton="texte" bloc onClick={() => passer('oubli')}>Mot de passe oublié</Bouton>}
        <Bouton ton="texte" bloc onClick={() => passer(mode === 'entrer' ? 'creer' : 'entrer')}>
          {mode === 'entrer' ? "Je n'ai pas encore de compte" : "J'ai déjà un compte"}
        </Bouton>
      </form>
    </div>
  );
}

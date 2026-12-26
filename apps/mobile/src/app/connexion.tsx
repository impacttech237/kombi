import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { configPublique } from '../commun/api';
import { Bouton, Erreur, Info, T, Texte } from '../composants/kit';
import { appeler, BASE, type ErreurApi } from '../lib/http';
import { useSession } from '../lib/session';
import { useC } from '../lib/theme';

const ERREURS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Adresse email ou mot de passe incorrect',
  USER_ALREADY_EXISTS: 'Un compte existe déjà avec cette adresse. Connecte-toi.', USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Un compte existe déjà avec cette adresse. Connecte-toi.',
  PASSWORD_TOO_SHORT: 'Le mot de passe doit avoir au moins 8 caractères', INVALID_EMAIL: 'Adresse email invalide',
};
type Mode = 'entrer' | 'creer' | 'oubli';
const TITRES: Record<Mode, [string, string]> = { entrer: ['Content de te revoir', 'Se connecter'], creer: ['Créer ton compte', 'Créer mon compte'], oubli: ['Mot de passe oublié', 'Recevoir le lien'] };

export default function Connexion() {
  const C = useC(); const marges = useSafeAreaInsets(); const { entrer } = useSession();
  const [mode, setMode] = useState<Mode>('entrer');
  const [nom, setNom] = useState(''); const [email, setEmail] = useState(''); const [mdp, setMdp] = useState('');
  const [erreur, setErreur] = useState(''); const [info, setInfo] = useState(''); const [charge, setCharge] = useState(false); const [oubli, setOubli] = useState(false);
  useEffect(() => { configPublique().then((c) => setOubli(c.motDePasseOublie)).catch(() => {}); }, []);
  const passer = (m: Mode) => { setMode(m); setErreur(''); setInfo(''); };
  async function soumettre() {
    const mail = email.trim().toLowerCase();
    if (!mail.includes('@')) { setErreur('Écris ton adresse email'); return; }
    if (mode === 'creer' && nom.trim().length < 2) { setErreur('Écris ton nom'); return; }
    if (mode !== 'oubli' && !mdp) { setErreur('Écris ton mot de passe'); return; }
    setErreur(''); setInfo(''); setCharge(true);
    try {
      if (mode === 'oubli') {
        await appeler('/api/auth/request-password-reset', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: mail, redirectTo: `${BASE}/` }) });
        setInfo('Si un compte existe avec cette adresse, un lien vient de partir. Il est valable une heure.');
      } else await entrer(mode === 'creer' ? 'sign-up' : 'sign-in', { email: mail, password: mdp, ...(mode === 'creer' && { name: nom.trim() }) });
    } catch (e) {
      const x = e as ErreurApi & { code?: string };
      setErreur(ERREURS[x.code ?? ''] ?? (x.statut === 0 ? 'Impossible de joindre Kombi. Vérifie ta connexion internet.' : x.statut === 429 ? 'Trop de tentatives. Patiente quelques minutes.' : 'La demande a échoué. Vérifie les informations saisies.'));
    }
    setCharge(false);
  }
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.fond }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: marges.top + 24, paddingBottom: marges.bottom + 24, gap: 18, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
        <Image source={require('../../assets/images/icon.png')} style={{ width: 64, height: 64, borderRadius: 18 }} accessibilityLabel="Kombi" />
        <View style={{ gap: 6 }}><T s="titre">{TITRES[mode][0]}</T>{mode !== 'oubli' && <T s="doux">Ventes, stock, factures et argent de ta boutique, même sans internet.</T>}</View>
        {mode === 'creer' && <Texte label="Ton nom" value={nom} onChange={setNom} autoComplete="name" autoCapitalize="words" returnKeyType="next" />}
        <Texte label="Adresse email" value={email} onChange={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username" />
        {mode !== 'oubli' && <Texte label="Mot de passe" value={mdp} onChange={setMdp} secureTextEntry autoCapitalize="none" autoComplete={mode === 'creer' ? 'new-password' : 'current-password'} textContentType={mode === 'creer' ? 'newPassword' : 'password'}
          aide={mode === 'creer' ? '8 caractères au moins' : undefined} returnKeyType="go" onSubmitEditing={() => void soumettre()} />}
        {!!info && <Info>{info}</Info>}{!!erreur && <Erreur>{erreur}</Erreur>}
        <Bouton bloc charge={charge} onClick={() => void soumettre()}>{TITRES[mode][1]}</Bouton>
        <View>
          {mode === 'entrer' && oubli && <Bouton bloc ton="texte" onClick={() => passer('oubli')}>Mot de passe oublié</Bouton>}
          <Bouton bloc ton="texte" onClick={() => passer(mode === 'entrer' ? 'creer' : 'entrer')}>{mode === 'entrer' ? "Je n'ai pas encore de compte" : "J'ai déjà un compte"}</Bouton>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

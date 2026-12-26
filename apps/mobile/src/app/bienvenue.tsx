import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Attente, Bouton, Erreur } from '../composants/kit';
import { NouvelleEntreprise } from '../composants/NouvelleEntreprise';
import { messageErreur } from '../lib/http';
import { useSession } from '../lib/session';
import { useC } from '../lib/theme';

export default function Bienvenue() {
  const C = useC(); const marges = useSafeAreaInsets(); const { entreprises, recharger, sortir } = useSession();
  const [erreur, setErreur] = useState('');
  // Tant que la liste n'a pas été lue, on ne sait pas si la personne a déjà une entreprise : ne pas lui en faire créer une deuxième.
  const lire = () => { setErreur(''); recharger().catch((e) => setErreur(messageErreur(e))); };
  useEffect(() => { if (!entreprises) lire(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.fond }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: marges.top + 40, paddingBottom: marges.bottom + 24, gap: 18, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        {entreprises ? <NouvelleEntreprise /> : erreur ? <><Erreur>{erreur}</Erreur><Bouton bloc onClick={lire}>Réessayer</Bouton></> : <Attente />}
        <Bouton bloc ton="texte" onClick={() => void sortir()}>Changer de compte</Bouton>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

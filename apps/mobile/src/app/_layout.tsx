import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as Splash from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Annonces, Bouton, T } from '../composants/kit';
import { FournisseurSession, useSession } from '../lib/session';
import { P, useC, useSombre } from '../lib/theme';
import { Verrou } from '../lib/verrou';

void Splash.preventAutoHideAsync().catch(() => {});

function Racine() {
  const C = useC();
  const { pret, utilisateur, entreprise, entreprises } = useSession();
  const [polices, panne] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold });
  const ouvert = pret && (polices || !!panne);
  useEffect(() => { if (ouvert) void Splash.hideAsync().catch(() => {}); }, [ouvert]);
  if (!ouvert) return null;
  const barre = { headerStyle: { backgroundColor: C.fond }, headerTintColor: C.encre, headerTitleStyle: { fontFamily: P.t, fontSize: 19 }, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal' as const, contentStyle: { backgroundColor: C.fond } };
  return (
    <View style={{ flex: 1, backgroundColor: C.fond }}>
      <Stack screenOptions={barre}>
        <Stack.Protected guard={!utilisateur}><Stack.Screen name="connexion" options={{ headerShown: false, animation: 'fade' }} /></Stack.Protected>
        <Stack.Protected guard={!!utilisateur && !entreprise}><Stack.Screen name="bienvenue" options={{ headerShown: false, animation: 'fade' }} /></Stack.Protected>
        <Stack.Protected guard={!!utilisateur && !!entreprise && !!entreprises}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Accueil' }} />
          <Stack.Screen name="ventes" options={{ title: 'Ventes et journée' }} />
          <Stack.Screen name="factures" options={{ title: 'Factures et devis' }} />
          <Stack.Screen name="commandes" options={{ title: 'Commandes' }} />
          <Stack.Screen name="contacts" options={{ title: 'Clients et fournisseurs' }} />
          <Stack.Screen name="depenses" options={{ title: 'Dépenses' }} />
          <Stack.Screen name="credits" options={{ title: 'À recevoir, à payer' }} />
          <Stack.Screen name="a-decider" options={{ title: 'À décider' }} />
          <Stack.Screen name="assistant" options={{ title: 'Assistant' }} />
          <Stack.Screen name="rapports" options={{ title: 'Rapports' }} />
          <Stack.Screen name="equipe" options={{ title: 'Équipe' }} />
          <Stack.Screen name="compte" options={{ title: 'Mon compte' }} />
          <Stack.Screen name="attente" options={{ title: 'Saisies en attente' }} />
          <Stack.Screen name="nouvelle-entreprise" options={{ title: 'Nouvelle entreprise' }} />
        </Stack.Protected>
      </Stack>
      <Annonces />
      {utilisateur && <Verrou />}
    </View>
  );
}
export default function Disposition() {
  const nuit = useSombre();
  return <SafeAreaProvider><FournisseurSession><StatusBar style={nuit ? 'light' : 'dark'} /><Racine /></FournisseurSession></SafeAreaProvider>;
}
/** Un écran qui plante affiche un message et un bouton, jamais une page blanche. */
export function ErrorBoundary({ retry }: { error: Error; retry: () => Promise<void> }) {
  const C = useC();
  return (
    <View style={{ flex: 1, backgroundColor: C.fond, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 30 }}>
      <T s="titre" style={{ textAlign: 'center' }}>Un problème est survenu</T><T s="doux" style={{ textAlign: 'center' }}>Rien n'est perdu : tes saisies sont gardées sur ce téléphone.</T><Bouton onClick={() => void retry()}>Réessayer</Bouton>
    </View>
  );
}

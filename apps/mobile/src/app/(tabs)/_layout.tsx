import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLarge } from '../../composants/kit';
import { ONGLETS, permis } from '../../lib/nav';
import { useEspace } from '../../lib/session';
import { P, useC } from '../../lib/theme';

export default function Onglets() {
  const C = useC(); const { entreprise } = useEspace(); const large = useLarge(); const { bottom } = useSafeAreaInsets();
  const visible = permis(entreprise);
  return (
    <Tabs screenOptions={{ headerStyle: { backgroundColor: C.fond }, headerTintColor: C.encre, headerTitleStyle: { fontFamily: P.t, fontSize: 21 }, headerTitleAlign: 'left', headerShadowVisible: false, sceneStyle: { backgroundColor: C.fond },
      tabBarPosition: large ? 'left' : 'bottom', tabBarStyle: { backgroundColor: C.surface, borderColor: C.ligneDouce, borderTopColor: C.ligneDouce, ...(large ? { minWidth: 190 } : { height: 62 + bottom, paddingTop: 5 }) }, tabBarActiveTintColor: C.action, tabBarInactiveTintColor: C.gris, tabBarActiveBackgroundColor: large ? C.creux : 'transparent',
      tabBarLabelStyle: { fontFamily: P.s, fontSize: large ? 15 : 12, lineHeight: large ? 20 : 16 }, tabBarHideOnKeyboard: true }}>
      {ONGLETS.map((o) => <Tabs.Screen key={o.fichier} name={o.fichier} options={{ title: o.nom, href: visible(o) ? undefined : null, tabBarIcon: ({ color, size }) => <o.Icone size={size} color={color as string} /> }} />)}
    </Tabs>
  );
}

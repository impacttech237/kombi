/** Verrouillage facultatif par empreinte, visage ou code du téléphone : au lancement et après deux minutes hors de l'appli. */
import * as Local from 'expo-local-authentication';
import { LockKeyhole } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { Bouton, T } from '../composants/kit';
import { ecrire, lire } from './disque';
import { useC } from './theme';

export const verrouActif = () => Platform.OS !== 'web' && (lire<boolean>('reglages', 'verrou') ?? false);
export const demander = async () => (await Local.authenticateAsync({ promptMessage: 'Ouvrir Kombi', cancelLabel: 'Annuler' }).catch(() => ({ success: false }))).success;
export const verrouPossible = async () => Platform.OS !== 'web' && (await Local.getEnrolledLevelAsync().catch(() => 0)) > 0;
export async function reglerVerrou(oui: boolean) { if (!(await demander())) return false; ecrire('reglages', 'verrou', oui); return true; }

export function Verrou() {
  const C = useC();
  const [ferme, setFerme] = useState(verrouActif);
  const parti = useRef(0);
  const ouvrir = useCallback(() => { void demander().then((ok) => { if (ok) setFerme(false); }); }, []);
  useEffect(() => { if (ferme) ouvrir(); }, [ferme, ouvrir]);
  useEffect(() => {
    const s = AppState.addEventListener('change', (e) => {
      if (e === 'background') parti.current = Date.now();
      if (e === 'active' && parti.current && Date.now() - parti.current > 120_000 && verrouActif()) setFerme(true);
      if (e === 'active') parti.current = 0;
    });
    return () => s.remove();
  }, []);
  if (!ferme) return null;
  return (
    <View style={{ position: 'absolute', inset: 0, backgroundColor: C.fond, alignItems: 'center', justifyContent: 'center', gap: 18, padding: 30 }}>
      <LockKeyhole size={44} color={C.action} /><T s="titre">Kombi est verrouillé</T><Bouton onClick={ouvrir}>Déverrouiller</Bouton>
    </View>
  );
}

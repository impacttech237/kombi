import { CameraView, useCameraPermissions } from 'expo-camera';
import { Flashlight, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Annonces, Bouton, T, vibrerOk } from './kit';

/** Lecture de code-barres. `continu` : la caméra reste ouverte pour scanner les articles d'affilée. */
export function Scanner({ lu, fermer, continu, bas }: { lu: (code: string) => void; fermer: () => void; continu?: boolean; bas?: string }) {
  const marges = useSafeAreaInsets();
  const [droit, demander] = useCameraPermissions();
  const [torche, setTorche] = useState(false);
  const dernier = useRef({ code: '', le: 0 });
  const rond = { width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(0,0,0,.55)', alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={fermer}>
      <View style={{ flex: 1, backgroundColor: '#07120d' }}>
        {droit?.granted ? <>
          <CameraView style={StyleSheet.absoluteFill} enableTorch={torche} barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'itf14', 'qr'] }}
            onBarcodeScanned={({ data }) => {
              const t = Date.now();
              // Le même code reste devant l'objectif : on ne le compte deux fois qu'après une pause.
              if (data === dernier.current.code && t - dernier.current.le < 1800) { dernier.current.le = t; return; }
              dernier.current = { code: data, le: t }; vibrerOk(); lu(data);
            }} />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}><View style={{ width: '78%', maxWidth: 420, height: 170, borderRadius: 24, borderWidth: 3, borderColor: '#fff' }} /></View>
        </> : droit && <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, padding: 32 }}>
          <T s="h2" style={{ color: '#fff', textAlign: 'center' }}>Kombi a besoin de la caméra pour lire les codes-barres</T>
          <Bouton onClick={() => { if (droit.canAskAgain) void demander(); else void Linking.openSettings(); }}>{droit.canAskAgain ? 'Autoriser la caméra' : 'Ouvrir les réglages'}</Bouton>
        </View>}
        <View style={{ position: 'absolute', top: marges.top + 12, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={fermer} style={rond}><X size={24} color="#fff" /></Pressable>
          {droit?.granted && <Pressable accessibilityRole="button" accessibilityLabel="Lampe" accessibilityState={{ selected: torche }} onPress={() => setTorche(!torche)} style={[rond, torche && { backgroundColor: '#fff' }]}><Flashlight size={22} color={torche ? '#000' : '#fff'} /></Pressable>}
        </View>
        {droit?.granted && <View style={{ position: 'absolute', bottom: marges.bottom + 24, left: 20, right: 20, gap: 14, alignItems: 'center' }}>
          <T s="fort" style={{ color: '#fff', textAlign: 'center' }}>{bas ?? 'Place le code-barres dans le cadre'}</T>
          {continu && <Bouton onClick={fermer}>Terminer</Bouton>}
        </View>}
        <Annonces />
      </View>
    </Modal>
  );
}

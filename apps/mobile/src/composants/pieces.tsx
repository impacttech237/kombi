/** Reçus et documents : prise de photo, envoi, affichage. Les fichiers passent par le téléphone avec le jeton de session, jamais par un lien public. */
import { File, Paths, UploadType } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Picker from 'expo-image-picker';
import * as Partage from 'expo-sharing';
import { Camera, FileText, Images } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Linking, Platform, useWindowDimensions, View } from 'react-native';
import { BASE, entetes, ErreurApi, messageErreur } from '../lib/http';
import { useEspace } from '../lib/session';
import { annoncer, Bouton, Feuille } from './kit';

/** Adresse locale d'une photo prête à partir : 1600 px et JPEG suffisent à lire un reçu, pour dix fois moins de données. */
async function alleger(uri: string, largeur: number, hauteur: number) {
  const m = ImageManipulator.manipulate(uri);
  if (Math.max(largeur, hauteur) > 1600) m.resize(largeur > hauteur ? { width: 1600 } : { height: 1600 });
  return (await (await m.renderAsync()).saveAsync({ compress: 0.75, format: SaveFormat.JPEG })).uri;
}

export function BoutonPhoto({ choisie, texte, charge }: { choisie: (uri: string) => void; texte: string; charge?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const prendre = async (camera: boolean) => {
    try {
      if (camera) {
        const d = await Picker.requestCameraPermissionsAsync();
        if (!d.granted) { annoncer('Autorise la caméra dans les réglages du téléphone', 'alerte'); if (!d.canAskAgain) void Linking.openSettings(); return; }
      }
      const r = await (camera ? Picker.launchCameraAsync : Picker.launchImageLibraryAsync)({ mediaTypes: ['images'], quality: 1 });
      const a = r.assets?.[0];
      if (r.canceled || !a) return;
      const uri = await alleger(a.uri, a.width, a.height);
      setOuvert(false); choisie(uri);
    } catch (e) { annoncer(messageErreur(e), 'alerte'); }
  };
  return <>
    <Bouton bloc ton="doux" Icone={Camera} charge={charge} onClick={() => setOuvert(true)}>{texte}</Bouton>
    {ouvert && <Feuille titre={texte} fermer={() => setOuvert(false)}><Bouton bloc Icone={Camera} onClick={() => void prendre(true)}>Prendre une photo</Bouton><Bouton bloc ton="doux" Icone={Images} onClick={() => void prendre(false)}>Choisir dans mes photos</Bouton></Feuille>}
  </>;
}

export async function envoyerPhoto(entrepriseId: string, chemin: string, uri: string, plus: Record<string, string> = {}) {
  const headers = { ...entetes(entrepriseId), 'content-type': 'image/jpeg', ...plus };
  let r: { status: number; body: string };
  try {
    if (Platform.OS === 'web') { const x = await fetch(BASE + chemin, { method: 'POST', headers, body: await (await fetch(uri)).blob() }); r = { status: x.status, body: await x.text() }; }
    else r = await new File(uri).upload(BASE + chemin, { httpMethod: 'POST', uploadType: UploadType.BINARY_CONTENT, headers });
  } catch { throw new ErreurApi('La photo n’est pas partie : pas de connexion internet', 0); }
  if (r.status >= 300) { let m = ''; try { m = (JSON.parse(r.body) as { erreur?: string }).erreur ?? ''; } catch { /* réponse illisible */ } throw new ErreurApi(m || "La photo n'a pas pu être envoyée", r.status); }
}

/** Télécharge un document de l'entreprise puis ouvre le menu du téléphone pour le lire, l'imprimer ou l'envoyer. */
export async function ouvrirDocument(entrepriseId: string, chemin: string, nom: string, type: string) {
  if (Platform.OS === 'web') { window.open(URL.createObjectURL(await (await fetch(BASE + chemin, { headers: entetes(entrepriseId) })).blob())); return; }
  const f = await File.downloadFileAsync(BASE + chemin, new File(Paths.cache, nom.replace(/[^\w.-]/g, '_')), { headers: entetes(entrepriseId), idempotent: true })
    .catch(() => { throw new ErreurApi('Document indisponible. Vérifie ta connexion internet.', 0); });
  await Partage.shareAsync(f.uri, { mimeType: type, dialogTitle: nom, ...(type === 'application/pdf' && { UTI: 'com.adobe.pdf' }) });
}

/** Bouton d'une pièce jointe : une photo s'affiche dans l'appli, un PDF s'ouvre avec le lecteur du téléphone. */
export function BoutonPiece({ chemin, nom, pdf, texte }: { chemin: string; nom: string; pdf: boolean; texte: string }) {
  const { id } = useEspace(); const { height } = useWindowDimensions();
  const [voir, setVoir] = useState(false);
  return <>
    <Bouton bloc ton="doux" Icone={FileText} onClick={() => { if (pdf) ouvrirDocument(id, chemin, nom, 'application/pdf').catch((e) => annoncer(messageErreur(e), 'alerte')); else setVoir(true); }}>{texte}</Bouton>
    {voir && <Feuille titre={nom} fermer={() => setVoir(false)}><View style={{ height: height * 0.62 }}>
      <Image accessibilityLabel={nom} source={{ uri: BASE + chemin, headers: entetes(id) }} resizeMode="contain" style={{ flex: 1 }} onError={() => { setVoir(false); annoncer('Photo indisponible', 'alerte'); }} />
    </View></Feuille>}
  </>;
}

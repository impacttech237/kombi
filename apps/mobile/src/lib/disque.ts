/** Petits fichiers JSON gardés sur l'appareil : dernières données lues, panier, saisies en attente. Un fichier par clé, pour qu'une coupure n'en abîme jamais qu'un. */
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const web = Platform.OS === 'web'; // seulement pour les essais dans un navigateur
const nomFichier = (cle: string) => `${cle.replace(/[^\w.-]/g, '_')}.json`;
const dossier = (nom: string) => {
  const d = new Directory(Paths.document, nom);
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
};

export function lire<T>(rayon: string, cle: string): T | undefined {
  try {
    if (web) { const v = localStorage.getItem(`${rayon}/${nomFichier(cle)}`); return v ? JSON.parse(v) as T : undefined; }
    const f = new File(dossier(rayon), nomFichier(cle));
    return f.exists ? JSON.parse(f.textSync()) as T : undefined;
  } catch { return undefined; }
}
export function ecrire(rayon: string, cle: string, valeur: unknown): void {
  const texte = JSON.stringify(valeur);
  if (web) { localStorage.setItem(`${rayon}/${nomFichier(cle)}`, texte); return; }
  const f = new File(dossier(rayon), nomFichier(cle));
  if (!f.exists) f.create({ intermediates: true, overwrite: true });
  f.writeSync(texte);
}
export function effacer(rayon: string, cle: string): void {
  if (web) { localStorage.removeItem(`${rayon}/${nomFichier(cle)}`); return; }
  const f = new File(dossier(rayon), nomFichier(cle));
  if (f.exists) f.delete();
}
export function tous<T>(rayon: string): T[] {
  if (web) return Object.keys(localStorage).filter((k) => k.startsWith(`${rayon}/`)).flatMap((k) => { try { return [JSON.parse(localStorage.getItem(k)!) as T]; } catch { return []; } });
  return dossier(rayon).list().flatMap((f) => { try { return f instanceof File ? [JSON.parse(f.textSync()) as T] : []; } catch { return []; } });
}
export function vider(rayon: string): void {
  if (web) { for (const k of Object.keys(localStorage)) if (k.startsWith(`${rayon}/`)) localStorage.removeItem(k); return; }
  const d = new Directory(Paths.document, rayon);
  if (d.exists) d.delete();
}

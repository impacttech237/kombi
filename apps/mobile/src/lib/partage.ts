import { Linking } from 'react-native';
import { lienPartage } from '../commun/api';
import { annoncer } from '../composants/kit';
import { lienWhatsApp } from './format';
import { messageErreur } from './http';

export const ouvrir = (url: string) => Linking.openURL(url).catch(() => annoncer("Impossible d'ouvrir cette application", 'alerte'));
export const whatsApp = (telephone: string | null | undefined, texte: string) => ouvrir(lienWhatsApp(telephone, texte));
/** WhatsApp avec le lien du PDF, lisible par le client sans compte. */
export async function partagerWhatsApp(entrepriseId: string, type: 'facture' | 'vente', id: string, telephone: string | null | undefined, texte: string) {
  try { await whatsApp(telephone, `${texte}\n${await lienPartage(entrepriseId, type, id)}`); } catch (e) { annoncer(messageErreur(e), 'alerte'); }
}
export async function ouvrirPdf(entrepriseId: string, type: 'facture' | 'vente', id: string) {
  try { await ouvrir(await lienPartage(entrepriseId, type, id)); } catch (e) { annoncer(messageErreur(e), 'alerte'); }
}

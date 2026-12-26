import { toast } from 'sonner';
import { fichier, lienPartage, messageErreur } from './api.js';
import { lienWhatsApp } from './format.js';

/**
 * Ouvre WhatsApp avec le message et le lien du PDF. L'onglet est ouvert tout de suite, sinon le
 * navigateur le bloque (l'ouverture doit suivre immédiatement le toucher).
 */
export async function partagerWhatsApp(entrepriseId: string, type: 'facture' | 'vente', id: string, telephone: string | null | undefined, texte: string) {
  const onglet = window.open('', '_blank');
  try {
    const url = await lienPartage(entrepriseId, type, id);
    const vers = lienWhatsApp(telephone, `${texte}\n${url}`);
    if (onglet) onglet.location.href = vers; else location.href = vers;
  } catch (e) { onglet?.close(); toast.error(messageErreur(e)); }
}
export async function ouvrirPdf(entrepriseId: string, chemin: string) {
  const onglet = window.open('', '_blank');
  try {
    const url = URL.createObjectURL(await fichier(entrepriseId, chemin));
    if (onglet) onglet.location.href = url; else location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) { onglet?.close(); toast.error(messageErreur(e)); }
}

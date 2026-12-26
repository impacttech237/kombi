import { genererFacturePDF, genererRecuPDF, type DonneesFacture, type DonneesRecu, type Emetteur } from '../pdf/facture-pdf.js';
import type { TypePartage } from '../lib/jeton-partage.js';
import { stubEntreprise, type Bindings } from '../types.js';

export async function emetteurDe(env: Bindings, entrepriseId: string): Promise<(Emetteur & { assujettiTva: boolean }) | null> {
  const e = await env.DB.prepare(
    'SELECT raison_sociale, niu, assujetti_tva, note_facture, en_tete_facture, couleur_facture FROM entreprise WHERE id = ?',
  ).bind(entrepriseId).first<{
    raison_sociale: string; niu: string | null; assujetti_tva: number; note_facture: string | null; en_tete_facture: string | null; couleur_facture: string | null;
  }>();
  return e && {
    raisonSociale: e.raison_sociale, niu: e.niu, noteFacture: e.note_facture, enTeteFacture: e.en_tete_facture,
    couleurFacture: e.couleur_facture, assujettiTva: e.assujetti_tva === 1,
  };
}

/** PDF d'une facture/devis/avoir ou reçu d'une vente. `null` si le document n'existe pas. */
export async function documentPDF(env: Bindings, entrepriseId: string, type: TypePartage, id: string): Promise<Response | null> {
  const stub = stubEntreprise(env, entrepriseId);
  const donnees = (type === 'facture' ? await stub.getFacture(id) : await stub.getVente(id)) as unknown;
  const emetteur = await emetteurDe(env, entrepriseId);
  if (!donnees || !emetteur) return null;
  const pdf = type === 'facture'
    ? await genererFacturePDF(donnees as DonneesFacture, emetteur) : await genererRecuPDF(donnees as DonneesRecu, emetteur);
  const nom = type === 'facture' ? (donnees as DonneesFacture).numero ?? 'brouillon' : `recu-${id.slice(0, 8)}`;
  return new Response(pdf, { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="${nom}.pdf"` } });
}

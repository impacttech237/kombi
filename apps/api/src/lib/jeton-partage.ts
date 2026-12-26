/**
 * Liens publics signés (« envoyer la facture sur WhatsApp ») : le destinataire n'a pas de compte
 * Kombi. Le jeton contient l'entreprise, le type, le document et l'expiration, signés en HMAC —
 * impossible à deviner ou à modifier pour lire un autre document, et rien à stocker.
 */
export type TypePartage = 'facture' | 'vente';
export interface Partage { entrepriseId: string; type: TypePartage; id: string }

const JOURS_VALIDITE = 90;
const enc = new TextEncoder();
const b64 = (o: Uint8Array) => btoa(String.fromCharCode(...o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

const cle = (secret: string) =>
  crypto.subtle.importKey('raw', enc.encode(`partage:${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

export async function signerPartage(secret: string, p: Partage): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + JOURS_VALIDITE * 86_400;
  const corps = b64(enc.encode(JSON.stringify([p.entrepriseId, p.type, p.id, exp])));
  const sig = await crypto.subtle.sign('HMAC', await cle(secret), enc.encode(corps));
  return `${corps}.${b64(new Uint8Array(sig))}`;
}

export async function lirePartage(secret: string, jeton: string): Promise<Partage | null> {
  try {
    const [corps, sig] = jeton.split('.');
    if (!corps || !sig) return null;
    if (!(await crypto.subtle.verify('HMAC', await cle(secret), deB64(sig), enc.encode(corps)))) return null;
    const [entrepriseId, type, id, exp] = JSON.parse(new TextDecoder().decode(deB64(corps))) as [string, TypePartage, string, number];
    return exp * 1000 > Date.now() ? { entrepriseId, type, id } : null;
  } catch {
    return null;
  }
}

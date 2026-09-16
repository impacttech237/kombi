// Authentification minimale du dashboard admin : cookie signé (HMAC), pas de table
// de sessions. Le secret est le mot de passe admin lui-même (ADMIN_PASSWORD).

const DUREE_SESSION_SECONDES = 60 * 60 * 12; // 12h

async function hmac(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const cle = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", cle, enc.encode(message));
  return btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function comparaisonConstante(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function creerCookieSession(motDePasseAdmin: string): Promise<string> {
  const expiration = Math.floor(Date.now() / 1000) + DUREE_SESSION_SECONDES;
  const signature = await hmac(motDePasseAdmin, String(expiration));
  const valeur = `${expiration}.${signature}`;
  return `kombi_admin=${valeur}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${DUREE_SESSION_SECONDES}`;
}

export function cookieDeconnexion(): string {
  return "kombi_admin=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0";
}

export async function sessionValide(cookieHeader: string | undefined, motDePasseAdmin: string): Promise<boolean> {
  if (!cookieHeader) return false;
  const match = cookieHeader.match(/kombi_admin=([^;]+)/);
  const valeurCookie = match?.[1];
  if (!valeurCookie) return false;
  const [expirationStr, signature] = valeurCookie.split(".");
  if (!expirationStr || !signature) return false;
  const expiration = parseInt(expirationStr, 10);
  if (Number.isNaN(expiration) || expiration < Math.floor(Date.now() / 1000)) return false;
  const attendu = await hmac(motDePasseAdmin, expirationStr);
  return comparaisonConstante(signature, attendu);
}

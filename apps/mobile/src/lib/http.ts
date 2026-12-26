/** Couche réseau de l'application : jeton de session dans l'en-tête, jamais de cookies. Mêmes noms que celle du site. */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const BASE = process.env.EXPO_PUBLIC_API ?? 'https://kombi-api.impacttech237.workers.dev';
const DELAI = 25_000;

export class ErreurApi extends Error {
  constructor(message: string, readonly statut: number) { super(message); }
  get reessayable() { return this.statut === 0 || this.statut === 401 || this.statut === 408 || this.statut === 429 || this.statut >= 500; }
}
export const messageErreur = (e: unknown) => (e instanceof Error && e.message) || 'Une erreur est survenue';

const CLE = 'kombi.jeton';
let jeton: string | null = null;
export const aUnJeton = () => !!jeton;
export async function chargerJeton() {
  jeton = Platform.OS === 'web' ? localStorage.getItem(CLE) : await SecureStore.getItemAsync(CLE).catch(() => null);
  return jeton;
}
export async function poserJeton(j: string | null) {
  jeton = j;
  if (Platform.OS === 'web') { if (j) localStorage.setItem(CLE, j); else localStorage.removeItem(CLE); return; }
  if (j) await SecureStore.setItemAsync(CLE, j); else await SecureStore.deleteItemAsync(CLE);
}

let surRefus: () => void = () => {};
export const quandDeconnecte = (f: () => void) => { surRefus = f; };

// État du réseau déduit des appels eux-mêmes : plus fiable qu'une icône Wi-Fi quand le crédit est épuisé.
let enLigne = true;
const abonnes = new Set<() => void>();
export const reseau = {
  lire: () => enLigne,
  suivre: (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; },
};
function noter(ok: boolean) { if (ok !== enLigne) { enLigne = ok; for (const f of abonnes) f(); } }

export async function appeler(chemin: string, init: RequestInit): Promise<Response> {
  const arret = new AbortController();
  const minuteur = setTimeout(() => arret.abort(), DELAI);
  let res: Response;
  try {
    res = await fetch(BASE + chemin, { ...init, credentials: 'omit', signal: arret.signal, headers: { ...(init.headers as Record<string, string>), ...(jeton && { authorization: `Bearer ${jeton}` }) } });
  } catch { noter(false); throw new ErreurApi('Pas de connexion internet', 0); }
  finally { clearTimeout(minuteur); }
  noter(true);
  if (res.ok) return res;
  if (res.status === 401 && jeton && !chemin.startsWith('/api/auth/')) surRefus();
  const err = (await res.json().catch(() => ({}))) as { erreur?: string; message?: string; code?: string };
  throw Object.assign(new ErreurApi(err.erreur ?? err.message ?? `Le serveur a répondu ${res.status}`, res.status), { code: err.code });
}
export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; entrepriseId?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opts.entrepriseId) headers['x-entreprise-id'] = opts.entrepriseId;
  const res = await appeler(path, { method: opts.method ?? 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  return (await res.json()) as T;
}
export async function fichier(entrepriseId: string, path: string): Promise<Blob> {
  return (await appeler(path, { headers: { 'x-entreprise-id': entrepriseId } })).blob();
}
export function telecharger(_contenu: Blob, _nom: string): never { throw new ErreurApi('Disponible sur le site Kombi', 400); }

/** En-têtes d'un envoi ou d'une lecture de fichier faits par le téléphone lui-même, hors de `appeler`. */
export const entetes = (entrepriseId: string): Record<string, string> => ({ 'x-entreprise-id': entrepriseId, ...(jeton && { authorization: `Bearer ${jeton}` }) });

/** Les autres appareils sont déconnectés ; celui-ci reçoit un nouveau jeton. */
export async function changerMotDePasse(ancien: string, nouveau: string) {
  const res = await appeler('/api/auth/change-password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ currentPassword: ancien, newPassword: nouveau, revokeOtherSessions: true }) })
    .catch((e: unknown) => { throw (e as { code?: string }).code === 'INVALID_PASSWORD' ? new Error('Mot de passe actuel incorrect') : e; });
  const j = res.headers.get('set-auth-token') ?? ((await res.json()) as { token?: string | null }).token;
  if (j) await poserJeton(j);
}

/** Connexion et création de compte (better-auth) : le jeton arrive dans l'en-tête `set-auth-token`. */
export async function authentifier(route: 'sign-in' | 'sign-up', corps: Record<string, string>) {
  const res = await appeler(`/api/auth/${route}/email`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) });
  const d = (await res.json()) as { token?: string; user: { id: string; name: string; email: string } };
  const j = res.headers.get('set-auth-token') ?? d.token;
  if (!j) throw new ErreurApi('Connexion refusée par le serveur', 500);
  await poserJeton(j);
  return d.user;
}

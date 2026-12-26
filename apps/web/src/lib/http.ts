/** Couche réseau du site. L'appli native a la sienne (jeton, fichiers) avec les mêmes noms. */
export const BASE = import.meta.env.VITE_API_URL ?? '';

/** Erreur d'appel : `statut` 0 = pas de réseau. `reessayable` distingue la panne passagère du refus. */
export class ErreurApi extends Error {
  constructor(message: string, readonly statut: number) { super(message); }
  get reessayable() { return this.statut === 0 || this.statut === 401 || this.statut === 408 || this.statut === 429 || this.statut >= 500; }
}
export const messageErreur = (e: unknown) => (e instanceof Error && e.message) || 'Une erreur est survenue';

export async function appeler(chemin: string, init: RequestInit): Promise<Response> {
  let res: Response;
  try { res = await fetch(BASE + chemin, { credentials: 'include', ...init }); }
  catch { throw new ErreurApi('Pas de connexion internet', 0); }
  if (res.ok) return res;
  if (res.status === 401) window.dispatchEvent(new Event('kombi:deconnecte'));
  const err = (await res.json().catch(() => ({}))) as { erreur?: string; message?: string };
  throw new ErreurApi(err.erreur ?? err.message ?? `Le serveur a répondu ${res.status}`, res.status);
}

/** Appel API authentifié (cookies inclus) + en-tête d'entreprise active. */
export async function api<T = unknown>(
  path: string,
  opts: { method?: string; body?: unknown; entrepriseId?: string } = {},
): Promise<T> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opts.entrepriseId) headers['x-entreprise-id'] = opts.entrepriseId;
  const res = await appeler(path, {
    method: opts.method ?? 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  return (await res.json()) as T;
}

/** Fichier protégé (PDF, CSV, pièce) → blob. */
export async function fichier(entrepriseId: string, path: string): Promise<Blob> {
  return (await appeler(path, { headers: { 'x-entreprise-id': entrepriseId } })).blob();
}
export function telecharger(blob: Blob, nom: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: nom });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

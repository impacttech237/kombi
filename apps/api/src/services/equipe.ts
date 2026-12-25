import type { Bindings } from '../types.js';

/** Noms des membres (control plane D1), pour afficher « vendu par … » à partir des identifiants du DO. */
export async function nomsMembres(env: Bindings, entrepriseId: string): Promise<Map<string, string>> {
  const { results } = await env.DB.prepare(
    'SELECT u.id, u.nom FROM membre_entreprise m JOIN utilisateur u ON u.id = m.utilisateur_id WHERE m.entreprise_id = ?',
  ).bind(entrepriseId).all<{ id: string; nom: string }>();
  return new Map(results.map((r) => [r.id, r.nom]));
}

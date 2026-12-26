import { stubEntreprise, type Bindings } from '../types.js';

/** Efface une entreprise partout : fichiers R2 (pièces, sauvegardes), sa base dédiée, l'assistant, le registre. */
export async function effacerEntreprise(env: Bindings, entrepriseId: string): Promise<void> {
  for (const prefix of [`pieces/${entrepriseId}/`, `sauvegardes/${entrepriseId}/`]) {
    let cursor: string | undefined;
    do {
      const l = await env.DOCS.list({ prefix, cursor });
      if (l.objects.length) await env.DOCS.delete(l.objects.map((o) => o.key));
      cursor = l.truncated ? l.cursor : undefined;
    } while (cursor);
  }
  await env.KOMBI_AGENT.get(env.KOMBI_AGENT.idFromName(entrepriseId)).toutEffacer();
  await stubEntreprise(env, entrepriseId).toutEffacer();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM abonnement WHERE entreprise_id = ?').bind(entrepriseId),
    env.DB.prepare('DELETE FROM membre_entreprise WHERE entreprise_id = ?').bind(entrepriseId),
    env.DB.prepare('DELETE FROM entreprise WHERE id = ?').bind(entrepriseId),
  ]);
}

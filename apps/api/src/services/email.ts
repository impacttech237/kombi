import type { Bindings } from '../types.js';

type EnvEmail = Pick<Bindings, 'RESEND_API_KEY' | 'EMAIL_EXPEDITEUR'>;

/** L'envoi d'emails est optionnel : sans clé Resend, « mot de passe oublié » n'est pas proposé. */
export const emailActif = (env: EnvEmail) => !!(env.RESEND_API_KEY && env.EMAIL_EXPEDITEUR);

export async function envoyerEmail(env: EnvEmail, a: string, sujet: string, texte: string): Promise<void> {
  if (!emailActif(env)) throw new Error('Envoi d’emails non configuré');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_EXPEDITEUR, to: [a], subject: sujet, text: texte }),
  });
  if (!r.ok) console.error(JSON.stringify({ tache: 'email', statut: r.status }));
}

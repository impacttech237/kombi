import { env, SELF } from 'cloudflare:test';

export const doE = (id: string) => env.ENTREPRISE.get(env.ENTREPRISE.idFromName(id));
/** DO initialisé, avec un identifiant neuf à chaque appel. */
export async function entreprise(secteur = 'commerce', annee = 2026) {
  const id = crypto.randomUUID();
  const e = doE(id);
  await e.initialiser(id, secteur, annee);
  return e;
}
export async function inscrire(email: string): Promise<string> {
  const r = await SELF.fetch('http://localhost/api/auth/sign-up/email', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': crypto.randomUUID() },
    body: JSON.stringify({ email, password: 'motdepasse-test-123', name: email.split('@')[0] }),
  });
  if (!r.ok) throw new Error(`inscription ${r.status} ${await r.text()}`);
  return r.headers.get('set-cookie')!.split(/,(?=[^;]+?=)/).map((c) => c.split(';')[0]).join('; ');
}
export async function api(cookie: string, chemin: string, o: { m?: string; corps?: unknown; ent?: string } = {}) {
  const r = await SELF.fetch(`http://localhost${chemin}`, {
    method: o.m ?? (o.corps ? 'POST' : 'GET'),
    headers: { cookie, 'content-type': 'application/json', ...(o.ent ? { 'x-entreprise-id': o.ent } : {}) },
    body: o.corps ? JSON.stringify(o.corps) : undefined,
  });
  const texte = await r.text();
  let j: any = null; // eslint-disable-line @typescript-eslint/no-explicit-any
  try { j = JSON.parse(texte); } catch { /* PDF, CSV */ }
  return { s: r.status, j, texte, h: r.headers };
}
/** Patron + entreprise + un membre du rôle voulu. */
export async function equipe(role: string) {
  const patron = await inscrire(`patron-${crypto.randomUUID()}@test.cm`);
  const { j } = await api(patron, '/api/entreprises', { corps: { raisonSociale: 'Boutique Test', secteur: 'commerce', natureActivite: 'negoce' } });
  const ent = j.entrepriseId as string;
  const email = `membre-${crypto.randomUUID()}@test.cm`;
  const membre = await inscrire(email);
  await api(membre, '/api/entreprises'); // crée le profil métier
  const a = await api(patron, `/api/entreprises/${ent}/membres`, { corps: { email, role } });
  if (a.s !== 201) throw new Error(a.texte);
  return { patron, membre, ent };
}

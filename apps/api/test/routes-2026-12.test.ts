import { env, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { outilsPour } from '../src/agents/outils.js';
import { api, equipe, inscrire } from './outils.js';

const vendre = (c: string, ent: string, montant = 1000) =>
  api(c, '/api/ventes', { ent, corps: { lignes: [{ designation: 'Pain', quantite: 1, prixUnitaire: montant }], modePaiement: 'especes' } });

describe('Ce que voit un caissier', () => {
  it("le catalogue sans le coût d'achat, sa journée sans marge ni montant attendu, un comptage à l'aveugle", async () => {
    const { patron, membre, ent } = await equipe('caissier');
    await api(patron, '/api/produits', { ent, corps: { nom: 'Pain', prixVente: 200, stockInitial: 10, coutInitial: 120 } });
    const p = (await api(membre, '/api/produits', { ent })).j.produits[0];
    expect(p.prix_vente).toBe(200);
    expect(p).not.toHaveProperty('cout_moyen_pondere');
    expect((await api(patron, '/api/produits', { ent })).j.produits[0].cout_moyen_pondere).toBe(120);

    await vendre(patron, ent, 700); await vendre(membre, ent, 300);
    const j = (await api(membre, '/api/caisse/jour', { ent })).j;
    for (const cle of ['marge', 'depenses', 'encaissements', 'decaissements']) expect(j).not.toHaveProperty(cle);
    expect(j.parVendeur).toHaveLength(1);
    expect((await api(patron, '/api/caisse/jour', { ent })).j).toMatchObject({ ventes: 1000, encaissements: { especes: 1000 } });

    const cl = await api(membre, '/api/caisse/cloture', { ent, corps: { especes: 900, regulariser: true } });
    expect(cl.s).toBe(201);
    expect(Object.keys(cl.j)).toEqual(['id']);
    const [pt] = (await api(patron, '/api/etats/pointages', { ent })).j.pointages;
    expect(pt).toMatchObject({ ecart: -100, regularise: 0 }); // le caissier ne peut pas effacer son écart
  });

  it("n'accède ni aux exports, ni à l'argent du patron, ni aux dépenses par la recherche", async () => {
    const { patron, membre, ent } = await equipe('caissier');
    await api(patron, '/api/depenses', { ent, corps: { categorie: 'loyer', libelle: 'Loyer secret', montant: 5000, modePaiement: 'especes' } });
    expect((await api(membre, '/api/exports/journal', { ent })).s).toBe(403);
    expect((await api(membre, '/api/tresorerie/operations', { ent, corps: { type: 'retrait', de: 'especes', montant: 10 } })).s).toBe(403);
    expect((await api(membre, '/api/recherche?q=loyer', { ent })).j.resultats).toHaveLength(0);
    expect((await api(patron, '/api/recherche?q=loyer', { ent })).j.resultats).toHaveLength(1);
    expect((await api(patron, '/api/recherche?q=%25%25', { ent })).j.resultats).toHaveLength(0);
  });
});

describe('Assistant', () => {
  const noms = (role: string) => Object.keys(outilsPour({ stub: {} as never, role: role as never, proposer: async () => '' }));
  it('ne reçoit que les outils de son rôle', () => {
    expect(noms('caissier')).toContain('enregistrer_vente');
    for (const interdit of ['argent_disponible', 'depenses', 'creer_depense', 'je_dois', 'bilan_periode', 'creer_facture', 'entree_stock']) {
      expect(noms('caissier')).not.toContain(interdit);
    }
    for (const n of noms('comptable')) expect(n).not.toMatch(/^(enregistrer|creer|encaisser|payer|entree)_/);
    expect(noms('admin').length).toBeGreaterThan(15);
  });

  it("n'écrit qu'après validation, une seule fois, et pas pour quelqu'un d'autre", async () => {
    const { ent } = await equipe('caissier');
    const agent = env.KOMBI_AGENT.get(env.KOMBI_AGENT.idFromName(ent));
    const e = env.ENTREPRISE.get(env.ENTREPRISE.idFromName(ent));
    const qui = (utilisateurId: string, role: string) => ({ entrepriseId: ent, entrepriseNom: 'X', utilisateurId, nom: 'X', role: role as never });
    const donnees = { lignes: [{ designation: 'Pain', quantite: 2, prixUnitaire: 100 }], modePaiement: 'especes' };
    const id = await agent.proposer('u1', { action: 'enregistrer_vente', titre: 'Vente', lignes: [], donnees });
    expect((await e.statsJour()).nbVentes).toBe(0);
    expect((await agent.repondre(qui('u2', 'admin'), id, true)).ok).toBe(false);
    expect((await agent.repondre(qui('u1', 'magasinier'), id, true)).ok).toBe(false); // rôle retiré entre-temps
    expect((await agent.repondre(qui('u1', 'caissier'), id, true)).ok).toBe(true);
    expect((await agent.repondre(qui('u1', 'caissier'), id, true)).ok).toBe(false);
    expect(await e.statsJour()).toMatchObject({ nbVentes: 1, totalJour: 200 });
    expect(await agent.historique('u2')).toHaveLength(0);
    expect(await agent.historique('u1')).toHaveLength(1);
  });
});

describe('Partage par lien signé', () => {
  it('ouvre le PDF sans compte ; un jeton modifié ne donne rien', async () => {
    const { patron, ent } = await equipe('employe');
    const { j: v } = await vendre(patron, ent);
    const { j, s } = await api(patron, '/api/partages', { ent, corps: { type: 'vente', id: v.venteId } });
    expect(s).toBe(201);
    const ok = await SELF.fetch(j.url);
    expect(ok.headers.get('content-type')).toBe('application/pdf');
    expect(new TextDecoder().decode((await ok.arrayBuffer()).slice(0, 5))).toBe('%PDF-');
    const [corps, sig] = j.url.split('/p/')[1].split('.');
    const autre = btoa(atob(corps.replace(/-/g, '+').replace(/_/g, '/')).replace(v.venteId, crypto.randomUUID())).replace(/=+$/, '');
    for (const jeton of [`${autre}.${sig}`, 'abc', `${corps}.AAAA`]) {
      const r = await SELF.fetch(`http://localhost/p/${jeton}`); await r.text();
      expect(r.status).toBe(404);
    }
  });
});

describe('Exports', () => {
  it('CSV français, protégé contre les formules', async () => {
    const { patron, ent } = await equipe('employe');
    await api(patron, '/api/depenses', { ent, corps: { categorie: 'autre', libelle: '=HYPERLINK("x");piège', montant: 5000, modePaiement: 'especes' } });
    const d = await api(patron, '/api/exports/depenses?debut=2026-09-01&fin=2026-10-01', { ent });
    expect(d.texte).toContain('"\'=HYPERLINK(""x"");piège"');
    for (const x of ['journal', 'balance', 'ventes', 'produits']) expect((await api(patron, `/api/exports/${x}`, { ent })).s).toBe(200);
    expect((await api(patron, '/api/exports/toString', { ent })).s).toBe(404);
  });
});

describe('Compte', () => {
  it('garde toujours un administrateur', async () => {
    const { patron, ent } = await equipe('employe');
    const { j } = await api(patron, `/api/entreprises/${ent}/membres`);
    const admin = j.membres.find((m: { role: string }) => m.role === 'admin');
    expect((await api(patron, `/api/entreprises/${ent}/membres/${admin.id}/role`, { corps: { role: 'caissier' } })).s).toBe(409);
    expect((await api(patron, `/api/entreprises/${ent}/membres/${admin.id}`, { m: 'DELETE' })).s).toBe(409);
  });

  it('se supprime avec son mot de passe, efface sa seule entreprise, jamais celle des autres', async () => {
    const { patron, membre, ent } = await equipe('employe');
    const mdp = { motDePasse: 'motdepasse-test-123' };
    expect((await api(patron, '/api/compte', { m: 'DELETE', corps: { motDePasse: 'faux-mot-de-passe' } })).s).toBe(403);
    expect((await api(patron, '/api/compte', { m: 'DELETE', corps: mdp })).s).toBe(409);
    expect((await api(membre, '/api/compte', { m: 'DELETE', corps: mdp })).s).toBe(200);
    await vendre(patron, ent);
    expect((await api(patron, '/api/compte', { m: 'DELETE', corps: mdp })).s).toBe(200);
    const { n } = (await env.DB.prepare('SELECT (SELECT COUNT(*) FROM user) + (SELECT COUNT(*) FROM entreprise) + (SELECT COUNT(*) FROM session) AS n').first<{ n: number }>())!;
    expect(n).toBe(0);
  });

  it("l'application native se connecte avec un jeton, sans cookie", async () => {
    await inscrire('mobile@test.cm');
    const r = await SELF.fetch('http://localhost/api/auth/sign-in/email', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'mobile@test.cm', password: 'motdepasse-test-123' }),
    });
    await r.text();
    const jeton = r.headers.get('set-auth-token');
    expect(jeton).toBeTruthy();
    const e = await SELF.fetch('http://localhost/api/entreprises', { headers: { authorization: `Bearer ${jeton}` } });
    expect(e.status).toBe(200); await e.text();
  });

  it('une panne technique ne montre pas le détail', async () => {
    const { patron, ent } = await equipe('employe');
    const r = await api(patron, '/api/ventes/inconnue/payer', { ent, corps: { montant: 10, modePaiement: 'especes' } });
    expect(r.s).toBe(400);
    expect((await api(patron, '/api/nimporte', { ent })).s).toBe(404);
  });
});

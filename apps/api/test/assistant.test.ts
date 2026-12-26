import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { Garde, sansReferences } from '../src/agents/garde.js';
import { ACTIONS, completerLignes } from '../src/agents/outils.js';
import { questionCourante } from '../src/agents/reponses.js';
import { api, equipe } from './outils.js';

const ID = 'dba432ee-c817-4936-ab23-10a4ade52255';

describe('Garde-fou des réponses', () => {
  it("cache les identifiants, écrit les montants, et rend l'identifiant à l'outil", () => {
    const g = new Garde();
    expect(g.montrer({ venteId: ID, client: 'Awa', reste: 4700, stock: 12, margePct: 40 }))
      .toEqual({ venteId: 'ref1', client: 'Awa', reste: '4 700 FCFA', stock: 12, margePct: 40 });
    expect(g.rendre({ venteId: 'ref1', client: 'Awa' })).toEqual({ venteId: ID, client: 'Awa' });
  });
  it('refuse un montant que rien ne justifie', () => {
    const g = new Garde(); g.montrer({ reste: 4700, total: 129900 }); g.retenir('Note 5 000 francs de taxi');
    expect(g.inventes('Awa doit **4 700 FCFA**, sur 129 900 FCFA. Taxi : 5000 francs.')).toEqual([]);
    expect(g.inventes('Awa doit **47 000 FCFA**.')).toEqual([47000]);
    expect(g.inventes('Il reste 12 articles pour le 31 décembre 2026.')).toEqual([]);
  });
  it('retire les identifiants oubliés dans le texte', () => {
    expect(sansReferences(`Awa : 400 FCFA pour une vente avec l'identifiant ${ID}, en retard`)).toBe('Awa : 400 FCFA pour une vente, en retard');
    expect(sansReferences('Awa (ref3) doit 400 FCFA')).toBe('Awa doit 400 FCFA');
  });
  it('ne reconnaît que les questions exactes', () => {
    expect(questionCourante('Qui me doit de l’argent ?')).toBe('on_me_doit');
    expect(questionCourante("Combien j'ai gagné ce mois-ci ?")).toBe('ce_mois');
    expect(questionCourante('Quel article me rapporte le plus ?')).toBe('articles');
    expect(questionCourante("Combien de ventes aujourd'hui ?")).toBe('ma_journee');
    expect(questionCourante("Combien de ventes aujourd'hui à Awa ?")).toBeNull();
  });
});

describe('Fiches proposées', () => {
  const articles = [{ id: 'a', nom: 'Savon', prix_vente: 400 }, { id: 'b', nom: 'Huile 5 L', prix_vente: 7500 }, { id: 'c', nom: 'Huile 1 L', prix_vente: 1600 }];
  const l = (designation: string, prixUnitaire = 0) => ({ designation, quantite: 2, prixUnitaire });
  it("prend l'article et son prix dans le catalogue, jamais un prix nul", () => {
    expect(completerLignes([l('savons')], articles)).toEqual([{ designation: 'Savon', quantite: 2, prixUnitaire: 400, produitId: 'a' }]);
    expect(completerLignes([l('Savon', 350)], articles)).toMatchObject([{ prixUnitaire: 350 }]);
    expect(completerLignes([l('huile')], articles)).toContain('Huile 5 L, Huile 1 L');
    expect(completerLignes([l('Livraison')], articles)).toContain('prix');
    expect(completerLignes([l('Livraison', 1000)], articles)).toMatchObject([{ designation: 'Livraison', prixUnitaire: 1000 }]);
  });
  it('accepte les nombres et les oui/non écrits en texte', () => {
    const d = ACTIONS.creer_depense.schema.parse({ categorie: 'transport', libelle: 'Taxi', montant: '5000', modePaiement: 'especes', recurrente: 'false' });
    expect(d).toMatchObject({ montant: 5000, recurrente: false });
  });
});

it('répond aux questions courantes avec les chiffres de la base, selon le rôle', async () => {
  const { patron, ent } = await equipe('caissier');
  await api(patron, '/api/produits', { ent, corps: { nom: 'Pain', prixVente: 200, stockInitial: 100, coutInitial: 120 } });
  const pain = (await api(patron, '/api/produits', { ent })).j.produits[0];
  const awa = (await api(patron, '/api/tiers', { ent, corps: { type: 'client', nom: 'Awa' } })).j.tiersId;
  const ligne = (quantite: number) => [{ designation: 'Pain', quantite, prixUnitaire: 200, produitId: pain.id }];
  await api(patron, '/api/ventes', { ent, corps: { lignes: ligne(10), modePaiement: 'especes' } });
  for (const n of [5, 20]) await api(patron, '/api/ventes', { ent, corps: { lignes: ligne(n), aCredit: true, tiersId: awa, dateEcheance: '2099-01-01' } });

  const agent = env.KOMBI_AGENT.get(env.KOMBI_AGENT.idFromName(ent));
  const demander = async (q: string, role = 'admin') =>
    (await agent.discuter({ entrepriseId: ent, entrepriseNom: 'X', utilisateurId: 'u1', nom: 'X', role: role as never }, q)).reponse;
  expect(await demander("Qui me doit de l'argent ?")).toBe('On te doit **5 000 FCFA**.\n- Awa : 5 000 FCFA');
  expect(await demander('Quel article me rapporte le plus ?')).toBe('Pain te rapporte le plus : **2 800 FCFA** de marge.');
  expect(await demander("Combien j'ai gagné ce mois-ci ?")).toContain('il te reste **2 800 FCFA**');
  const caissier = await demander("Combien de ventes aujourd'hui ?", 'caissier');
  expect(caissier).toContain('3 ventes pour **7 000 FCFA**');
  expect(caissier).not.toContain('Marge');
});

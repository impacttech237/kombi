import { describe, expect, it, vi } from 'vitest';
import { entreprise } from './outils.js';

const equilibre = async (e: Awaited<ReturnType<typeof entreprise>>, annee?: number) => {
  const f = await e.etatsFinanciers(annee);
  const t = (l: { montant: number }[]) => l.reduce((s, x) => s + x.montant, 0);
  expect(t(f.bilan.actif)).toBe(t(f.bilan.passif));
  return f;
};
const refuse = async (p: Promise<unknown>, motif: RegExp) => { await expect(p).rejects.toThrow(motif); };

describe('Passage à la nouvelle année', () => {
  it("l'argent et le stock restent, le résultat repart de zéro, le report à nouveau équilibre le bilan", async () => {
    const e = await entreprise();
    const p = await e.creerProduit({ nom: 'Riz', prixVente: 1000 });
    await e.operationTresorerie({ type: 'depart', vers: 'especes', montant: 50_000 });
    await e.entrerStock({ produitId: p, quantite: 10, coutUnitaire: 600, modePaiement: 'especes' });
    await e.enregistrerVente({ lignes: [{ designation: 'Riz', quantite: 4, prixUnitaire: 1000, produitId: p }], modePaiement: 'mtn_momo' });
    const avant = await equilibre(e);

    vi.setSystemTime(new Date('2027-01-03T09:00:00Z'));
    expect(await e.soldesTresorerie()).toEqual({ especes: 44_000, mtnMomo: 4000, orangeMoney: 0, banque: 0 });
    const apres = await equilibre(e);
    expect(apres.annee).toBe(2027);
    expect(apres.resultat.resultat).toBe(0);
    expect(apres.bilan.passif.find((x: { numero: string }) => x.numero === '12')?.montant).toBe(avant.resultat.resultat);
    expect((await equilibre(e, 2026)).resultat.resultat).toBe(avant.resultat.resultat);
  });

  it("un brouillon de décembre émis en janvier prend l'année et la numérotation de janvier", async () => {
    const e = await entreprise();
    vi.setSystemTime(new Date('2026-12-30T10:00:00Z'));
    const t = await e.creerTiers({ type: 'client', nom: 'Client' });
    const f = await e.creerFacture({ type: 'facture', tiersId: t, lignes: [{ designation: 'A', quantite: 1, prixUnitaire: 9000 }] });
    vi.setSystemTime(new Date('2027-01-02T10:00:00Z'));
    expect((await e.emettreFacture(f, 'TEST')).numero).toBe('TEST-FAC-2027-0001');
  });

  it('minuit à Douala : à 23 h 30 UTC on est déjà demain', async () => {
    const e = await entreprise();
    vi.setSystemTime(new Date('2026-09-04T23:30:00Z'));
    await e.enregistrerVente({ lignes: [{ designation: 'A', quantite: 1, prixUnitaire: 500 }], modePaiement: 'especes' });
    expect((await e.resumeJour()).jour).toBe('2026-09-05');
    expect((await e.statsJour()).totalJour).toBe(500);
  });
});

describe('Paiements', () => {
  it('refuse un encaissement supérieur au reste dû, et un document qui ne se paie pas', async () => {
    const e = await entreprise();
    const t = await e.creerTiers({ type: 'client', nom: 'Client' });
    const v = await e.enregistrerVente({ lignes: [{ designation: 'A', quantite: 1, prixUnitaire: 5000 }], aCredit: true, tiersId: t, modePaiement: null });
    await refuse(e.payerVente(v.venteId, 6000, 'especes'), /reste|supérieur|dépasse/i);
    await e.payerVente(v.venteId, 5000, 'especes');
    await refuse(e.payerVente(v.venteId, 1, 'especes'), /./);
    const f = await e.creerFacture({ type: 'facture', tiersId: t, lignes: [{ designation: 'A', quantite: 1, prixUnitaire: 9000 }] });
    await refuse(e.payerFacture(f, 9000, 'especes'), /./);
    expect((await e.soldesTresorerie()).especes).toBe(5000);
  });
});

describe('Stock réel', () => {
  it("annuler une survente ne rend que ce qui était sorti", async () => {
    const e = await entreprise();
    const p = await e.creerProduit({ nom: 'Savon', prixVente: 500, stockInitial: 3, coutInitial: 200 });
    const v = await e.enregistrerVente({ lignes: [{ designation: 'Savon', quantite: 5, prixUnitaire: 500, produitId: p }], modePaiement: 'especes' });
    await e.annulerVente(v.venteId);
    const [prod] = await e.listerProduits() as unknown as { stock_actuel: number }[];
    expect(prod!.stock_actuel).toBe(3);
    const f = await equilibre(e);
    expect(f.resultat.resultat).toBe(0);
    expect(f.bilan.actif.find((x: { numero: string }) => x.numero === '311')?.montant).toBe(600);
  });

  it('une facture avec un article sort le stock, un avoir le rend, et la marge suit', async () => {
    const e = await entreprise();
    const p = await e.creerProduit({ nom: 'Ciment', prixVente: 6000, stockInitial: 10, coutInitial: 4000 });
    const t = await e.creerTiers({ type: 'client', nom: 'Chantier' });
    const f = await e.creerFacture({ type: 'facture', tiersId: t, lignes: [{ designation: 'Ciment', quantite: 4, prixUnitaire: 6000, produitId: p }] });
    const stock = async () => (await e.listerProduits() as unknown as { stock_actuel: number }[])[0]!.stock_actuel;
    expect(await stock()).toBe(10);
    await e.emettreFacture(f, 'T');
    expect(await stock()).toBe(6);
    expect((await equilibre(e)).resultat.resultat).toBe(8000);
    expect((await e.margeParProduit() as unknown as { marge: number }[])[0]!.marge).toBe(8000);
    await e.creerAvoir(f, 'T');
    expect(await stock()).toBe(10);
    expect((await equilibre(e)).resultat.resultat).toBe(0);
    expect(await e.margeParProduit()).toHaveLength(0);
  });

  it('refuse deux articles avec le même code, et le retrait tant qu’il reste du stock', async () => {
    const e = await entreprise();
    const a = await e.creerProduit({ nom: 'A', prixVente: 100, sku: '6001', stockInitial: 2 });
    await refuse(e.creerProduit({ nom: 'B', prixVente: 100, sku: '6001' }), /déjà utilisé/);
    await refuse(e.archiverProduit(a, false), /reste du stock/);
    await e.modifierProduit(a, { sku: '6001', prixVente: 150 });
    expect((await e.listerProduits() as unknown as { prix_vente: number }[])[0]!.prix_vente).toBe(150);
  });

  it('conseille ce qui va manquer et signale ce qui dort', async () => {
    const e = await entreprise();
    const p = await e.creerProduit({ nom: 'Lait', prixVente: 700, stockInitial: 40, coutInitial: 500 });
    await e.enregistrerVente({ lignes: [{ designation: 'Lait', quantite: 30, prixUnitaire: 700, produitId: p }], modePaiement: 'especes' });
    const c = await e.conseilsStock();
    expect(c.aCommander[0]).toMatchObject({ nom: 'Lait', stock: 10, vendus30j: 30, joursRestants: 10, quantiteConseillee: 20, coutEstime: 10_000 });
  });
});

describe('Avoirs', () => {
  it("rembourse l'argent encaissé si demandé, sinon dit combien rendre", async () => {
    const e = await entreprise();
    const t = await e.creerTiers({ type: 'client', nom: 'Client' });
    const facture = async () => {
      const f = await e.creerFacture({ type: 'facture', tiersId: t, lignes: [{ designation: 'A', quantite: 1, prixUnitaire: 8000 }] });
      await e.emettreFacture(f, 'T'); await e.payerFacture(f, 8000, 'especes'); return f;
    };
    expect(await e.creerAvoir(await facture(), 'T')).toMatchObject({ aRembourser: 8000, rembourse: 0 });
    expect(await e.creerAvoir(await facture(), 'T', undefined, 'especes')).toMatchObject({ aRembourser: 0, rembourse: 8000 });
    expect((await e.soldesTresorerie()).especes).toBe(8000);
    await equilibre(e);
  });

  it("l'avoir d'une facture faite depuis la caisse annule la vente, une seule fois", async () => {
    const e = await entreprise();
    const p = await e.creerProduit({ nom: 'A', prixVente: 1000, stockInitial: 5, coutInitial: 400 });
    const t = await e.creerTiers({ type: 'client', nom: 'Client' });
    const v = await e.enregistrerVente({ lignes: [{ designation: 'A', quantite: 2, prixUnitaire: 1000, produitId: p }], modePaiement: 'especes', tiersId: t });
    const { factureId } = await e.creerFactureDepuisVente(v.venteId, 'T');
    expect(((await e.getFacture(factureId)) as unknown as { lignes: unknown[] }).lignes).toHaveLength(1);
    await e.creerAvoir(factureId, 'T');
    expect((await e.soldesTresorerie()).especes).toBe(0);
    expect((await e.listerProduits() as unknown as { stock_actuel: number }[])[0]!.stock_actuel).toBe(5);
    expect((await equilibre(e)).resultat.resultat).toBe(0);
  });
});

describe('Brouillons', () => {
  it('se modifient et se suppriment, plus après émission', async () => {
    const e = await entreprise();
    const t = await e.creerTiers({ type: 'client', nom: 'Client' });
    const f = await e.creerFacture({ type: 'facture', tiersId: t, lignes: [{ designation: 'A', quantite: 1, prixUnitaire: 100 }] });
    await e.modifierBrouillon(f, { lignes: [{ designation: 'B', quantite: 3, prixUnitaire: 200 }] });
    expect(await e.getFacture(f)).toMatchObject({ total_ttc: 600 });
    await e.emettreFacture(f, 'T');
    await refuse(e.modifierBrouillon(f, { lignes: [{ designation: 'C', quantite: 1, prixUnitaire: 1 }] }), /ne se modifie plus/);
    await refuse(e.supprimerBrouillon(f), /ne se supprime pas/);
  });
});

describe('Argent du patron et transferts', () => {
  it('apport, retrait et transfert bougent les caisses sans toucher au résultat (sauf les frais)', async () => {
    const e = await entreprise();
    await e.operationTresorerie({ type: 'depart', vers: 'especes', montant: 100_000 });
    await refuse(e.operationTresorerie({ type: 'depart', vers: 'especes', montant: 1 }), /déjà enregistré/);
    await e.operationTresorerie({ type: 'apport', vers: 'banque', montant: 20_000 });
    await e.operationTresorerie({ type: 'retrait', de: 'especes', montant: 15_000 });
    const uuid = crypto.randomUUID();
    await e.operationTresorerie({ type: 'transfert', de: 'especes', vers: 'mtnMomo', montant: 30_000, clientUuid: uuid });
    expect((await e.operationTresorerie({ type: 'transfert', de: 'especes', vers: 'mtnMomo', montant: 30_000, clientUuid: uuid })).deja).toBe(true);
    await e.operationTresorerie({ type: 'transfert', de: 'mtnMomo', vers: 'orangeMoney', montant: 10_000, frais: 250 });
    expect(await e.soldesTresorerie()).toEqual({ especes: 55_000, mtnMomo: 19_750, orangeMoney: 10_000, banque: 20_000 });
    const f = await equilibre(e);
    expect(f.resultat.resultat).toBe(-250);
    expect(f.bilan.actif.concat(f.bilan.passif).find((x: { numero: string }) => x.numero === '585')).toBeUndefined();
    await refuse(e.operationTresorerie({ type: 'transfert', de: 'especes', vers: 'especes', montant: 5 }), /différentes/);
  });

  it("un comptage régularisé aligne Kombi sur l'argent compté", async () => {
    const e = await entreprise();
    await e.operationTresorerie({ type: 'depart', vers: 'especes', montant: 10_000 });
    const p = await e.enregistrerPointage('especes', 9400);
    expect(p.ecart).toBe(-600);
    expect((await e.soldesTresorerie()).especes).toBe(10_000);
    await e.regulariserPointage(p.id);
    expect((await e.soldesTresorerie()).especes).toBe(9400);
    await refuse(e.regulariserPointage(p.id), /déjà régularisé/);
    await e.enregistrerPointage('especes', 9500, undefined, { regulariser: true });
    expect((await e.soldesTresorerie()).especes).toBe(9500);
    await equilibre(e);
  });
});

describe('Dépenses', () => {
  it("annulée : l'argent revient, elle quitte les totaux, et un rejeu hors ligne ne la recrée pas", async () => {
    const e = await entreprise();
    const uuid = crypto.randomUUID();
    const d = { categorie: 'loyer', compteNumero: '622', libelle: 'Loyer', montant: 40_000, modePaiement: 'especes', clientUuid: uuid };
    const { depenseId } = await e.creerDepense(d);
    await e.annulerDepense(depenseId, 'Erreur');
    expect((await e.soldesTresorerie()).especes).toBe(0);
    expect(await e.depensesDuJour()).toBe(0);
    expect((await e.creerDepense(d)).deja).toBe(true);
    expect(await e.listerDepenses()).toHaveLength(0);
    expect((await equilibre(e)).resultat.resultat).toBe(0);
  });

  it('rappelle les charges fixes du mois dernier pas encore payées', async () => {
    const e = await entreprise();
    const loyer = { categorie: 'loyer', compteNumero: '622', libelle: 'Loyer boutique', montant: 40_000, modePaiement: 'especes', recurrente: true };
    await e.creerDepense({ ...loyer, dateOperation: '2026-08-05' });
    expect((await e.chargesAPayer()).map((c) => c.libelle)).toEqual(['Loyer boutique']);
    await e.creerDepense({ ...loyer, libelle: 'loyer boutique ' });
    expect(await e.chargesAPayer()).toHaveLength(0);
  });
});

describe('Avance sur commande', () => {
  it("entre en caisse, n'est pas du chiffre d'affaires, puis s'impute sur la facture", async () => {
    const e = await entreprise();
    const t = await e.creerTiers({ type: 'client', nom: 'Mariée' });
    const c = await e.creerCommande({ libelle: 'Robe', tiersId: t, montant: 100_000 });
    const x = await e.ajouterEcheanceOperation(c, { type: 'encaissement', libelle: 'Avance', montant: 30_000, datePrevue: '2026-09-04' });
    await e.payerEcheanceOperation(x, 'orange_money');
    await refuse(e.payerEcheanceOperation(x, 'especes'), /déjà réglée/);
    expect((await e.soldesTresorerie()).orangeMoney).toBe(30_000);
    expect((await equilibre(e)).resultat.resultat).toBe(0);
    const f = await e.creerFactureDepuisCommande(c);
    await e.emettreFacture(f, 'T');
    expect(await e.getFacture(f)).toMatchObject({ regle: 30_000, statut: 'payee_partiellement' });
    await e.payerFacture(f, 70_000, 'especes');
    const etat = await equilibre(e);
    expect(etat.resultat.resultat).toBe(100_000);
    expect(etat.bilan.passif.find((l: { numero: string }) => l.numero === '4191')).toBeUndefined();
  });
});

describe('Sauvegarde', () => {
  it('se restaure même avec des paiements Mobile Money et des opérations du patron', async () => {
    const e = await entreprise();
    await e.operationTresorerie({ type: 'depart', vers: 'mtnMomo', montant: 7000 });
    await e.enregistrerVente({ lignes: [{ designation: 'A', quantite: 1, prixUnitaire: 500 }], modePaiement: 'orange_money' });
    const dump = JSON.parse(JSON.stringify(await e.exporterDonnees()));
    const { doE } = await import('./outils.js');
    const neuf = doE(crypto.randomUUID());
    await neuf.importerDonnees(dump);
    expect(await neuf.soldesTresorerie()).toEqual(await e.soldesTresorerie());
    await equilibre(neuf as never);
  });
});

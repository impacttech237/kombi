/**
 * Remplit une base LOCALE avec une boutique d'essai pour regarder l'application avec du contenu.
 *   node scripts/donnees-essai.mjs [http://localhost:8787]
 * Comptes créés, valables seulement en local : patron@essai.test et caisse@essai.test, mot de passe « essai-local-2026 ».
 */
const BASE = process.argv[2] ?? 'http://localhost:8787';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(BASE)) throw new Error('Base locale uniquement');
const MDP = 'essai-local-2026';
async function compte(nom, email) {
  const corps = (o) => ({ method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify(o) });
  let r = await fetch(`${BASE}/api/auth/sign-up/email`, corps({ name: nom, email, password: MDP }));
  if (!r.ok) r = await fetch(`${BASE}/api/auth/sign-in/email`, corps({ email, password: MDP }));
  if (!r.ok) throw new Error(`Compte ${email} : ${r.status} ${await r.text()}`);
  return r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
}
const cookie = await compte('Patron Essai', 'patron@essai.test');
const caisse = await compte('Caisse Essai', 'caisse@essai.test');
await fetch(`${BASE}/api/entreprises`, { headers: { cookie: caisse } }); // première visite : crée sa fiche dans l'annuaire
let eid;
async function api(chemin, corps, methode = corps ? 'POST' : 'GET') {
  const r = await fetch(BASE + chemin, { method: methode, headers: { cookie, origin: BASE, 'content-type': 'application/json', ...(eid && { 'X-Entreprise-Id': eid }) }, body: corps && JSON.stringify(corps) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${methode} ${chemin} : ${r.status} ${t.slice(0, 200)}`);
  return JSON.parse(t);
}
const jour = (n) => new Date(Date.now() + 36e5 - n * 864e5).toISOString().slice(0, 10);
eid = (await api('/api/entreprises', { raisonSociale: process.argv[3] ?? 'Boutique Essai', secteur: 'mixte', natureActivite: 'negoce' })).entrepriseId;
await api(`/api/entreprises/${eid}/membres`, { email: 'caisse@essai.test', role: 'caissier' });
await api('/api/tresorerie/operations', { type: 'depart', vers: 'especes', montant: 350000, dateOperation: jour(40) });
await api('/api/tresorerie/operations', { type: 'depart', vers: 'banque', montant: 1200000, dateOperation: jour(40) });
const T = {};
for (const [type, nom, telephone] of [['client', 'Client régulier', '690000001'], ['client', 'Restaurant du coin', '690000002'], ['client', 'École du quartier', '690000003'], ['fournisseur', 'Grossiste central', '690000004'], ['fournisseur', 'Bailleur', null]])
  T[nom] = (await api('/api/tiers', { type, nom, telephone })).tiersId;
const P = [];
for (const [nom, prixVente, cout, stock, seuil, unite] of [['Riz 25 kg', 16500, 14200, 40, 10, 'sac'], ['Huile 5 L', 7500, 6300, 25, 8, 'bidon'], ['Sucre 1 kg', 850, 700, 120, 30, 'paquet'], ['Savon', 400, 290, 200, 40, 'pièce'], ['Lait en poudre 400 g', 3200, 2700, 12, 15, 'boîte'], ['Farine 1 kg', 750, 610, 60, 20, 'paquet'], ['Eau 1,5 L', 500, 320, 140, 48, 'bouteille'], ['Allumettes', 50, 25, 300, 50, 'boîte']])
  P.push({ id: (await api('/api/produits', { nom, prixVente, seuilAlerte: seuil, unite, stockInitial: stock, coutInitial: cout })).produitId, nom, prixVente });
const moyens = ['especes', 'especes', 'mtn_momo', 'especes', 'orange_money'];
await Promise.all(Array.from({ length: 45 }, async (_, i) => {
  const l = [P[i % P.length], P[(i * 3 + 2) % P.length]].filter((p, k, a) => a.indexOf(p) === k);
  const credit = i % 11 === 5;
  await api('/api/ventes', { lignes: l.map((p, k) => ({ produitId: p.id, designation: p.nom, prixUnitaire: p.prixVente, quantite: 1 + ((i + k) % 3) })), dateOperation: jour(Math.floor(i / 2.4)), ...(credit ? { aCredit: true, tiersId: T['Restaurant du coin'], dateEcheance: jour(i % 2 ? 3 : -6) } : { modePaiement: moyens[i % 5] }) });
}));
await api(`/api/produits/${P[4].id}/entree`, { quantite: 24, coutUnitaire: 2750, aCredit: true, tiersId: T['Grossiste central'], dateEcheance: jour(-8) });
for (const [categorie, libelle, montant, modePaiement, n, recurrente, t] of [['loyer', 'Loyer', 75000, 'especes', 18, true, 'Bailleur'], ['transport', 'Livraison marchandises', 8000, 'especes', 6], ['loyer', 'Loyer', 75000, 'especes', 35, true, 'Bailleur'], ['transport', 'Taxi', 2500, 'mtn_momo', 1]])
  await api('/api/depenses', { categorie, libelle, montant, modePaiement, dateOperation: jour(n), recurrente: !!recurrente, tiersId: t ? T[t] : null });
const f = await api('/api/factures', { type: 'facture', tiersId: T['École du quartier'], dateEcheance: jour(-10), lignes: [{ designation: 'Riz 25 kg', quantite: 4, prixUnitaire: 16500, produitId: P[0].id }, { designation: 'Livraison', quantite: 1, prixUnitaire: 5000 }] });
await api(`/api/factures/${f.factureId}/emettre`, {});
await api('/api/factures', { type: 'devis', tiersId: T['Client régulier'], lignes: [{ designation: 'Panier de fin d’année', quantite: 10, prixUnitaire: 12000 }] });
for (const [type, libelle, montant, n, statut] of [['commande', 'Colis pour l’école', 120000, -3, 'en_cours'], ['mission', 'Livraison hebdomadaire', 15000, 2, 'en_attente'], ['commande', 'Commande restaurant', 86000, -9, 'prete']]) {
  const { commandeId } = await api('/api/commandes', { type, libelle, montant, datePrevue: jour(n), tiersId: T['Restaurant du coin'] });
  if (statut !== 'en_attente') await api(`/api/commandes/${commandeId}/statut`, { statut });
  await api(`/api/commandes/${commandeId}/taches`, { titre: 'Préparer les articles', dateEcheance: jour(n) });
}
console.log('Boutique d’essai prête :', eid);

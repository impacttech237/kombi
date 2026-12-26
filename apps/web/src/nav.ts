/** Carte unique de l'application : adresses, noms, icônes, droits. Barre latérale, barre du bas, menu et Ctrl K en dérivent. */
import {
  BadgePercent, Bot, Calculator, ChartNoAxesCombined, CircleUserRound, ClipboardList, FileText, FolderOpen, HandCoins, House,
  ListChecks, Package, ReceiptText, ScrollText, Settings, ShoppingCart, Users, UsersRound, Wallet, type LucideIcon,
} from 'lucide-react';
import { peut, type Permission, type RoleMembre } from '@kombi/shared';
import type { EntrepriseResume } from './lib/api.js';

export interface Ecran { chemin: string; nom: string; court?: string; Icone: LucideIcon; droit?: Permission; mots?: string; sansStock?: boolean }

export const SECTIONS: { titre: string; ecrans: Ecran[] }[] = [
  { titre: '', ecrans: [
    { chemin: '/', nom: 'Accueil', Icone: House, mots: 'tableau de bord' },
    { chemin: '/a-decider', nom: 'À décider', Icone: ListChecks, droit: 'decision:read', mots: 'alertes priorités' },
    { chemin: '/assistant', nom: 'Assistant', Icone: Bot, mots: 'question aide ia' },
  ] },
  { titre: 'Vendre', ecrans: [
    { chemin: '/caisse', nom: 'Caisse', Icone: ShoppingCart, droit: 'vente:create', mots: 'vendre nouvelle vente' },
    { chemin: '/ventes', nom: 'Ventes et journée', court: 'Ventes', Icone: ReceiptText, droit: 'vente:read', mots: 'historique clôture reçu' },
    { chemin: '/factures', nom: 'Factures et devis', court: 'Factures', Icone: FileText, droit: 'facture:read', mots: 'avoir pdf' },
    { chemin: '/commandes', nom: 'Commandes', Icone: ClipboardList, droit: 'commande:read', mots: 'opérations missions tâches planning' },
    { chemin: '/stock', nom: 'Stock', Icone: Package, droit: 'stock:read', sansStock: true, mots: 'articles produits approvisionner réassort' },
    { chemin: '/contacts', nom: 'Clients et fournisseurs', court: 'Contacts', Icone: UsersRound, droit: 'tiers:read', mots: 'contacts tiers' },
  ] },
  { titre: 'Argent', ecrans: [
    { chemin: '/argent', nom: 'Trésorerie', court: 'Argent', Icone: Wallet, droit: 'compta:read', mots: 'soldes caisse momo banque transfert apport retrait' },
    { chemin: '/depenses', nom: 'Dépenses', Icone: ScrollText, droit: 'depense:read', mots: 'charges loyer salaires' },
    { chemin: '/credits', nom: 'À recevoir, à payer', court: 'Crédits', Icone: HandCoins, droit: 'vente:read', mots: 'créances dettes impayés relancer fournisseurs' },
  ] },
  { titre: 'Comprendre', ecrans: [
    { chemin: '/rapports', nom: 'Rapports', Icone: ChartNoAxesCombined, droit: 'rapport:read', mots: 'analyses mensuel annuel' },
    { chemin: '/rentabilite', nom: 'Rentabilité', Icone: BadgePercent, droit: 'compta:read', mots: 'marges' },
    { chemin: '/comptabilite', nom: 'Comptabilité', court: 'Compta', Icone: Calculator, droit: 'compta:read', mots: 'bilan résultat budget clôture export journal impôt' },
    { chemin: '/pieces', nom: 'Justificatifs', Icone: FolderOpen, droit: 'compta:read', mots: 'pièces reçus scans' },
  ] },
  { titre: 'Réglages', ecrans: [
    { chemin: '/equipe', nom: 'Équipe', Icone: Users, droit: 'membre:manage', mots: 'membres rôles caissier' },
    { chemin: '/reglages', nom: 'Entreprise', Icone: Settings, droit: 'entreprise:manage', mots: 'paramètres niu tva cga facture couleur' },
    { chemin: '/compte', nom: 'Mon compte', Icone: CircleUserRound, mots: 'profil thème déconnexion supprimer' },
  ] },
];

const visible = (e: EntrepriseResume) => (x: Ecran) =>
  (!x.droit || peut(e.role as RoleMembre, x.droit)) && !(x.sansStock && e.secteur === 'service');

export const sectionsPour = (e: EntrepriseResume) =>
  SECTIONS.map((s) => ({ ...s, ecrans: s.ecrans.filter(visible(e)) })).filter((s) => s.ecrans.length);
export const ecransPour = (e: EntrepriseResume) => sectionsPour(e).flatMap((s) => s.ecrans);

/** Les quatre écrans du bas sur téléphone : les plus utiles auxquels la personne a droit. */
export function barrePour(e: EntrepriseResume): Ecran[] {
  const ordre = ['/', '/caisse', '/stock', '/argent', '/factures', '/commandes', '/ventes', '/contacts'];
  const permis = ecransPour(e);
  return ordre.flatMap((c) => permis.filter((x) => x.chemin === c)).slice(0, 4);
}
export const ecranDe = (chemin: string) =>
  SECTIONS.flatMap((s) => s.ecrans).find((x) => (x.chemin === '/' ? chemin === '/' : chemin.startsWith(x.chemin)));

/** Pages citées par « À décider » côté serveur → adresses. */
export const CHEMIN_DECISION: Record<string, string> = {
  creances: '/credits', dettes: '/credits/payer', depenses: '/depenses', rentabilite: '/rentabilite', 'compta-budgets': '/comptabilite/budgets',
  stock: '/stock', factures: '/factures', tresorerie: '/argent', compta: '/comptabilite',
};

/** Carte unique de l'application : adresses, noms, icônes, droits. La barre du bas et le menu en dérivent. */
import {
  Bot, ChartNoAxesCombined, CircleUserRound, ClipboardList, FileText, HandCoins, House, ListChecks, Menu, Package, ReceiptText, ScrollText, ShoppingCart, Users, UsersRound, Wallet, type LucideIcon,
} from 'lucide-react-native';
import type { EntrepriseResume } from '../commun/api';
import { peut, type Permission } from '../commun/authz';
import type { RoleMembre } from '../commun/enums';

export interface Ecran { chemin: string; nom: string; Icone: LucideIcon; droit?: Permission; sansStock?: boolean }
/** Onglets du bas, dans l'ordre. `index` et `plus` sont toujours là. */
export const ONGLETS: (Ecran & { fichier: string })[] = [
  { fichier: 'index', chemin: '/', nom: 'Accueil', Icone: House },
  { fichier: 'caisse', chemin: '/caisse', nom: 'Vendre', Icone: ShoppingCart, droit: 'vente:create' },
  { fichier: 'stock', chemin: '/stock', nom: 'Stock', Icone: Package, droit: 'stock:read', sansStock: true },
  { fichier: 'argent', chemin: '/argent', nom: 'Argent', Icone: Wallet, droit: 'compta:read' },
  { fichier: 'plus', chemin: '/plus', nom: 'Plus', Icone: Menu },
];
export const MENU: { titre: string; ecrans: Ecran[] }[] = [
  { titre: 'Vendre', ecrans: [
    { chemin: '/ventes', nom: 'Ventes et journée', Icone: ReceiptText, droit: 'vente:read' },
    { chemin: '/factures', nom: 'Factures et devis', Icone: FileText, droit: 'facture:read' },
    { chemin: '/commandes', nom: 'Commandes', Icone: ClipboardList, droit: 'commande:read' },
    { chemin: '/contacts', nom: 'Clients et fournisseurs', Icone: UsersRound, droit: 'tiers:read' },
  ] },
  { titre: 'Argent', ecrans: [
    { chemin: '/depenses', nom: 'Dépenses', Icone: ScrollText, droit: 'depense:read' },
    { chemin: '/credits', nom: 'À recevoir, à payer', Icone: HandCoins, droit: 'vente:read' },
  ] },
  { titre: 'Comprendre', ecrans: [
    { chemin: '/a-decider', nom: 'À décider', Icone: ListChecks, droit: 'decision:read' },
    { chemin: '/assistant', nom: 'Assistant', Icone: Bot },
    { chemin: '/rapports', nom: 'Rapports', Icone: ChartNoAxesCombined, droit: 'rapport:read' },
  ] },
  { titre: 'Réglages', ecrans: [
    { chemin: '/equipe', nom: 'Équipe', Icone: Users, droit: 'membre:manage' },
    { chemin: '/compte', nom: 'Mon compte', Icone: CircleUserRound },
  ] },
];
export const permis = (e: EntrepriseResume) => (x: Ecran) => (!x.droit || (e.role !== 'aucun' && peut(e.role as RoleMembre, x.droit))) && !(x.sansStock && e.secteur === 'service');
/** Pages citées par « À décider » côté serveur. Celles qui n'existent que sur le site n'y sont pas. */
export const CHEMIN_DECISION: Record<string, string> = { creances: '/credits', dettes: '/credits?vue=payer', depenses: '/depenses', stock: '/stock', factures: '/factures', tresorerie: '/argent' };

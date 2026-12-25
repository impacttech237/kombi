/**
 * File des saisies faites sans réseau (IndexedDB via Dexie) + dernières données lues.
 *
 * Chaque saisie porte un `clientUuid` : l'API déduplique dessus, donc un rejeu ne crée jamais de
 * doublon. Elle appartient à la personne qui l'a faite : sur un téléphone partagé, la vente d'Awa
 * ne part pas sous le nom de Paul.
 */
import Dexie, { type Table } from 'dexie';

export type TypeMutation =
  | 'vente' | 'depense' | 'tiers' | 'stock_entree'
  | 'paiement_vente' | 'paiement_facture' | 'paiement_achat' | 'commande'
  | 'operation_tache' | 'operation_commentaire' | 'operation_cout' | 'operation_echeance'
  | 'operation_piece' | 'equipe_disponibilite' | 'equipe_frais' | 'tresorerie';

export interface Mutation {
  clientUuid: string;
  entrepriseId: string;
  type: TypeMutation;
  payload: Record<string, unknown>;
  creeLe: number;
  /** 0 = à envoyer, 1 = envoyée, 2 = refusée par le serveur (la personne doit trancher). */
  synchronise: 0 | 1 | 2;
  tentatives: number;
  utilisateur?: string;
  erreur?: string;
}

class KombiDB extends Dexie {
  mutations!: Table<Mutation, string>;
  lectures!: Table<{ cle: string; valeur: unknown }, string>;
  constructor() {
    super('kombi');
    this.version(1).stores({ mutations: 'clientUuid, entrepriseId, synchronise, creeLe' });
    this.version(2).stores({ mutations: 'clientUuid, entrepriseId, synchronise, creeLe', lectures: 'cle' });
  }
}

export const db = new KombiDB();
export const nouvelUuid = () => crypto.randomUUID();
export const utilisateurCourant = () => localStorage.getItem('kombi.utilisateur') ?? '';

const abonnes = new Set<() => void>();
export function onFileChange(cb: () => void): () => void { abonnes.add(cb); return () => { abonnes.delete(cb); }; }
export function notifierFile(): void { for (const cb of abonnes) cb(); }

/** Date civile locale 'AAAA-MM-JJ' (pas UTC : une vente de 0 h 30 est bien d'aujourd'hui). */
export function jourLocal(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Enregistre une saisie localement (immédiat, même sans réseau). */
export async function enfilerMutation(m: {
  clientUuid: string; entrepriseId: string; type: TypeMutation; payload: Record<string, unknown>;
}): Promise<void> {
  await db.mutations.put({ ...m, creeLe: Date.now(), synchronise: 0, tentatives: 0, utilisateur: utilisateurCourant() });
  notifierFile();
}

/** Saisies de la personne connectée, dans l'ordre de saisie. Celles d'avant la v2 n'ont pas d'auteur. */
export async function mutationsDe(etat: 0 | 2): Promise<Mutation[]> {
  const moi = utilisateurCourant();
  const liste = await db.mutations.where('synchronise').equals(etat).sortBy('creeLe');
  return liste.filter((m) => !m.utilisateur || m.utilisateur === moi);
}

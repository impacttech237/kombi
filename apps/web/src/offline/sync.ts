/**
 * Envoi des saisies vers l'API : tout de suite si le réseau est là, sinon au retour de la connexion.
 * Panne passagère → on garde et on réessaie. Refus du serveur → on arrête et on le montre.
 */
import { db, enfilerMutation, jourLocal, mutationsDe, notifierFile, nouvelUuid, type Mutation, type TypeMutation } from './db.js';
import * as a from '../lib/api.js';

type P2<F extends (...x: never[]) => unknown> = Parameters<F>[2];

/** Rejoue une saisie. Envoyée un autre jour, elle garde la date où elle a été faite. */
function rejouer(m: Mutation): Promise<unknown> {
  const { entrepriseId: e, clientUuid } = m;
  const saisieLe = jourLocal(new Date(m.creeLe));
  const dateOperation = (m.payload.dateOperation as string | null | undefined) ?? (saisieLe === jourLocal() ? null : saisieLe);
  const p = { ...m.payload, clientUuid, dateOperation } as never;
  const id = (k: string) => m.payload[k] as string;
  switch (m.type) {
    case 'vente': return a.enregistrerVente(e, p);
    case 'depense': return a.creerDepense(e, p);
    case 'tiers': return a.creerTiers(e, p);
    case 'stock_entree': return a.approvisionner(e, id('produitId'), p);
    case 'paiement_vente': return a.payerVente(e, id('venteId'), p);
    case 'paiement_facture': return a.payerFacture(e, id('factureId'), p);
    case 'paiement_achat': return a.payerAchat(e, id('achatId'), p);
    case 'tresorerie': return a.operationTresorerie(e, p);
    case 'commande': return a.creerCommande(e, p);
    case 'operation_tache': return a.creerTacheOperation(e, id('commandeId'), m.payload.data as P2<typeof a.creerTacheOperation>);
    case 'operation_commentaire': return a.ajouterCommentaireOperation(e, id('commandeId'), { message: id('message') });
    case 'operation_cout': return a.ajouterCoutOperation(e, id('commandeId'), { ...(m.payload.data as P2<typeof a.ajouterCoutOperation>), clientUuid });
    case 'operation_echeance': return a.ajouterEcheanceOperation(e, id('commandeId'), m.payload.data as P2<typeof a.ajouterEcheanceOperation>);
    case 'operation_piece': return a.televerserPiecesOperation(e, id('commandeId'), m.payload.fichier as File, id('categorie'));
    case 'equipe_disponibilite': return a.ajouterDisponibiliteEquipe(e, m.payload.data as Parameters<typeof a.ajouterDisponibiliteEquipe>[1]);
    case 'equipe_frais': return a.ajouterFraisEquipe(e, { ...(m.payload.data as Parameters<typeof a.ajouterFraisEquipe>[1]), clientUuid });
  }
}

let file: Promise<unknown> = Promise.resolve();
/** Un seul envoi à la fois (y compris entre onglets) : l'ordre des saisies compte. */
function chacunSonTour<T>(fn: () => Promise<T>): Promise<T> {
  const suite = file.then(() => (navigator.locks ? navigator.locks.request('kombi-sync', fn) as Promise<T> : fn()));
  file = suite.catch(() => {});
  return suite;
}

type Issue = { etat: 'envoye'; resultat: unknown } | { etat: 'attente' } | { etat: 'refuse'; erreur: Error };

async function envoyer(m: Mutation): Promise<Issue> {
  try {
    const resultat = await rejouer(m);
    await db.mutations.delete(m.clientUuid);
    return { etat: 'envoye', resultat };
  } catch (e) {
    if (!(e instanceof a.ErreurApi) || e.reessayable) {
      await db.mutations.update(m.clientUuid, { tentatives: m.tentatives + 1 });
      return { etat: 'attente' };
    }
    await db.mutations.update(m.clientUuid, { synchronise: 2, erreur: e.message });
    return { etat: 'refuse', erreur: e };
  }
}

export async function synchroniser(): Promise<{ envoyees: number; enAttente: number }> {
  if (!navigator.onLine) return { envoyees: 0, enAttente: (await mutationsDe(0)).length };
  return chacunSonTour(async () => {
    let envoyees = 0;
    const liste = await mutationsDe(0);
    for (const [i, m] of liste.entries()) {
      const r = await envoyer(m);
      if (r.etat === 'envoye') envoyees++;
      if (r.etat === 'attente') { notifierFile(); return { envoyees, enAttente: liste.length - i }; }
    }
    if (liste.length) notifierFile();
    return { envoyees, enAttente: 0 };
  });
}

/**
 * Enregistre une saisie : gardée sur l'appareil d'abord, envoyée aussitôt si possible.
 * Rend `resultat` si le serveur a répondu, `null` si elle attend le réseau. Un refus est levé
 * comme une erreur et la saisie n'est pas gardée : la personne est encore devant le formulaire.
 */
export async function enregistrer<T>(entrepriseId: string, type: TypeMutation, payload: Record<string, unknown>, clientUuid = nouvelUuid()): Promise<T | null> {
  await enfilerMutation({ clientUuid, entrepriseId, type, payload });
  if (!navigator.onLine) return null;
  const issue = await chacunSonTour(async () => {
    const m = await db.mutations.get(clientUuid);
    return m ? envoyer(m) : { etat: 'attente' } as Issue;
  });
  if (issue.etat === 'refuse') await db.mutations.delete(clientUuid);
  notifierFile();
  if (issue.etat === 'refuse') throw issue.erreur;
  return issue.etat === 'envoye' ? issue.resultat as T : null;
}

export async function reessayer(clientUuid: string) {
  await db.mutations.update(clientUuid, { synchronise: 0, erreur: undefined });
  notifierFile();
  return synchroniser();
}
export async function abandonner(clientUuid: string) { await db.mutations.delete(clientUuid); notifierFile(); }

/** Envoi automatique : au démarrage, au retour du réseau ou de l'appli, puis chaque minute s'il reste des saisies. */
export function activerSyncAuto(apresEnvoi: () => void): () => void {
  const lancer = () => { void synchroniser().then((r) => { if (r.envoyees) apresEnvoi(); }); };
  const visible = () => { if (!document.hidden) lancer(); };
  window.addEventListener('online', lancer);
  document.addEventListener('visibilitychange', visible);
  const t = window.setInterval(() => { void mutationsDe(0).then((l) => { if (l.length) lancer(); }); }, 60_000);
  lancer();
  return () => { window.removeEventListener('online', lancer); document.removeEventListener('visibilitychange', visible); window.clearInterval(t); };
}

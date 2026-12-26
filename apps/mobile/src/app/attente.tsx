import { CircleCheck, CloudOff, RefreshCw, TriangleAlert } from 'lucide-react-native';
import { useState, useSyncExternalStore } from 'react';
import { annoncer, Bouton, Carte, Confirmer, Erreur, Feuille, Fiche, Ligne, Page, Rond, T, Vide } from '../composants/kit';
import { rafraichir, useEnvoi } from '../lib/donnees';
import { abandonner, file, reessayer, synchroniser, type Saisie, type TypeSaisie } from '../lib/file';
import { fcfa, heure, jourRelatif } from '../lib/format';

const NOMS: Record<TypeSaisie, string> = { vente: 'Vente', depense: 'Dépense', tiers: 'Contact', stock_entree: 'Marchandise reçue', paiement_vente: 'Paiement reçu', paiement_facture: 'Paiement de facture', paiement_achat: 'Versement au fournisseur', tresorerie: "Mouvement d'argent", commande: 'Commande' };
const quand = (s: Saisie) => { const d = new Date(s.creeLe).toISOString(); return `${jourRelatif(d)}, ${heure(d)}`; };
function montant(s: Saisie): number {
  const p = s.payload as { montant?: number; quantite?: number; coutUnitaire?: number; lignes?: { quantite: number; prixUnitaire: number }[] };
  return p.montant ?? p.lignes?.reduce((t, l) => t + l.quantite * l.prixUnitaire, 0) ?? (p.quantite ?? 0) * (p.coutUnitaire ?? 0);
}
const quoi = (s: Saisie) => { const p = s.payload as { libelle?: string; nom?: string; lignes?: { designation: string }[] }; return p.libelle ?? p.nom ?? p.lignes?.map((l) => l.designation).join(', '); };

export default function Attente() {
  const l = useSyncExternalStore(file.suivre, file.lire, file.lire); const [ouverte, setOuverte] = useState<string | null>(null); const envoi = useEnvoi(); const s = l.find((x) => x.clientUuid === ouverte);
  const refusees = l.filter((x) => x.erreur); const attente = l.filter((x) => !x.erreur);
  const Rangee = (x: Saisie) => <Ligne key={x.clientUuid} avant={<Rond Icone={x.erreur ? TriangleAlert : CloudOff} ton={x.erreur ? 'rouge' : 'ambre'} />} titre={NOMS[x.type]} detail={x.erreur ?? [quoi(x), quand(x)].filter(Boolean).join(' · ')} droite={montant(x) > 0 && fcfa(montant(x))} onClick={() => setOuverte(x.clientUuid)} />;
  return (
    <Page>
      {!l.length && <Carte><Vide Icone={CircleCheck} titre="Tout est envoyé">Ce que tu saisis sans réseau attend ici, puis part tout seul.</Vide></Carte>}
      {refusees.length > 0 && <Carte nue titre="À revoir">{refusees.map(Rangee)}</Carte>}
      {attente.length > 0 && <><Carte nue titre="En attente du réseau">{attente.map(Rangee)}</Carte>
        <Bouton bloc ton="doux" Icone={RefreshCw} charge={envoi.charge} onClick={() => void envoi.lancer(async () => { const n = await synchroniser(); void rafraichir(); annoncer(n ? 'Envoyé' : 'Toujours pas de réseau', n ? 'ok' : 'alerte'); })}>Envoyer maintenant</Bouton></>}
      {s && <Detail s={s} fermer={() => setOuverte(null)} />}
    </Page>
  );
}
function Detail({ s, fermer }: { s: Saisie; fermer: () => void }) {
  const [jeter, setJeter] = useState(false); const envoi = useEnvoi(); const detail = quoi(s);
  return (
    <Feuille titre={NOMS[s.type]} detail={quand(s)} fermer={fermer} pied={<><Bouton bloc charge={envoi.charge} onClick={() => void envoi.lancer(async () => { const n = await reessayer(s); void rafraichir(); if (n) { annoncer('Envoyé'); fermer(); } })}>Réessayer</Bouton><Bouton bloc ton="texte" onClick={() => setJeter(true)}>Abandonner cette saisie</Bouton></>}>
      {s.erreur && <Erreur>{s.erreur}</Erreur>}
      <Fiche lignes={[detail && ['Quoi', <T key="q" s="fort">{detail}</T>], montant(s) > 0 && ['Montant', fcfa(montant(s))]]} />
      <T s="doux">{s.erreur ? 'Kombi n’a pas pu l’enregistrer. Corrige la cause puis réessaie, ou abandonne et refais la saisie.' : 'Elle partira toute seule au retour du réseau.'}</T>
      {jeter && <Confirmer titre="Abandonner cette saisie ?" bouton="Abandonner" fermer={() => setJeter(false)} faire={async () => { abandonner(s); fermer(); }}>Elle sera effacée de ce téléphone et n'entrera jamais dans tes comptes.</Confirmer>}
    </Feuille>
  );
}

import { router, useLocalSearchParams } from 'expo-router';
import { CircleCheck, FileText, HandCoins, MessageCircle, ShoppingCart, Truck } from 'lucide-react-native';
import { useState } from 'react';
import { listerDettesFournisseurs, listerFacturesImpayees, listerTiers, listerVentesACredit, type DetteFournisseur } from '../commun/api';
import { annoncer, Badge, Bouton, Carte, Chiffre, Chiffres, Erreur, Etat, Feuille, Fiche, Ligne, Onglets, Page, Rond, Vide } from '../composants/kit';
import { BoutonPhoto, BoutonPiece, envoyerPhoto } from '../composants/pieces';
import { Paiement } from '../composants/tiers';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees';
import { dateCourte, fcfa } from '../lib/format';
import { whatsApp } from '../lib/partage';
import { useEspace } from '../lib/session';

export default function Credits() {
  const { peut } = useEspace(); const p = useLocalSearchParams<{ vue?: string }>(); const [vue, setVue] = useState<'recevoir' | 'payer'>(p.vue === 'payer' ? 'payer' : 'recevoir'); const achats = peut('achat:read');
  return <Page>{achats && <Onglets label="Sens" value={vue} onChange={setVue} options={[{ value: 'recevoir', label: 'On me doit' }, { value: 'payer', label: 'Je dois' }]} />}{achats && vue === 'payer' ? <APayer /> : <ARecevoir />}</Page>;
}
interface Creance { type: 'paiement_vente' | 'paiement_facture'; cible: Record<string, string>; id: string; nom: string; quoi: string; reste: number; echeance: string | null; retard: boolean }
function ARecevoir() {
  const { id, peut, entreprise } = useEspace(); const ventes = useDonnees(id, 'ventes-credit', listerVentesACredit); const factures = useDonnees(peut('facture:read') && id, 'factures-impayees', listerFacturesImpayees); const tiers = useDonnees(peut('tiers:read') && id, 'tiers', listerTiers);
  const [choisi, setChoisi] = useState<Creance | null>(null); const [payer, setPayer] = useState(false); const fermer = () => { setChoisi(null); setPayer(false); };
  return <Etat d={ventes}>{(v) => {
    const l: Creance[] = [
      ...v.map((x) => ({ id: x.id, type: 'paiement_vente' as const, cible: { venteId: x.id }, nom: x.tiers_nom ?? 'Client', quoi: `Vente du ${dateCourte(x.date)}`, reste: x.total_ttc - x.regle, echeance: x.date_echeance, retard: x.enRetard })),
      ...(factures.data ?? []).map((x) => ({ id: x.id, type: 'paiement_facture' as const, cible: { factureId: x.id }, nom: x.tiers_nom ?? 'Client', quoi: `Facture ${x.numero}`, reste: x.montantDu, echeance: x.date_echeance, retard: x.enRetard })),
    ].sort((a, b) => Number(b.retard) - Number(a.retard) || (a.echeance ?? '9').localeCompare(b.echeance ?? '9'));
    if (!l.length) return <Carte><Vide Icone={CircleCheck} titre="Personne ne te doit rien">Les ventes à crédit et les factures impayées apparaîtront ici.</Vide></Carte>;
    const retard = l.filter((x) => x.retard); const c = choisi;
    return <>
      <Chiffres><Chiffre nom="Total à recevoir" valeur={fcfa(l.reduce((s, x) => s + x.reste, 0))} /><Chiffre nom="En retard" valeur={fcfa(retard.reduce((s, x) => s + x.reste, 0))} ton={retard.length > 0 && 'alerte'} /></Chiffres>
      <Carte nue>{l.map((x) => <Ligne key={x.type + x.id} avant={<Rond Icone={x.type === 'paiement_vente' ? ShoppingCart : FileText} ton={x.retard ? 'rouge' : 'gris'} />} titre={x.nom} detail={x.quoi} droite={fcfa(x.reste)} sousDroite={x.retard ? <Badge ton="alerte">Depuis le {dateCourte(x.echeance)}</Badge> : x.echeance && `avant le ${dateCourte(x.echeance)}`} onClick={() => setChoisi(x)} />)}</Carte>
      {c && <Feuille titre={c.nom} detail={c.quoi} fermer={fermer} pied={peut(c.type === 'paiement_vente' ? 'vente:create' : 'facture:manage') && <Bouton bloc Icone={HandCoins} onClick={() => setPayer(true)}>Il m'a payé</Bouton>}>
        <Fiche lignes={[['Reste à payer', fcfa(c.reste)], ['Date promise', dateCourte(c.echeance)]]} />
        <Bouton bloc ton="doux" Icone={MessageCircle} onClick={() => void whatsApp(tiers.data?.find((t) => t.nom === c.nom)?.telephone, `Bonjour ${c.nom}, sauf erreur de notre part il reste ${fcfa(c.reste)} à régler chez ${entreprise.raison_sociale}${c.echeance ? `, prévu le ${dateCourte(c.echeance)}` : ''}. Merci de nous dire quand vous pouvez passer.`)}>Relancer sur WhatsApp</Bouton>
        <Bouton bloc ton="texte" onClick={() => { fermer(); router.push(c.type === 'paiement_facture' ? `/factures?id=${c.id}` : `/ventes?id=${c.id}`); }}>Voir le détail</Bouton>
        {payer && <Paiement type={c.type} cible={c.cible} reste={c.reste} titre={c.nom} fermer={fermer} />}
      </Feuille>}
    </>;
  }}</Etat>;
}
function APayer() {
  const { id, peut } = useEspace(); const dettes = useDonnees(id, 'dettes', listerDettesFournisseurs); const [c, setC] = useState<DetteFournisseur | null>(null); const [payer, setPayer] = useState(false); const piece = useEnvoi(); const fermer = () => { setC(null); setPayer(false); }; const gere = peut('achat:manage');
  return <Etat d={dettes}>{(l) => !l.length ? <Carte><Vide Icone={CircleCheck} titre="Tu ne dois rien">Les marchandises prises à crédit apparaîtront ici.</Vide></Carte> : <>
    <Chiffres><Chiffre nom="Total à payer" valeur={fcfa(l.reduce((s, x) => s + x.total_ttc - x.regle, 0))} /><Chiffre nom="En retard" valeur={fcfa(l.filter((x) => x.enRetard).reduce((s, x) => s + x.total_ttc - x.regle, 0))} ton={l.some((x) => x.enRetard) && 'alerte'} /></Chiffres>
    <Carte nue>{l.map((x) => <Ligne key={x.id} avant={<Rond Icone={Truck} ton={x.enRetard ? 'rouge' : 'gris'} />} titre={x.tiers_nom ?? 'Fournisseur'} detail={`Achat du ${dateCourte(x.date)}`} droite={fcfa(x.total_ttc - x.regle)} sousDroite={x.enRetard ? <Badge ton="alerte">Depuis le {dateCourte(x.date_echeance)}</Badge> : x.date_echeance && `avant le ${dateCourte(x.date_echeance)}`} onClick={() => setC(x)} />)}</Carte>
    {c && <Feuille titre={c.tiers_nom ?? 'Fournisseur'} fermer={fermer} pied={gere && <Bouton bloc Icone={HandCoins} onClick={() => setPayer(true)}>Je l'ai payé</Bouton>}>
      <Fiche lignes={[['Montant', fcfa(c.total_ttc)], c.regle > 0 && ['Déjà payé', fcfa(c.regle)], ['Reste', fcfa(c.total_ttc - c.regle)], ['À payer avant le', dateCourte(c.date_echeance)]]} />
      {!!piece.erreur && <Erreur>{piece.erreur}</Erreur>}
      {c.piece_cle ? <BoutonPiece chemin={`/api/achats/${c.id}/piece`} nom={`Facture ${c.tiers_nom ?? ''}`.trim()} pdf={c.piece_cle.endsWith('.pdf')} texte="Voir la facture du fournisseur" />
        : gere && <BoutonPhoto texte="Joindre sa facture" charge={piece.charge} choisie={(uri) => void piece.lancer(async () => { await envoyerPhoto(id, `/api/achats/${c.id}/piece`, uri); annoncer('Facture jointe'); void rafraichir(); fermer(); })} />}
      {payer && <Paiement type="paiement_achat" cible={{ achatId: c.id }} reste={c.total_ttc - c.regle} titre={c.tiers_nom ?? 'Fournisseur'} fermer={fermer} />}
    </Feuille>}
  </>}</Etat>;
}

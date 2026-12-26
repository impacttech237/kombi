import { router } from 'expo-router';
import { Ban, FileText, MessageCircle, Printer } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { annulerVente, creerFactureDepuisVente, getVente } from '../commun/api';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees';
import { jourLocal } from '../lib/file';
import { dateCourte, fcfa, heure, jourRelatif, nombre, nomMoyen } from '../lib/format';
import { ouvrirPdf, partagerWhatsApp } from '../lib/partage';
import { useEspace } from '../lib/session';
import { annoncer, Bouton, Confirmer, Erreur, Etat, Feuille, Fiche, Ligne, Lignes, Statut } from './kit';
import { Paiement } from './tiers';

export function DetailVente({ venteId, fermer }: { venteId: string; fermer: () => void }) {
  const { id, peut, entreprise } = useEspace();
  const vente = useDonnees(id, `vente-${venteId}`, (e) => getVente(e, venteId));
  const [action, setAction] = useState<'annuler' | 'payer' | null>(null); const facture = useEnvoi();
  const v = vente.data; const du = v ? v.total_ttc - v.regle : 0;
  const credit = !!v && (v.statut === 'a_credit' || v.statut === 'payee_partiellement');
  return (
    <Feuille titre={v ? fcfa(v.total_ttc) : 'Vente'} detail={v && `${jourRelatif(v.date)}${heure(v.date) && `, ${heure(v.date)}`}`} fermer={fermer} pied={credit && peut('vente:create') && <Bouton bloc onClick={() => setAction('payer')}>Enregistrer un paiement</Bouton>}>
      <Etat d={vente}>{(d) => <>
        <Statut code={d.statut} retard={credit && !!d.date_echeance && d.date_echeance < jourLocal()} />
        <Lignes>{d.lignes.map((l, i) => <Ligne key={i} titre={l.designation} detail={`${nombre(l.quantite)} x ${fcfa(l.prix_unitaire)}`} droite={fcfa(l.montant_ht)} />)}</Lignes>
        <Fiche lignes={[d.tiers_nom && ['Client', d.tiers_nom], ['Paiement', nomMoyen(d.mode_paiement)], d.total_tva > 0 && ['TVA', fcfa(d.total_tva)], credit && ['Déjà payé', fcfa(d.regle)], credit && ['Reste à payer', fcfa(du)], credit && d.date_echeance && ['Date promise', dateCourte(d.date_echeance)]]} />
        {!!facture.erreur && <Erreur>{facture.erreur}</Erreur>}
        {d.statut !== 'annulee' && <View style={{ gap: 8 }}>
          <Bouton bloc ton="doux" Icone={MessageCircle} onClick={() => void partagerWhatsApp(id, 'vente', d.id, d.tiers_telephone, `Votre reçu de ${fcfa(d.total_ttc)} chez ${entreprise.raison_sociale} :`)}>Envoyer le reçu sur WhatsApp</Bouton>
          <Bouton bloc ton="doux" Icone={Printer} onClick={() => void ouvrirPdf(id, 'vente', d.id)}>Ouvrir le reçu</Bouton>
          {d.facture_id ? peut('facture:read') && <Bouton bloc ton="doux" Icone={FileText} onClick={() => { fermer(); router.push(`/factures?id=${d.facture_id}`); }}>Voir la facture</Bouton>
            : peut('facture:manage') && d.tiers_id && <Bouton bloc ton="doux" Icone={FileText} charge={facture.charge} onClick={() => void facture.lancer(async () => { const r = await creerFactureDepuisVente(id, d.id); annoncer(`Facture ${r.numero} créée`); void rafraichir(); })}>Faire une facture</Bouton>}
          {peut('vente:annuler') && !d.facture_id && <Bouton bloc ton="texte" Icone={Ban} onClick={() => setAction('annuler')}>Annuler cette vente</Bouton>}
        </View>}
      </>}</Etat>
      {action === 'annuler' && v && <Confirmer titre="Annuler cette vente ?" bouton="Annuler la vente" fermer={() => setAction(null)} faire={async () => { await annulerVente(id, v.id); annoncer('Vente annulée'); void rafraichir(); }}>
        {`Les articles reviennent en stock${v.regle > 0 || v.mode_paiement ? ` et ${fcfa(v.mode_paiement ? v.total_ttc : v.regle)} sont à rendre au client` : ''}. La trace reste dans le journal.`}</Confirmer>}
      {action === 'payer' && v && <Paiement type="paiement_vente" cible={{ venteId: v.id }} reste={du} titre={v.tiers_nom ?? 'Paiement'} fermer={() => setAction(null)} />}
    </Feuille>
  );
}

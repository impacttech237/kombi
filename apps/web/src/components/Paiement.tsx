/** Paiement reçu (vente, facture) ou versé (achat) : même geste, même formulaire, possible hors ligne. */
import { useState } from 'react';
import { toast } from 'sonner';
import { useEspace } from '../lib/espace.js';
import { rafraichir, useEnvoi } from '../lib/donnees.js';
import { fcfa } from '../lib/format.js';
import { jourLocal } from '../offline/db.js';
import { enregistrer } from '../offline/sync.js';
import { ChoixMoyen, Formulaire, Montant, Texte } from './kit.js';

export function Paiement({ type, cible, reste, titre, fermer }: {
  type: 'paiement_vente' | 'paiement_facture' | 'paiement_achat'; cible: Record<string, string>; reste: number; titre: string; fermer: () => void;
}) {
  const { id } = useEspace();
  const [montant, setMontant] = useState(String(reste));
  const [moyen, setMoyen] = useState('especes');
  const [date, setDate] = useState(jourLocal());
  const [uuid] = useState(() => crypto.randomUUID());
  const envoi = useEnvoi();
  const m = Number(montant);
  const verse = type === 'paiement_achat';
  return (
    <Formulaire titre={titre} detail={`Reste ${fcfa(reste)}`} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={!m || m > reste}
      bouton={m > 0 && m < reste ? `Enregistrer ${fcfa(m)}, reste ${fcfa(reste - m)}` : verse ? 'Enregistrer le versement' : 'Enregistrer le paiement'}
      valider={() => void envoi.lancer(async () => {
        const r = await enregistrer(id, type, { ...cible, montant: m, modePaiement: moyen, ...(date !== jourLocal() && { dateOperation: date }) }, uuid);
        toast.success(r ? (verse ? 'Versement enregistré' : 'Paiement enregistré') : 'Gardé sur cet appareil, envoi au retour du réseau');
        rafraichir(); fermer();
      })}>
      <Montant label={verse ? 'Montant versé' : 'Montant reçu'} value={montant} onChange={setMontant} aide={m > reste ? 'Plus que ce qui reste à payer' : undefined} />
      <ChoixMoyen value={moyen} onChange={setMoyen} />
      <Texte label="Date" type="date" value={date} max={jourLocal()} onChange={(v) => setDate(v || jourLocal())} />
    </Formulaire>
  );
}

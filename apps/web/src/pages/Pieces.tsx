import { useState } from 'react';
import { FileText, FolderOpen } from 'lucide-react';
import { toast } from 'sonner';
import { listerPiecesJustificatives, messageErreur, urlPiece } from '../lib/api.js';
import { useDonnees } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { contient, dateCourte, fcfa } from '../lib/format.js';
import { Carte, Etat, Ligne, Onglets, Page, Recherche, Rond, Vide } from '../components/kit.js';

const NOMS = { depense: 'Dépense', achat: 'Achat fournisseur', vente: 'Vente à crédit' };
export function Pieces() {
  const { id } = useEspace();
  const pieces = useDonnees(id, 'pieces', listerPiecesJustificatives);
  const [q, setQ] = useState(''); const [type, setType] = useState<'tous' | keyof typeof NOMS>('tous');
  return (
    <Page titre="Justificatifs" detail="Tous les reçus et factures joints, au même endroit">
      <Onglets label="Type" value={type} onChange={setType} options={[{ value: 'tous', label: 'Tous' }, { value: 'depense', label: 'Dépenses' }, { value: 'achat', label: 'Achats' }, { value: 'vente', label: 'Ventes' }]} />
      <Recherche value={q} onChange={setQ} placeholder="Libellé ou nom" />
      <Carte nue><Etat d={pieces}>{(l) => { const f = l.filter((p) => (type === 'tous' || p.type === type) && (!q || contient(`${p.libelle} ${p.tiers_nom ?? ''}`, q)));
        return f.length ? f.map((p) => <Ligne key={p.type + p.id} avant={<Rond Icone={FileText} ton="gris" />} titre={p.libelle} detail={`${NOMS[p.type]} · ${dateCourte(p.date)}`} droite={fcfa(p.montant)}
          onClick={() => { const o = window.open('', '_blank'); void urlPiece(p.type, id, p.id).then((u) => { if (o) o.location.href = u; }).catch((e) => { o?.close(); toast.error(messageErreur(e)); }); }} />)
          : <Vide Icone={FolderOpen} titre={l.length ? 'Aucun résultat' : 'Aucun justificatif'}>{!l.length && 'Prends en photo le reçu quand tu notes une dépense.'}</Vide>; }}</Etat></Carte>
    </Page>
  );
}

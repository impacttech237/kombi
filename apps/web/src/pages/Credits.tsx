import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CircleCheck, FileText, HandCoins, MessageCircle, Paperclip, ShoppingCart, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { listerDettesFournisseurs, listerFacturesImpayees, listerTiers, listerVentesACredit, messageErreur, televerserPieceAchat, urlPieceAchat, type DetteFournisseur } from '../lib/api.js';
import { rafraichir, useDonnees } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { dateCourte, fcfa, lienWhatsApp } from '../lib/format.js';
import { Paiement } from '../components/Paiement.js';
import { Badge, Bouton, Carte, Chiffre, Etat, Feuille, Fiche, Ligne, Onglets, Page, Rond, Vide } from '../components/kit.js';

export function Credits() {
  const { vue } = useParams();
  const { peut } = useEspace();
  const aller = useNavigate();
  const payer = vue === 'payer' && peut('achat:read');
  return (
    <Page titre="À recevoir, à payer">
      {peut('achat:read') && <Onglets label="Sens" value={payer ? 'payer' : 'recevoir'} onChange={(v) => aller(v === 'payer' ? '/credits/payer' : '/credits', { replace: true })} options={[{ value: 'recevoir', label: "On me doit" }, { value: 'payer', label: 'Je dois' }]} />}
      {payer ? <APayer /> : <ARecevoir />}
    </Page>
  );
}

interface Creance { cle: string; type: 'paiement_vente' | 'paiement_facture'; cible: Record<string, string>; id: string; nom: string; quoi: string; reste: number; echeance: string | null; retard: boolean }

function ARecevoir() {
  const { id, peut, entreprise } = useEspace();
  const aller = useNavigate();
  const ventes = useDonnees(id, 'ventes-credit', listerVentesACredit);
  const factures = useDonnees(peut('facture:read') && id, 'factures-impayees', listerFacturesImpayees);
  const tiers = useDonnees(peut('tiers:read') && id, 'tiers', listerTiers);
  const [choisi, setChoisi] = useState<Creance | null>(null);
  return <Etat d={ventes}>{(v) => {
    const l: Creance[] = [
      ...v.map((x) => ({ cle: `v${x.id}`, id: x.id, type: 'paiement_vente' as const, cible: { venteId: x.id }, nom: x.tiers_nom ?? 'Client', quoi: `Vente du ${dateCourte(x.date)}`, reste: x.total_ttc - x.regle, echeance: x.date_echeance, retard: x.enRetard })),
      ...(factures.data ?? []).map((x) => ({ cle: `f${x.id}`, id: x.id, type: 'paiement_facture' as const, cible: { factureId: x.id }, nom: x.tiers_nom ?? 'Client', quoi: `Facture ${x.numero}`, reste: x.montantDu, echeance: x.date_echeance, retard: x.enRetard })),
    ].sort((a, b) => Number(b.retard) - Number(a.retard) || (a.echeance ?? '9').localeCompare(b.echeance ?? '9'));
    const retard = l.filter((x) => x.retard);
    if (!l.length) return <Carte><Vide Icone={CircleCheck} titre="Personne ne te doit rien">Les ventes à crédit et les factures impayées apparaîtront ici.</Vide></Carte>;
    const tel = (nom: string) => tiers.data?.find((t) => t.nom === nom)?.telephone;
    return <>
      <div className="k-chiffres"><Chiffre nom="Total à recevoir" valeur={fcfa(l.reduce((s, x) => s + x.reste, 0))} /><Chiffre nom="En retard" valeur={fcfa(retard.reduce((s, x) => s + x.reste, 0))} ton={retard.length ? 'alerte' : undefined} /></div>
      <Carte nue>{l.map((x) => <Ligne key={x.cle} avant={<Rond Icone={x.type === 'paiement_vente' ? ShoppingCart : FileText} ton={x.retard ? 'rouge' : 'gris'} />} titre={x.nom} detail={x.quoi} droite={fcfa(x.reste)}
        sousDroite={x.retard ? <Badge ton="alerte">Depuis le {dateCourte(x.echeance)}</Badge> : x.echeance && `avant le ${dateCourte(x.echeance)}`} onClick={() => setChoisi(x)} />)}</Carte>
      {choisi && <Action c={choisi} fermer={() => setChoisi(null)} relancer={lienWhatsApp(tel(choisi.nom), `Bonjour ${choisi.nom}, sauf erreur de notre part il reste ${fcfa(choisi.reste)} à régler chez ${entreprise.raison_sociale}${choisi.echeance ? `, prévu le ${dateCourte(choisi.echeance)}` : ''}. Merci de nous dire quand vous pouvez passer.`)}
        voir={() => aller(choisi.type === 'paiement_facture' ? `/factures?id=${choisi.id}` : `/ventes?id=${choisi.id}`)} />}
    </>;
  }}</Etat>;
}

function Action({ c, relancer, voir, fermer }: { c: Creance; relancer: string; voir: () => void; fermer: () => void }) {
  const { peut } = useEspace();
  const [payer, setPayer] = useState(false);
  const peutPayer = peut(c.type === 'paiement_vente' ? 'vente:create' : 'facture:manage');
  if (payer) return <Paiement type={c.type} cible={c.cible} reste={c.reste} titre={c.nom} fermer={fermer} />;
  return (
    <Feuille titre={c.nom} detail={c.quoi} fermer={fermer} pied={peutPayer && <Bouton bloc Icone={HandCoins} onClick={() => setPayer(true)}>Il m'a payé</Bouton>}>
      <Fiche lignes={[['Reste à payer', fcfa(c.reste)], ['Date promise', dateCourte(c.echeance)]]} />
      <a className="k-bouton doux bloc" href={relancer} target="_blank" rel="noreferrer"><MessageCircle />Relancer sur WhatsApp</a>
      <Bouton bloc ton="texte" onClick={voir}>Voir le détail</Bouton>
    </Feuille>
  );
}

function APayer() {
  const { id, peut } = useEspace();
  const dettes = useDonnees(id, 'dettes', listerDettesFournisseurs);
  const [choisie, setChoisie] = useState<DetteFournisseur | null>(null); const [payer, setPayer] = useState(false);
  const champ = useRef<HTMLInputElement>(null);
  return <Etat d={dettes}>{(l) => !l.length ? <Carte><Vide Icone={CircleCheck} titre="Tu ne dois rien">Les marchandises prises à crédit apparaîtront ici.</Vide></Carte> : <>
    <div className="k-chiffres"><Chiffre nom="Total à payer" valeur={fcfa(l.reduce((s, x) => s + x.total_ttc - x.regle, 0))} /><Chiffre nom="En retard" valeur={fcfa(l.filter((x) => x.enRetard).reduce((s, x) => s + x.total_ttc - x.regle, 0))} ton={l.some((x) => x.enRetard) ? 'alerte' : undefined} /></div>
    <Carte nue>{l.map((x) => <Ligne key={x.id} avant={<Rond Icone={Truck} ton={x.enRetard ? 'rouge' : 'gris'} />} titre={x.tiers_nom ?? 'Fournisseur'} detail={`Achat du ${dateCourte(x.date)}`} droite={fcfa(x.total_ttc - x.regle)}
      sousDroite={x.enRetard ? <Badge ton="alerte">Depuis le {dateCourte(x.date_echeance)}</Badge> : x.date_echeance && `avant le ${dateCourte(x.date_echeance)}`} onClick={() => { setChoisie(x); setPayer(false); }} />)}</Carte>
    {choisie && !payer && <Feuille titre={choisie.tiers_nom ?? 'Fournisseur'} fermer={() => setChoisie(null)} pied={peut('achat:manage') && <Bouton bloc Icone={HandCoins} onClick={() => setPayer(true)}>Je l'ai payé</Bouton>}>
      <Fiche lignes={[['Montant', fcfa(choisie.total_ttc)], choisie.regle > 0 && ['Déjà payé', fcfa(choisie.regle)], ['Reste', fcfa(choisie.total_ttc - choisie.regle)], ['À payer avant le', dateCourte(choisie.date_echeance)]]} />
      <input ref={champ} hidden type="file" accept="image/*,application/pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) void televerserPieceAchat(id, choisie.id, f).then(() => { toast.success('Facture jointe'); rafraichir(); setChoisie(null); }).catch((er) => toast.error(messageErreur(er))); }} />
      {choisie.piece_cle ? <Bouton bloc ton="doux" Icone={FileText} onClick={() => { const o = window.open('', '_blank'); void urlPieceAchat(id, choisie.id).then((u) => { if (o) o.location.href = u; }).catch((er) => { o?.close(); toast.error(messageErreur(er)); }); }}>Voir la facture du fournisseur</Bouton>
        : peut('achat:manage') && <Bouton bloc ton="doux" Icone={Paperclip} onClick={() => champ.current?.click()}>Joindre sa facture</Bouton>}
    </Feuille>}
    {choisie && payer && <Paiement type="paiement_achat" cible={{ achatId: choisie.id }} reste={choisie.total_ttc - choisie.regle} titre={choisie.tiers_nom ?? 'Fournisseur'} fermer={() => setChoisie(null)} />}
  </>}</Etat>;
}

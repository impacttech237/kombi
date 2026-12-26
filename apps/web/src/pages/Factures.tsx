import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, FileCheck, FilePlus2, FileText, MessageCircle, Pencil, Plus, Send, Trash2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { TAUX_TVA_EFFECTIF } from '@kombi/fiscal';
import {
  convertirDevisEnFacture, creerAvoir, creerFacture, emettreFacture, getFacture, listerFactures, listerProduits, listerTiers, modifierBrouillon, supprimerBrouillon,
  type FactureDetail, type FactureResume,
} from '../lib/api.js';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees.js';
import { useEspace, useOuvert } from '../lib/espace.js';
import { contient, dateCourte, fcfa, nombre } from '../lib/format.js';
import { ouvrirPdf, partagerWhatsApp } from '../lib/partage.js';
import { jourLocal } from '../offline/db.js';
import { ChampTiers, type TiersChoisi } from '../components/ChoixTiers.js';
import { Paiement } from '../components/Paiement.js';
import { Bouton, Carte, Chiffre, ChoixMoyen, Confirmer, Entier, Erreur, Etat, Feuille, Fiche, Formulaire, Ligne, Montant, Onglets, Page, Recherche, Rond, Statut, Texte, Vide } from '../components/kit.js';

type Genre = 'facture' | 'devis';
type Vue = 'toutes' | 'encaisser' | 'brouillon' | 'devis' | 'avoir';
const NOMS: Record<string, string> = { facture: 'Facture', devis: 'Devis', avoir: 'Avoir' };
const due = (f: { type: string; statut: string; a_un_avoir?: number }) => f.type === 'facture' && ['envoyee', 'payee_partiellement', 'en_retard'].includes(f.statut) && !f.a_un_avoir;
/** Un devis ou un avoir envoyé n'est pas « à encaisser ». */
const EtatDoc = ({ f }: { f: { type: string; statut: string; enRetard?: boolean; a_un_avoir?: number; a_ete_converti?: number } }) =>
  f.type === 'devis' && f.statut === 'envoyee' ? <span className="k-badge">{f.a_ete_converti ? 'Accepté' : 'Envoyé'}</span>
    : f.type === 'avoir' ? <span className="k-badge">Avoir</span> : f.a_un_avoir ? <Statut code="annulee" /> : <Statut code={f.statut} retard={f.enRetard} />;

export function Factures() {
  const { id, peut } = useEspace();
  const factures = useDonnees(id, 'factures', listerFactures);
  const [vue, setVue] = useState<Vue>('toutes');
  const [q, setQ] = useState('');
  const [ouvert, setOuvert] = useOuvert('id');
  const [nouveau, setNouveau] = useOuvert('nouveau');
  const l = factures.data ?? [];
  const parVue = (v: Vue) => l.filter((f) => v === 'toutes' || (v === 'encaisser' ? due(f) : v === 'brouillon' ? f.statut === 'brouillon' : f.type === v));
  const visibles = parVue(vue).filter((f) => !q || contient(`${f.numero ?? ''} ${f.tiers_nom ?? ''}`, q));
  const dues = l.filter(due); const retard = dues.filter((f) => f.enRetard);
  return (
    <Page titre="Factures et devis" actions={peut('facture:manage') && <><Bouton ton="doux" Icone={FilePlus2} onClick={() => setNouveau('devis')}>Devis</Bouton><Bouton Icone={FilePlus2} onClick={() => setNouveau('facture')}>Facture</Bouton></>}>
      {dues.length > 0 && <div className="k-chiffres">
        <Chiffre nom="À encaisser" valeur={fcfa(dues.reduce((s, f) => s + f.montantDu, 0))} detail={`${dues.length} facture${dues.length > 1 ? 's' : ''}`} />
        <Chiffre nom="En retard" valeur={fcfa(retard.reduce((s, f) => s + f.montantDu, 0))} ton={retard.length ? 'alerte' : undefined} detail={`${retard.length} facture${retard.length > 1 ? 's' : ''}`} />
      </div>}
      <Onglets label="Filtrer" value={vue} onChange={setVue} options={[{ value: 'toutes', label: 'Toutes' }, { value: 'encaisser', label: 'À encaisser', nb: dues.length }, { value: 'brouillon', label: 'Brouillons', nb: parVue('brouillon').length }, { value: 'devis', label: 'Devis' }, { value: 'avoir', label: 'Avoirs' }]} />
      {l.length > 8 && <Recherche value={q} onChange={setQ} placeholder="Numéro ou client" />}
      <Carte nue><Etat d={factures}>{() => visibles.length === 0 ? <Vide Icone={FileText} titre={l.length ? 'Rien ici' : 'Aucune facture'} action={!l.length && peut('facture:manage') && <Bouton onClick={() => setNouveau('facture')}>Créer une facture</Bouton>}>{!l.length && 'Crée ta première facture et envoie-la sur WhatsApp.'}</Vide>
        : visibles.map((f: FactureResume) => <Ligne key={f.id} avant={<Rond Icone={f.type === 'devis' ? FileCheck : f.type === 'avoir' ? Undo2 : FileText} ton="gris" />} titre={f.tiers_nom ?? 'Client'}
          detail={[f.numero ?? NOMS[f.type], f.date_emission && dateCourte(f.date_emission)].filter(Boolean).join(' · ')} droite={fcfa(f.total_ttc)} sousDroite={<EtatDoc f={f} />} onClick={() => setOuvert(f.id)} />)}</Etat></Carte>
      {ouvert && <Detail key={ouvert} factureId={ouvert} resume={l.find((f) => f.id === ouvert)} fermer={() => setOuvert(null)} ouvrir={setOuvert} />}
      {(nouveau === 'facture' || nouveau === 'devis') && <Editeur genre={nouveau} fermer={() => setNouveau(null)} />}
    </Page>
  );
}

function Detail({ factureId, resume, fermer, ouvrir }: { factureId: string; resume?: FactureResume; fermer: () => void; ouvrir: (id: string) => void }) {
  const { id, peut, entreprise } = useEspace();
  const d = useDonnees(id, `facture-${factureId}`, (e) => getFacture(e, factureId));
  const [action, setAction] = useState<'emettre' | 'payer' | 'avoir' | 'supprimer' | 'modifier' | null>(null);
  const envoi = useEnvoi();
  const f = d.data;
  const gere = peut('facture:manage');
  const reste = f ? f.total_ttc - f.regle : 0;
  const payable = f && due(f) && !resume?.a_un_avoir && reste > 0;
  const retard = !!payable && !!f.date_echeance && f.date_echeance < jourLocal();
  const nom = f ? NOMS[f.type] ?? 'Document' : 'Facture';
  if (action === 'modifier' && f) return <Editeur genre={f.type as Genre} brouillon={f} fermer={() => setAction(null)} />;
  return (
    <Feuille large titre={f?.numero ?? `${nom} en brouillon`} detail={f?.tiers_nom} fermer={fermer} pied={gere && f && (
      f.statut === 'brouillon' ? <Bouton bloc Icone={Send} onClick={() => setAction('emettre')}>{f.type === 'devis' ? 'Valider le devis' : 'Valider la facture'}</Bouton>
        : payable ? <Bouton bloc onClick={() => setAction('payer')}>Enregistrer un paiement</Bouton>
        : f.type === 'devis' && !resume?.a_ete_converti ? <Bouton bloc Icone={FileCheck} charge={envoi.charge} onClick={() => void envoi.lancer(async () => { const r = await convertirDevisEnFacture(id, f.id); toast.success('Facture créée en brouillon'); rafraichir(); ouvrir(r.factureId); })}>Le client accepte : faire la facture</Bouton>
        : null)}>
      <Etat d={d}>{(x) => <>
        <div><EtatDoc f={{ ...x, enRetard: retard, a_un_avoir: resume?.a_un_avoir, a_ete_converti: resume?.a_ete_converti }} /></div>
        {envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}
        {x.statut !== 'brouillon' && <div className="k-rang">
          <Bouton petit ton="doux" Icone={MessageCircle} onClick={() => void partagerWhatsApp(id, 'facture', x.id, x.tiers_telephone, message(x, entreprise.raison_sociale, reste, retard))}>{payable ? (retard ? 'Relancer sur WhatsApp' : 'Envoyer sur WhatsApp') : 'WhatsApp'}</Bouton>
          <Bouton petit ton="doux" Icone={Eye} onClick={() => void ouvrirPdf(id, `/api/factures/${x.id}/pdf`)}>Ouvrir le PDF</Bouton>
        </div>}
        <div className="k-lignes" style={{ margin: '0 -12px' }}>{x.lignes.map((l, i) => <Ligne key={i} className="deux" titre={l.designation} detail={`${nombre(l.quantite)} x ${fcfa(l.prix_unitaire)}`} droite={fcfa(l.montant_ht)} />)}</div>
        <Fiche lignes={[
          x.total_tva > 0 && ['Total hors taxe', fcfa(x.total_ht)], x.total_tva > 0 && ['TVA', fcfa(x.total_tva)], ['Total', <b key="t" style={{ fontSize: 19 }}>{fcfa(x.total_ttc)}</b>],
          x.regle > 0 && ['Déjà payé', fcfa(x.regle)], payable && x.regle > 0 && ['Reste à payer', fcfa(reste)],
          x.date_emission && ['Date', dateCourte(x.date_emission)], x.date_echeance && [x.type === 'devis' ? "Valable jusqu'au" : 'À payer avant le', dateCourte(x.date_echeance)],
          x.avoir_de_numero && ['Annule la facture', <button key="a" className="k-lien" onClick={() => ouvrir(x.avoir_de_id!)}>{x.avoir_de_numero}</button>],
        ]} />
        {gere && x.statut === 'brouillon' && <div className="k-rang"><Bouton petit ton="doux" Icone={Pencil} onClick={() => setAction('modifier')}>Modifier</Bouton><Bouton petit ton="texte" Icone={Trash2} onClick={() => setAction('supprimer')}>Supprimer</Bouton></div>}
        {gere && x.type === 'facture' && x.statut !== 'brouillon' && !resume?.a_un_avoir && <Bouton ton="texte" Icone={Undo2} onClick={() => setAction('avoir')}>Annuler cette facture par un avoir</Bouton>}
      </>}</Etat>
      {f && action === 'emettre' && <Confirmer titre={`Valider ${f.type === 'devis' ? 'ce devis' : 'cette facture'} ?`} bouton="Valider" fermer={() => setAction(null)} faire={async () => { const r = await emettreFacture(id, f.id); toast.success(`${nom} ${r.numero}`); rafraichir(); }}>
        <p>{f.type === 'devis' ? 'Il reçoit un numéro et ne pourra plus être modifié.' : "Elle reçoit un numéro officiel, sort les articles du stock et ne pourra plus être modifiée. Une erreur se corrige par un avoir."}</p></Confirmer>}
      {f && action === 'supprimer' && <Confirmer titre="Supprimer ce brouillon ?" bouton="Supprimer" fermer={() => setAction(null)} faire={async () => { await supprimerBrouillon(id, f.id); fermer(); rafraichir(); }}><p>Il n'a pas encore de numéro : rien d'autre ne change.</p></Confirmer>}
      {f && action === 'payer' && <Paiement type="paiement_facture" cible={{ factureId: f.id }} reste={reste} titre={`Paiement ${f.numero}`} fermer={() => setAction(null)} />}
      {f && action === 'avoir' && <Avoir f={f} fermer={() => setAction(null)} fait={ouvrir} />}
    </Feuille>
  );
}
const message = (f: FactureDetail, chez: string, reste: number, retard: boolean) => `Bonjour${f.tiers_nom ? ` ${f.tiers_nom}` : ''}, ${f.type === 'devis' ? `voici votre devis ${f.numero} de ${fcfa(f.total_ttc)}`
  : retard ? `la facture ${f.numero} de ${chez} est arrivée à échéance le ${dateCourte(f.date_echeance)}. Il reste ${fcfa(reste)} à régler` : `voici votre ${NOMS[f.type]?.toLowerCase()} ${f.numero} de ${fcfa(f.total_ttc)}`}${retard ? '' : `, ${chez}`}.`;

function Avoir({ f, fermer, fait }: { f: FactureDetail; fermer: () => void; fait: (id: string) => void }) {
  const { id } = useEspace();
  const [rendre, setRendre] = useState<'oui' | 'non'>('oui'); const [moyen, setMoyen] = useState('especes');
  const envoi = useEnvoi();
  return (
    <Formulaire titre="Annuler par un avoir" detail={`${f.numero}, ${fcfa(f.total_ttc)}`} fermer={fermer} danger bouton="Créer l'avoir" charge={envoi.charge} erreur={envoi.erreur} valider={() => void envoi.lancer(async () => {
      const r = await creerAvoir(id, f.id, f.regle > 0 && rendre === 'oui' ? moyen : null); toast.success(`Avoir ${r.numero} créé`); rafraichir(); fait(r.avoirId);
    })}>
      <p className="k-doux">Un avoir annule la facture en entier et remet les articles en stock. Les deux documents restent dans tes comptes.</p>
      {f.regle > 0 && <>
        <Onglets label="Remboursement" value={rendre} onChange={setRendre} options={[{ value: 'oui', label: `Je rends ${fcfa(f.regle)}` }, { value: 'non', label: 'Plus tard' }]} />
        {rendre === 'oui' && <ChoixMoyen value={moyen} onChange={setMoyen} />}
      </>}
    </Formulaire>
  );
}

interface LigneEd { cle: string; designation: string; quantite: string; prix: string; produitId: string | null }
const ligneVide = (): LigneEd => ({ cle: crypto.randomUUID(), designation: '', quantite: '1', prix: '', produitId: null });

function Editeur({ genre, brouillon, fermer }: { genre: Genre; brouillon?: FactureDetail; fermer: () => void }) {
  const { id, entreprise } = useEspace();
  const [params] = useSearchParams();
  const tiers = useDonnees(id, 'tiers', listerTiers);
  const produits = useDonnees(entreprise.secteur !== 'service' && id, 'produits', listerProduits);
  const [client, setClient] = useState<TiersChoisi | null>(() => brouillon ? { id: brouillon.tiers_id, nom: brouillon.tiers_nom ?? '', telephone: brouillon.tiers_telephone } : tiers.data?.find((t) => t.id === params.get('client')) ?? null);
  const [lignes, setLignes] = useState<LigneEd[]>(() => brouillon?.lignes.map((l) => ({ cle: crypto.randomUUID(), designation: l.designation, quantite: String(l.quantite), prix: String(l.prix_unitaire), produitId: l.produit_id })) ?? [ligneVide()]);
  const [echeance, setEcheance] = useState(brouillon?.date_echeance ?? '');
  const [actif, setActif] = useState<string | null>(null);
  const [uuid] = useState(() => crypto.randomUUID());
  const envoi = useEnvoi();
  // Si la validation échoue après la création, un second essai corrige la facture déjà créée.
  const cree = useRef(brouillon?.id);
  const changer = (cle: string, x: Partial<LigneEd>) => setLignes((l) => l.map((a) => a.cle === cle ? { ...a, ...x } : a));
  const pretes = lignes.filter((l) => l.designation.trim() && Number(l.prix) > 0 && Number(l.quantite) > 0);
  const ht = pretes.reduce((s, l) => s + Number(l.prix) * Number(l.quantite), 0);
  const tva = entreprise.regime_fiscal !== 'igs' && entreprise.assujetti_tva ? Math.round(ht * TAUX_TVA_EFFECTIF) : 0;
  const incomplete = lignes.some((l) => (l.designation.trim() || l.prix) && !pretes.includes(l));
  const propose = useMemo(() => { const l = lignes.find((x) => x.cle === actif); return l && l.designation.length > 0 && !l.produitId ? (produits.data ?? []).filter((p) => contient(p.nom, l.designation)).slice(0, 4) : []; }, [lignes, actif, produits.data]);
  const valider = (emettre: boolean) => envoi.lancer(async () => {
    const data = { type: genre, tiersId: client!.id, dateEcheance: echeance || undefined, lignes: pretes.map((l) => ({ designation: l.designation.trim(), quantite: Number(l.quantite), prixUnitaire: Number(l.prix), produitId: l.produitId })) };
    let fid = cree.current;
    if (fid) await modifierBrouillon(id, fid, data); else fid = cree.current = (await creerFacture(id, { ...data, clientUuid: uuid })).factureId;
    if (emettre) toast.success(`${NOMS[genre]} ${(await emettreFacture(id, fid)).numero} prête à envoyer`); else toast.success('Brouillon enregistré');
    rafraichir(); fermer();
  });
  const bloque = !client || pretes.length === 0 || incomplete;
  return (
    <Feuille large titre={brouillon ? `Modifier le brouillon` : genre === 'devis' ? 'Nouveau devis' : 'Nouvelle facture'} fermer={fermer} pied={<>
      <div className="k-total"><span>Total{tva > 0 && <small className="k-doux" style={{ fontWeight: 400 }}> dont TVA {fcfa(tva)}</small>}</span><b>{fcfa(ht + tva)}</b></div>
      {envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}
      <div className="k-duo"><Bouton ton="doux" disabled={bloque} charge={envoi.charge} onClick={() => void valider(false)}>Garder en brouillon</Bouton><Bouton disabled={bloque} charge={envoi.charge} onClick={() => void valider(true)}>Valider</Bouton></div>
    </>}>
      <ChampTiers type="client" value={client} onChange={setClient} />
      <div className="k-pile" style={{ gap: 10 }}>
        <h3>{entreprise.secteur === 'service' ? 'Prestations' : 'Articles'}</h3>
        {lignes.map((l, i) => (
          <div key={l.cle} className="k-saisie">
            <div className="k-saisie-t"><b>Ligne {i + 1}</b>{lignes.length > 1 && <button className="k-ico" onClick={() => setLignes((x) => x.filter((a) => a.cle !== l.cle))} aria-label={`Supprimer la ligne ${i + 1}`}><Trash2 /></button>}</div>
            <Texte label="Désignation" value={l.designation} maxLength={120} onFocus={() => setActif(l.cle)} onChange={(v) => changer(l.cle, { designation: v, produitId: null })} autoComplete="off" />
            {actif === l.cle && propose.length > 0 && <div className="k-suggestions">{propose.map((p) => <button key={p.id} onClick={() => { changer(l.cle, { designation: p.nom, prix: String(p.prix_vente), produitId: p.id }); setActif(null); }}><span>{p.nom}</span><span className="k-num k-doux">{fcfa(p.prix_vente)}</span></button>)}</div>}
            <div className="k-duo"><Entier label="Quantité" value={l.quantite} onChange={(v) => changer(l.cle, { quantite: v })} /><Montant label={tva > 0 ? 'Prix hors taxe' : "Prix à l'unité"} value={l.prix} onChange={(v) => changer(l.cle, { prix: v })} /></div>
          </div>
        ))}
        <Bouton ton="doux" Icone={Plus} onClick={() => setLignes((l) => [...l, ligneVide()])}>Ajouter une ligne</Bouton>
      </div>
      <Texte label={genre === 'devis' ? "Valable jusqu'au" : 'À payer avant le'} type="date" min={jourLocal()} value={echeance} onChange={setEcheance} aide={genre === 'facture' ? "Kombi te préviendra si la date passe sans paiement" : undefined} />
    </Feuille>
  );
}

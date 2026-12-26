import { useMemo, useRef, useState } from 'react';
import { Ban, Camera, FileText, Paperclip, Plus, Repeat, ScrollText } from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORIES_DEPENSE } from '@kombi/shared';
import { TAUX_TVA_EFFECTIF } from '@kombi/fiscal';
import {
  analyserDepenses, annulerDepense, chargesAPayer, listerDepenses, messageErreur, supprimerPieceDepense, televerserPieceDepense, urlPieceDepense, type ChargeAPayer, type Depense,
} from '../lib/api.js';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees.js';
import { useEspace, useOuvert } from '../lib/espace.js';
import { contient, dateCourte, fcfa, jourRelatif, nomMoyen, parGroupe } from '../lib/format.js';
import { jourLocal } from '../offline/db.js';
import { enregistrer } from '../offline/sync.js';
import { ChampTiers, type TiersChoisi } from '../components/ChoixTiers.js';
import { Barres, Classement } from '../components/graphiques.js';
import { Badge, Bascule, Bouton, Carte, Chiffre, ChoixMoyen, Etat, Feuille, Fiche, Formulaire, Ligne, Liste, Montant, Onglets, Page, Recherche, Rond, Texte, Vide } from '../components/kit.js';

const nomCat = (c: string) => CATEGORIES_DEPENSE.find((x) => x.code === c)?.label ?? c;

export function Depenses() {
  const { id, peut } = useEspace();
  const depenses = useDonnees(id, 'depenses', listerDepenses);
  const aPayer = useDonnees(id, 'charges-a-payer', chargesAPayer);
  const [vue, setVue] = useState<'liste' | 'analyse'>('liste');
  const [q, setQ] = useState(''); const [cat, setCat] = useState('');
  const [ouvert, setOuvert] = useOuvert('id');
  const [nouveau, setNouveau] = useOuvert('nouveau');
  const [modele, setModele] = useState<ChargeAPayer | null>(null);
  const l = depenses.data ?? [];
  const mois = jourLocal().slice(0, 7);
  const filtrees = l.filter((d) => (!cat || d.categorie === cat) && (!q || contient(`${d.libelle} ${d.tiers_nom ?? ''}`, q)));
  const groupes = useMemo(() => parGroupe(filtrees.slice(0, 200), (d) => d.date.slice(0, 10)), [filtrees]);
  const choisie = l.find((d) => d.id === ouvert);
  return (
    <Page titre="Dépenses" detail={l.length > 0 && `${fcfa(l.filter((d) => d.date.startsWith(mois)).reduce((s, d) => s + d.montant, 0))} ce mois-ci`}
      actions={peut('depense:manage') && <Bouton Icone={Plus} onClick={() => setNouveau('1')}>Nouvelle dépense</Bouton>}>
      <Onglets label="Affichage" value={vue} onChange={setVue} options={[{ value: 'liste', label: 'Dépenses' }, { value: 'analyse', label: 'Où part mon argent' }]} />
      {vue === 'analyse' ? <Analyse ouvrir={(c) => { setCat(c); setVue('liste'); }} /> : <>
        {(aPayer.data?.length ?? 0) > 0 && peut('depense:manage') && <Carte nue titre="À payer ce mois-ci">{aPayer.data!.map((c) => (
          <Ligne key={c.categorie + c.libelle} avant={<Rond Icone={Repeat} ton="ambre" />} titre={c.libelle} detail={`Payé la dernière fois le ${dateCourte(c.dernierPaiement)}`} droite={fcfa(c.montant)} sousDroite={<span className="k-lien">Payer</span>} onClick={() => setModele(c)} />
        ))}</Carte>}
        <div className="k-rang">{l.length > 8 && <Recherche value={q} onChange={setQ} placeholder="Libellé ou fournisseur" />}
          {cat && <Bouton petit ton="doux" onClick={() => setCat('')}>{nomCat(cat)} : tout afficher</Bouton>}</div>
        <Carte nue><Etat d={depenses}>{() => filtrees.length === 0 ? <Vide Icone={ScrollText} titre={l.length ? 'Aucune dépense trouvée' : 'Aucune dépense'}>{!l.length && 'Loyer, transport, électricité : note tout ce qui sort pour connaître ton vrai bénéfice.'}</Vide>
          : groupes.map(([j, d]) => <div key={j}><div className="k-jour"><span>{jourRelatif(j)}</span><span className="k-num">{fcfa(d.reduce((s, x) => s + x.montant, 0))}</span></div>
            {d.map((x) => <Ligne key={x.id} avant={<Rond Icone={x.recurrente ? Repeat : ScrollText} ton="gris" />} titre={x.libelle} detail={[nomCat(x.categorie), nomMoyen(x.mode_paiement)].join(' · ')} droite={fcfa(x.montant)} sousDroite={x.piece_cle && <Paperclip aria-label="Justificatif joint" style={{ width: 15, height: 15 }} />} onClick={() => setOuvert(x.id)} />)}</div>)}</Etat></Carte>
      </>}
      {choisie && <Detail d={choisie} fermer={() => setOuvert(null)} />}
      {(nouveau || modele) && <Nouvelle modele={modele} fermer={() => { if (modele) setModele(null); else setNouveau(null); }} />}
    </Page>
  );
}

function Analyse({ ouvrir }: { ouvrir: (categorie: string) => void }) {
  const { id } = useEspace();
  const a = useDonnees(id, 'analyse-depenses', (e) => analyserDepenses(e));
  return <Etat d={a}>{(x) => <>
    <div className="k-chiffres">
      <Chiffre nom="Ce mois-ci" valeur={fcfa(x.total)} />
      {x.budget?.plafondDepenses != null && <Chiffre nom="Budget du mois" valeur={fcfa(x.budget.plafondDepenses)} ton={(x.budget.ecart ?? 0) > 0 ? 'alerte' : 'ok'} detail={(x.budget.ecart ?? 0) > 0 ? `dépassé de ${fcfa(x.budget.ecart!)}` : `reste ${fcfa(-(x.budget.ecart ?? 0))}`} />}
      <Chiffre nom="Sans justificatif" valeur={x.sansJustificatif.length} ton={x.sansJustificatif.length ? 'attente' : undefined} />
    </div>
    <div className="k-grille k-g2">
      <Carte titre="Par poste">{x.parCategorie.length ? <Classement ouvrir={ouvrir} data={x.parCategorie.map((c) => ({ cle: c.categorie, nom: c.libelle, valeur: c.total }))} /> : <Vide titre="Rien ce mois-ci" />}</Carte>
      <Carte titre="Mois par mois"><Barres nom="Dépenses" accent={x.evolutionMensuelle.length - 1} data={x.evolutionMensuelle.map((m) => ({ label: m.moisLabel, valeur: m.total }))} repere={x.budget?.plafondDepenses ? { valeur: x.budget.plafondDepenses, label: 'Budget' } : undefined} /></Carte>
      {x.postesEnHausse.length > 0 && <Carte nue titre="En hausse">{x.postesEnHausse.map((p) => <Ligne key={p.categorie} titre={p.libelle} detail={`${fcfa(p.moisPrecedent)} le mois dernier`} droite={fcfa(p.moisCourant)} sousDroite={<span className="k-rouge">+{fcfa(p.deltaMontant)}</span>} />)}</Carte>}
      {x.inhabituelles.length > 0 && <Carte nue titre="Inhabituel">{x.inhabituelles.map((p) => <Ligne key={p.categorie} titre={p.libelle} detail={`${fcfa(p.moyenneHistorique)} en temps normal`} droite={fcfa(p.total)} />)}</Carte>}
      {x.topFournisseurs.length > 0 && <Carte nue titre="À qui tu paies le plus">{x.topFournisseurs.map((f) => <Ligne key={f.nom} titre={f.nom} detail={`${f.nb} dépense${f.nb > 1 ? 's' : ''}`} droite={fcfa(f.total)} />)}</Carte>}
      {x.parAgence.length > 1 && <Carte titre="Par point de vente"><Classement data={x.parAgence.map((c) => ({ cle: c.agence, nom: c.agence, valeur: c.total }))} /></Carte>}
    </div>
  </>}</Etat>;
}

/** Réduit une photo avant envoi : 1600 px et JPEG suffisent à lire un reçu, pour dix fois moins de données. */
async function alleger(f: File): Promise<File> {
  if (!f.type.startsWith('image/')) return f;
  const image = await createImageBitmap(f).catch(() => null);
  if (!image) return f;
  const e = Math.min(1, 1600 / Math.max(image.width, image.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * e), height: Math.round(image.height * e) });
  c.getContext('2d')!.drawImage(image, 0, 0, c.width, c.height);
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.8));
  return b && b.size < f.size ? new File([b], 'recu.jpg', { type: 'image/jpeg' }) : f;
}

/** Lit le total d'un reçu : le plus grand nombre d'une ligne « total », sinon rien. La personne vérifie toujours. */
function montantLu(texte: string): number | null {
  const nombres = (l: string) => [...l.matchAll(/\d{1,3}(?:[ .,\u202f\u00a0]\d{3})+|\d{3,9}/g)].map((m) => Number(m[0].replace(/\D/g, ''))).filter((n) => n >= 100 && n < 1e9);
  const totaux = texte.split('\n').filter((l) => /total|net\s*[aà]\s*payer|montant/i.test(l) && !/sous/i.test(l)).flatMap(nombres);
  return totaux.length ? Math.max(...totaux) : null;
}

function Nouvelle({ modele, fermer }: { modele: ChargeAPayer | null; fermer: () => void }) {
  const { id, entreprise } = useEspace();
  const [categorie, setCategorie] = useState(modele?.categorie ?? 'autre'); const [libelle, setLibelle] = useState(modele?.libelle ?? '');
  const [montant, setMontant] = useState(modele ? String(modele.montant) : ''); const [moyen, setMoyen] = useState(modele?.modePaiement ?? 'especes');
  const [fixe, setFixe] = useState(!!modele); const [date, setDate] = useState(jourLocal()); const [agence, setAgence] = useState('');
  const [tiers, setTiers] = useState<TiersChoisi | null>(modele?.tiersId ? { id: modele.tiersId, nom: modele.tiersNom ?? '', telephone: null } : null);
  const [tva, setTva] = useState(false); const [plus, setPlus] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null); const [lecture, setLecture] = useState(''); const [uuid] = useState(() => crypto.randomUUID());
  const champ = useRef<HTMLInputElement>(null);
  const envoi = useEnvoi();
  async function choisir(f: File | undefined) {
    if (!f) return;
    const p = await alleger(f); setPhoto(p);
    if (!p.type.startsWith('image/') || montant) return;
    setLecture('Lecture du montant…');
    try {
      const { recognize } = await import('tesseract.js');
      const n = montantLu((await recognize(p, 'fra')).data.text);
      if (n) { setMontant(String(n)); setLecture(`Montant lu : ${fcfa(n)}. Vérifie-le.`); } else setLecture('Montant non trouvé, écris-le.');
    } catch { setLecture('Lecture impossible, écris le montant.'); }
  }
  return (
    <Formulaire titre={modele ? `Payer : ${modele.libelle}` : 'Nouvelle dépense'} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={!Number(montant)} bouton={Number(montant) ? `Enregistrer ${fcfa(Number(montant))}` : 'Enregistrer'} valider={() => void envoi.lancer(async () => {
      const r = await enregistrer<{ depenseId: string }>(id, 'depense', { categorie, libelle: libelle.trim() || nomCat(categorie), montant: Number(montant), modePaiement: moyen, recurrente: fixe, agence: agence.trim() || null, tiersId: tiers?.id ?? null, tauxTva: tva ? TAUX_TVA_EFFECTIF : 0, ...(date !== jourLocal() && { dateOperation: date }) }, uuid);
      if (photo) { if (r?.depenseId) await televerserPieceDepense(id, r.depenseId, photo).catch((e) => toast.error(`Dépense enregistrée, mais pas la photo : ${messageErreur(e)}`)); else toast('Ajoute la photo quand le réseau sera revenu'); }
      toast.success(r ? 'Dépense enregistrée' : 'Gardée sur cet appareil, envoi au retour du réseau'); rafraichir(); fermer();
    })}>
      <Montant label="Montant" value={montant} onChange={setMontant} autoFocus={!modele} />
      <Liste label="Pour quoi ?" value={categorie} onChange={setCategorie} options={CATEGORIES_DEPENSE.map((c) => ({ value: c.code, label: c.label }))} />
      <Texte label="Précision" value={libelle} onChange={setLibelle} maxLength={160} aide="Facultatif" />
      <ChoixMoyen value={moyen} onChange={setMoyen} />
      <input ref={champ} type="file" accept="image/*,application/pdf" hidden onChange={(e) => void choisir(e.target.files?.[0])} />
      <Bouton ton="doux" Icone={photo ? Paperclip : Camera} onClick={() => champ.current?.click()}>{photo ? 'Reçu joint, changer' : 'Joindre le reçu'}</Bouton>
      {lecture && <p className="k-doux" role="status">{lecture}</p>}
      <Bascule label="Revient chaque mois" detail="Kombi te la rappellera" value={fixe} onChange={setFixe} />
      {!plus ? <Bouton ton="texte" onClick={() => setPlus(true)}>Date, fournisseur, point de vente</Bouton> : <>
        <Texte label="Date" type="date" value={date} max={jourLocal()} onChange={(v) => setDate(v || jourLocal())} />
        <ChampTiers type="fournisseur" value={tiers} onChange={setTiers} facultatif />
        <Texte label="Point de vente" value={agence} onChange={setAgence} maxLength={80} aide="Si tu en as plusieurs" />
        {entreprise.regime_fiscal !== 'igs' && !!entreprise.assujetti_tva && <Bascule label="TVA récupérable de 19,25 %" detail="Seulement avec une facture qui la mentionne" value={tva} onChange={setTva} />}
      </>}
    </Formulaire>
  );
}

function Detail({ d, fermer }: { d: Depense; fermer: () => void }) {
  const { id, peut } = useEspace();
  const [annuler, setAnnuler] = useState(false); const [motif, setMotif] = useState('');
  const champ = useRef<HTMLInputElement>(null);
  const piece = useEnvoi(); const retrait = useEnvoi();
  const gere = peut('depense:manage');
  return (
    <Feuille titre={fcfa(d.montant)} detail={d.libelle} fermer={fermer}>
      <Fiche lignes={[['Poste', nomCat(d.categorie)], ['Date', dateCourte(d.date)], ['Payé par', nomMoyen(d.mode_paiement)], d.tiers_nom && ['Fournisseur', d.tiers_nom], d.agence && ['Point de vente', d.agence], !!d.recurrente && ['Fréquence', <Badge key="b">Chaque mois</Badge>]]} />
      {piece.erreur && <p className="k-erreur">{piece.erreur}</p>}
      <input ref={champ} type="file" accept="image/*,application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void piece.lancer(async () => { await televerserPieceDepense(id, d.id, await alleger(f)); toast.success('Justificatif joint'); rafraichir(); }); }} />
      {d.piece_cle ? <div className="k-rang">
        <Bouton ton="doux" Icone={FileText} onClick={() => { const o = window.open('', '_blank'); void urlPieceDepense(id, d.id).then((u) => { if (o) o.location.href = u; }).catch((e) => { o?.close(); toast.error(messageErreur(e)); }); }}>Voir le justificatif</Bouton>
        {gere && <Bouton ton="texte" charge={piece.charge} onClick={() => void piece.lancer(async () => { await supprimerPieceDepense(id, d.id); rafraichir(); })}>Retirer</Bouton>}
      </div> : gere && <Bouton bloc ton="doux" Icone={Camera} charge={piece.charge} onClick={() => champ.current?.click()}>Joindre le reçu</Bouton>}
      {gere && <Bouton ton="texte" Icone={Ban} onClick={() => setAnnuler(true)}>Annuler cette dépense</Bouton>}
      {annuler && <Formulaire titre="Annuler cette dépense ?" danger fermer={() => setAnnuler(false)} bouton="Annuler la dépense" charge={retrait.charge} erreur={retrait.erreur} valider={() => void retrait.lancer(async () => { await annulerDepense(id, d.id, motif.trim()); toast.success('Dépense annulée'); rafraichir(); fermer(); })}>
        <p className="k-doux">{fcfa(d.montant)} reviennent sur le compte utilisé. La trace reste dans le journal.</p>
        <Texte label="Raison" value={motif} onChange={setMotif} maxLength={160} aide="Facultatif" />
      </Formulaire>}
    </Feuille>
  );
}

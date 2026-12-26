import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Archive, CalendarOff, Camera, Check, ClipboardList, Copy, FilePen, FileText, HandCoins, MessageCircle, Plus, Send, Trash2, Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORIES_DEPENSE } from '@kombi/shared';
import {
  archiverCommande, changerStatutCommande, changerStatutTache, creerFactureOperation, dupliquerCommande, listerCommandes, listerEquipeOperations, messageErreur, modifierCommande,
  payerEcheanceOperation, supprimerCoutOperation, supprimerDisponibiliteEquipe, supprimerPieceOperationMultiple, supprimerTacheOperation, urlPieceOperationMultiple,
  type Commande, type EcheanceOperation, type TacheOperation,
} from '../lib/api.js';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees.js';
import { useEspace, useOuvert } from '../lib/espace.js';
import { contient, dateCourte, fcfa, heure, jourRelatif, lienWhatsApp, pluriel } from '../lib/format.js';
import { authClient } from '../lib/auth.js';
import { jourLocal } from '../offline/db.js';
import { enregistrer } from '../offline/sync.js';
import { ChampTiers, type TiersChoisi } from '../components/ChoixTiers.js';
import { Badge, Bouton, Carte, Champ, ChoixMoyen, Confirmer, Erreur, Etat, Feuille, Fiche, Formulaire, Ligne, Liste, Montant, Onglets, Page, Pastille, Recherche, Rond, Texte, Vide } from '../components/kit.js';

type Donnees = Awaited<ReturnType<typeof listerCommandes>>;
type Ton = 'ok' | 'attente' | 'alerte' | 'neutre';
const ETAPES: { code: string; nom: string; ton: Ton }[] = [
  { code: 'en_attente', nom: 'À préparer', ton: 'neutre' }, { code: 'en_cours', nom: 'En cours', ton: 'attente' }, { code: 'controle', nom: 'À vérifier', ton: 'attente' },
  { code: 'prete', nom: 'Prête', ton: 'ok' }, { code: 'livree', nom: 'Livrée', ton: 'ok' }, { code: 'bloquee', nom: 'Bloquée', ton: 'alerte' }, { code: 'annulee', nom: 'Annulée', ton: 'neutre' },
];
const etape = (c: string) => ETAPES.find((e) => e.code === c) ?? ETAPES[0]!;
const finie = (c: Commande) => c.statut === 'livree' || c.statut === 'annulee';
const enRetard = (c: Commande) => !finie(c) && !!c.date_prevue && c.date_prevue.slice(0, 10) < jourLocal();
const MODELES = [
  { value: '', label: 'Aucune, je les ajouterai', taches: [] as string[] },
  { value: 'livraison', label: 'Livraison', taches: ['Préparer la commande', 'Livrer au client', 'Joindre la preuve de livraison'] },
  { value: 'service', label: 'Prestation de service', taches: ['Valider la demande avec le client', 'Réaliser la prestation', 'Faire valider par le client'] },
  { value: 'couture', label: 'Atelier, confection', taches: ['Prendre les mesures', 'Sortir ou acheter les matières', 'Couper et assembler', "Faire l'essayage et les retouches", 'Livrer'] },
];
/** Avances encaissées, remboursements déduits. */
const recu = (c: Commande) => c.encaissements_echeancier - c.remboursements_echeancier;
const gerer = async (f: () => Promise<unknown>, message?: string) => { try { await f(); if (message) toast.success(message); rafraichir(); } catch (e) { toast.error(messageErreur(e)); } };

type Vue = 'encours' | 'tableau' | 'taches' | 'equipe' | 'finies';
export function Operations() {
  const { id, peut } = useEspace();
  const moi = authClient.useSession().data?.user.id;
  const d = useDonnees(id, 'commandes', listerCommandes);
  const [vue, setVue] = useState<Vue>('encours'); const [q, setQ] = useState('');
  const [ouverte, setOuverte] = useOuvert('id'); const [nouveau, setNouveau] = useOuvert('nouveau');
  const gere = peut('commande:manage');
  return (
    <Page large={vue === 'tableau'} titre="Commandes" actions={gere && <Bouton Icone={Plus} onClick={() => setNouveau('1')}>Nouvelle commande</Bouton>}>
      <Onglets label="Affichage" value={vue} onChange={setVue} options={[{ value: 'encours', label: 'En cours' }, { value: 'tableau', label: 'Tableau' }, { value: 'taches', label: 'Mes tâches' }, { value: 'equipe', label: 'Équipe' }, { value: 'finies', label: 'Terminées' }]} />
      <Etat d={d}>{(x) => {
        const actives = x.commandes.filter((c) => !c.archivee && !finie(c));
        const choisie = x.commandes.find((c) => c.id === ouverte);
        const trouvees = (l: Commande[]) => q ? l.filter((c) => contient(`${c.libelle} ${c.tiers_nom ?? ''} ${c.reference ?? ''}`, q)) : l;
        return <>
          {vue !== 'taches' && vue !== 'equipe' && x.commandes.length > 6 && <Recherche value={q} onChange={setQ} placeholder="Commande ou client" />}
          {vue === 'encours' && <Liste1 l={trouvees(actives)} ouvrir={setOuverte} vide={<Vide Icone={ClipboardList} titre={q ? 'Aucun résultat' : 'Aucune commande en cours'} action={gere && !q && <Bouton onClick={() => setNouveau('1')}>Nouvelle commande</Bouton>}>{!q && 'Note ce que tes clients attendent, avec la date et qui s’en occupe.'}</Vide>} />}
          {vue === 'finies' && <Liste1 l={trouvees(x.commandes.filter((c) => c.archivee || finie(c)))} ouvrir={setOuverte} vide={<Vide Icone={Check} titre="Rien ici pour le moment" />} />}
          {vue === 'tableau' && <Tableau l={trouvees(x.commandes.filter((c) => !c.archivee && c.statut !== 'annulee'))} ouvrir={setOuverte} gere={gere} />}
          {vue === 'taches' && <MesTaches x={x} moi={moi} ouvrir={setOuverte} gere={gere} />}
          {vue === 'equipe' && <Equipe x={x} />}
          {choisie && <Detail c={choisie} x={x} fermer={() => setOuverte(null)} ouvrir={setOuverte} />}
        </>;
      }}</Etat>
      {nouveau && <Edition fermer={() => setNouveau(null)} />}
    </Page>
  );
}

function Liste1({ l, ouvrir, vide }: { l: Commande[]; ouvrir: (id: string) => void; vide: React.ReactNode }) {
  const tri = [...l].sort((a, b) => (a.date_prevue ?? '9').localeCompare(b.date_prevue ?? '9'));
  return <Carte nue>{tri.length ? tri.map((c) => (
    <Ligne key={c.id} avant={<Rond Icone={ClipboardList} ton={enRetard(c) || c.statut === 'bloquee' ? 'rouge' : 'gris'} />} titre={c.libelle}
      detail={[c.tiers_nom, c.nb_taches > 0 && `${c.nb_taches_terminees} tâche${c.nb_taches_terminees > 1 ? 's' : ''} sur ${c.nb_taches}`].filter(Boolean).join(' · ')}
      droite={c.montant ? fcfa(c.montant) : undefined} sousDroite={enRetard(c) ? <Badge ton="alerte">Prévue le {dateCourte(c.date_prevue)}</Badge> : <><Badge ton={etape(c.statut).ton}>{etape(c.statut).nom}</Badge>{!finie(c) && c.date_prevue && ` ${jourRelatif(c.date_prevue)}`}</>} onClick={() => ouvrir(c.id)} />
  )) : vide}</Carte>;
}

/** Glisser une carte change son étape sur ordinateur ; au doigt, on ouvre la commande. */
function Tableau({ l, ouvrir, gere }: { l: Commande[]; ouvrir: (id: string) => void; gere: boolean }) {
  const { id } = useEspace();
  const [survol, setSurvol] = useState('');
  return <div className="k-colonnes">{ETAPES.filter((e) => e.code !== 'annulee').map((e) => {
    const cartes = l.filter((c) => c.statut === e.code).slice(0, 30);
    if (e.code === 'bloquee' && !cartes.length) return null;
    return <section key={e.code} className={survol === e.code ? 'survol' : ''} onDragOver={(ev) => { if (gere) { ev.preventDefault(); setSurvol(e.code); } }} onDragLeave={() => setSurvol('')}
      onDrop={(ev) => { ev.preventDefault(); setSurvol(''); const cid = ev.dataTransfer.getData('text/plain'); const c = l.find((x) => x.id === cid); if (c && c.statut !== e.code) void gerer(() => changerStatutCommande(id, cid, e.code)); }}>
      <h2>{e.nom}<span>{cartes.length}</span></h2>
      {cartes.map((c) => <button key={c.id} draggable={gere} onDragStart={(ev) => ev.dataTransfer.setData('text/plain', c.id)} onClick={() => ouvrir(c.id)}>
        <b>{c.libelle}</b>{c.tiers_nom && <small>{c.tiers_nom}</small>}
        <span>{c.montant ? <small className="k-num">{fcfa(c.montant)}</small> : <small />}{c.date_prevue && <small className={enRetard(c) ? 'k-rouge' : ''}>{dateCourte(c.date_prevue)}</small>}</span>
      </button>)}
    </section>;
  })}</div>;
}

function Tache({ t, gere, commande, ouvrir, supprimer }: { t: TacheOperation; gere: boolean; commande?: string; ouvrir?: () => void; supprimer?: () => void }) {
  const { id } = useEspace();
  const faite = t.statut === 'terminee';
  const retard = !faite && !!t.date_echeance && t.date_echeance.slice(0, 10) < jourLocal();
  return <div className="k-tache">
    <button className={`k-coche${faite ? ' faite' : ''}`} role="checkbox" aria-checked={faite} aria-label={t.titre} disabled={!gere} onClick={() => void gerer(() => changerStatutTache(id, t.id, faite ? 'a_faire' : 'terminee'))}>{faite && <Check />}</button>
    <button className="k-tache-t" disabled={!ouvrir} onClick={ouvrir}><b className={faite ? 'barre' : ''}>{t.titre}</b>
      <small>{[commande, t.assignes_noms ?? t.responsable_nom].filter(Boolean).join(' · ')}{t.date_echeance && <span className={retard ? 'k-rouge' : ''}> {jourRelatif(t.date_echeance)}</span>}</small></button>
    {supprimer && <button className="k-ico" aria-label={`Supprimer ${t.titre}`} onClick={supprimer}><Trash2 /></button>}
  </div>;
}

function MesTaches({ x, moi, ouvrir, gere }: { x: Donnees; moi?: string; ouvrir: (id: string) => void; gere: boolean }) {
  const [toutes, setToutes] = useState(false);
  const actives = new Map(x.commandes.filter((c) => !c.archivee && !finie(c)).map((c) => [c.id, c]));
  const l = x.taches.filter((t) => actives.has(t.commande_id) && t.statut !== 'terminee' && (toutes || t.responsable_id === moi)).sort((a, b) => (a.date_echeance ?? '9').localeCompare(b.date_echeance ?? '9'));
  return <Carte titre={toutes ? 'Toutes les tâches' : 'Ce que j’ai à faire'} action={<button className="k-lien" onClick={() => setToutes(!toutes)}>{toutes ? 'Seulement les miennes' : "Toute l'équipe"}</button>}>
    {l.length ? l.map((t) => <Tache key={t.id} t={t} gere={gere} commande={actives.get(t.commande_id)?.libelle} ouvrir={() => ouvrir(t.commande_id)} />) : <Vide Icone={Check} titre={toutes ? 'Aucune tâche ouverte' : 'Rien ne t’est confié'} />}
  </Carte>;
}

function Equipe({ x }: { x: Donnees }) {
  const { id, peut } = useEspace();
  const membres = useDonnees(id, 'equipe-operations', listerEquipeOperations);
  const [form, setForm] = useState<'absence' | 'frais' | null>(null);
  const auj = jourLocal();
  const ouvertes = new Set(x.commandes.filter((c) => !c.archivee && !finie(c)).map((c) => c.id));
  const absences = x.disponibilites.filter((d) => d.fin.slice(0, 10) >= auj);
  return <div className="k-grille k-g2">
    <Carte nue titre="Qui fait quoi"><Etat d={membres}>{(l) => l.map((m) => {
      const n = x.taches.filter((t) => t.responsable_id === m.id && t.statut !== 'terminee' && ouvertes.has(t.commande_id)).length;
      const absent = absences.some((a) => a.utilisateur_id === m.id && a.type !== 'disponible' && a.debut.slice(0, 10) <= auj);
      return <Ligne key={m.id} avant={<Pastille nom={m.nom} />} titre={m.nom} detail={n ? pluriel(n, 'tâche ouverte', 'tâches ouvertes') : 'Aucune tâche'} droite={absent && <Badge ton="attente">Absent</Badge>} />;
    })}</Etat></Carte>
    <div className="k-pile">
      <Carte nue titre="Absences" action={peut('commande:manage') && <button className="k-lien" onClick={() => setForm('absence')}>Ajouter</button>}>
        {absences.length ? absences.map((a) => <Ligne key={a.id} avant={<Rond Icone={CalendarOff} ton="gris" />} titre={a.nom} detail={`Du ${dateCourte(a.debut)} au ${dateCourte(a.fin)}${a.motif ? ` · ${a.motif}` : ''}`}
          droite={peut('commande:manage') && <button className="k-ico" aria-label={`Supprimer l'absence de ${a.nom}`} onClick={() => void gerer(() => supprimerDisponibiliteEquipe(id, a.id))}><Trash2 /></button>} />) : <Vide titre="Tout le monde est là" />}
      </Carte>
      {peut('compta:read') && <Carte nue titre="Avances et frais" action={peut('depense:manage') && <button className="k-lien" onClick={() => setForm('frais')}>Ajouter</button>}>
        {x.fraisEquipe.length ? x.fraisEquipe.slice(0, 30).map((f) => <Ligne key={f.id} avant={<Rond Icone={Wallet} ton="gris" />} titre={f.nom} detail={`${f.type === 'avance' ? 'Avance sur salaire' : 'Remboursement de frais'} · ${f.libelle} · ${dateCourte(f.date)}`} droite={fcfa(f.montant)} />) : <Vide titre="Rien pour le moment" />}
      </Carte>}
    </div>
    {form && membres.data && <FormEquipe type={form} membres={membres.data} fermer={() => setForm(null)} />}
  </div>;
}

function FormEquipe({ type, membres, fermer }: { type: 'absence' | 'frais'; membres: { id: string; nom: string }[]; fermer: () => void }) {
  const { id } = useEspace();
  const auj = jourLocal();
  const [qui, setQui] = useState(membres[0]?.id ?? ''); const [debut, setDebut] = useState(auj); const [fin, setFin] = useState(auj); const [motif, setMotif] = useState('');
  const [nature, setNature] = useState('avance'); const [montant, setMontant] = useState(''); const [moyen, setMoyen] = useState('especes'); const [uuid] = useState(() => crypto.randomUUID());
  const envoi = useEnvoi(); const nom = membres.find((m) => m.id === qui)?.nom ?? '';
  const frais = type === 'frais';
  return <Formulaire titre={frais ? 'Avance ou frais' : 'Absence'} bouton="Enregistrer" fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={!qui || (frais ? !Number(montant) : fin < debut)} valider={() => void envoi.lancer(async () => {
    await enregistrer(id, frais ? 'equipe_frais' : 'equipe_disponibilite', { data: frais ? { utilisateurId: qui, nom, type: nature, libelle: motif.trim() || (nature === 'avance' ? 'Avance' : 'Frais'), montant: Number(montant), modePaiement: moyen, date: auj } : { utilisateurId: qui, nom, type: 'absence', debut, fin, motif: motif.trim() || undefined } }, uuid);
    toast.success('Enregistré'); rafraichir(); fermer();
  })}>
    <Liste label="Qui ?" value={qui} onChange={setQui} options={membres.map((m) => ({ value: m.id, label: m.nom }))} />
    {frais ? <><Liste label="Quoi ?" value={nature} onChange={setNature} options={[{ value: 'avance', label: 'Avance sur salaire' }, { value: 'note_frais', label: 'Remboursement de frais' }]} /><Montant label="Montant" value={montant} onChange={setMontant} /><ChoixMoyen value={moyen} onChange={setMoyen} /></>
      : <div className="k-duo"><Texte label="Du" type="date" value={debut} onChange={(v) => { setDebut(v); if (v > fin) setFin(v); }} /><Texte label="Au" type="date" value={fin} min={debut} onChange={setFin} /></div>}
    <Texte label={frais ? 'Précision' : 'Raison'} value={motif} onChange={setMotif} maxLength={160} aide="Facultatif" />
  </Formulaire>;
}

function Edition({ c, fermer }: { c?: Commande; fermer: () => void }) {
  const { id, peut } = useEspace();
  const finance = peut('compta:read') || !c;
  const membres = useDonnees(id, 'equipe-operations', listerEquipeOperations);
  const [libelle, setLibelle] = useState(c?.libelle ?? ''); const [montant, setMontant] = useState(c?.montant ? String(c.montant) : ''); const [date, setDate] = useState(c?.date_prevue?.slice(0, 10) ?? '');
  const [tiers, setTiers] = useState<TiersChoisi | null>(null); const [resp, setResp] = useState(c?.responsable_id ?? ''); const [lieu, setLieu] = useState(c?.lieu ?? ''); const [desc, setDesc] = useState(c?.description ?? '');
  const [modele, setModele] = useState(''); const [avance, setAvance] = useState(''); const [plus, setPlus] = useState(!!c); const [uuid] = useState(() => crypto.randomUUID());
  const envoi = useEnvoi();
  const responsable = membres.data?.find((m) => m.id === resp);
  return <Formulaire titre={c ? 'Modifier la commande' : 'Nouvelle commande'} bouton="Enregistrer" fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={!libelle.trim()} valider={() => void envoi.lancer(async () => {
    const commun = { libelle: libelle.trim(), datePrevue: date || null, responsableId: resp || null, responsableNom: responsable?.nom ?? null, lieu: lieu.trim() || null, description: desc.trim() || null };
    if (c) await modifierCommande(id, c.id, { ...commun, ...(finance && { montant: Number(montant) || null }) });
    else {
      const r = await enregistrer<{ commandeId: string }>(id, 'commande', { ...commun, type: 'commande', montant: Number(montant) || null, tiersId: tiers?.id ?? null }, uuid);
      if (r) {
        for (const titre of MODELES.find((m) => m.value === modele)?.taches ?? []) await enregistrer(id, 'operation_tache', { commandeId: r.commandeId, data: { titre, responsableId: resp || undefined, responsableNom: responsable?.nom } });
        if (Number(avance)) await enregistrer(id, 'operation_echeance', { commandeId: r.commandeId, data: { type: 'encaissement', libelle: 'Avance', montant: Number(avance), datePrevue: jourLocal() } });
      } else if (modele || Number(avance)) toast('Pas de réseau : ajoute les tâches et l’avance quand la commande sera partie');
    }
    toast.success('Commande enregistrée'); rafraichir(); fermer();
  })}>
    <Texte label="Que faut-il faire ou livrer ?" value={libelle} onChange={setLibelle} maxLength={160} autoFocus={!c} />
    {!c && <ChampTiers type="client" value={tiers} onChange={setTiers} facultatif />}
    {finance && <Montant label="Prix convenu" value={montant} onChange={setMontant} aide="Tu pourras le compléter plus tard" />}
    <Texte label="Pour quand ?" type="date" value={date} onChange={setDate} />
    {!plus ? <Bouton ton="texte" onClick={() => setPlus(true)}>Avance, responsable, tâches, lieu</Bouton> : <>
      {!c && peut('facture:manage') && <Montant label="Avance demandée au client" value={avance} onChange={setAvance} aide="Elle n'entre en caisse que lorsque tu la marques comme reçue" />}
      <Liste label="Qui s'en occupe ?" value={resp} onChange={setResp} options={[{ value: '', label: 'Personne pour le moment' }, ...(membres.data ?? []).map((m) => ({ value: m.id, label: m.nom }))]} />
      {!c && <Liste label="Étapes prêtes à l'emploi" value={modele} onChange={setModele} options={MODELES} />}
      <Texte label="Lieu" value={lieu} onChange={setLieu} maxLength={200} />
      <Champ label="Détails">{(i) => <textarea id={i} rows={3} maxLength={2000} value={desc} onChange={(e) => setDesc(e.target.value)} />}</Champ>
    </>}
  </Formulaire>;
}

function Detail({ c, x, fermer, ouvrir }: { c: Commande; x: Donnees; fermer: () => void; ouvrir: (id: string) => void }) {
  const { id, peut, entreprise } = useEspace();
  const aller = useNavigate();
  const gere = peut('commande:manage'); const finance = peut('compta:read');
  const [action, setAction] = useState<'modifier' | 'echeance' | 'cout' | 'archiver' | null>(null); const [payer, setPayer] = useState<EcheanceOperation | null>(null);
  const [tache, setTache] = useState(''); const [message, setMessage] = useState(''); const facture = useEnvoi();
  const taches = x.taches.filter((t) => t.commande_id === c.id); const echeances = x.echeances.filter((e) => e.commande_id === c.id && e.statut !== 'annulee'); const couts = x.couts.filter((k) => k.commande_id === c.id);
  const pieces = x.pieces.filter((p) => p.commande_id === c.id); const notes = x.commentaires.filter((n) => n.commande_id === c.id);
  const depense = couts.reduce((s, k) => s + k.montant, 0);
  const etapeTexte = c.statut === 'prete' ? 'est prête' : c.statut === 'livree' ? 'a été livrée' : c.statut === 'en_attente' ? 'est bien enregistrée' : 'est en cours';
  const texte = `Bonjour${c.tiers_nom ? ` ${c.tiers_nom}` : ''}, votre commande « ${c.libelle} » ${etapeTexte}${!finie(c) && c.date_prevue ? `, prévue le ${dateCourte(c.date_prevue)}` : ''}. ${entreprise.raison_sociale}`;
  return (
    <Feuille large titre={c.libelle} detail={[c.tiers_nom, c.reference].filter(Boolean).join(' · ')} fermer={fermer}>
      {gere ? <Liste label="Où en est-elle ?" value={c.statut} onChange={(v) => void gerer(() => changerStatutCommande(id, c.id, v))} options={ETAPES.map((e) => ({ value: e.code, label: e.nom }))} /> : <div><Badge ton={etape(c.statut).ton}>{etape(c.statut).nom}</Badge></div>}
      <Fiche lignes={[
        c.date_prevue && ['Pour le', <span key="d" className={enRetard(c) ? 'k-rouge' : ''}>{dateCourte(c.date_prevue)}</span>], c.responsable_nom && ['Responsable', c.responsable_nom], c.lieu && ['Lieu', c.lieu],
        finance && c.montant !== null && ['Prix convenu', fcfa(c.montant)], finance && recu(c) > 0 && ['Avances reçues', fcfa(recu(c))], finance && !!c.montant && recu(c) > 0 && ['Reste à recevoir', fcfa(Math.max(0, c.montant - recu(c)))],
        finance && depense > 0 && ['Frais engagés', fcfa(depense)], finance && depense > 0 && !!c.montant && ['Il te reste', <b key="g" className={c.montant < depense ? 'k-rouge' : 'k-vert'}>{fcfa(c.montant - depense)}</b>],
      ]} />
      {c.description && <p className="k-doux" style={{ whiteSpace: 'pre-wrap' }}>{c.description}</p>}
      {c.tiers_nom && <a className="k-bouton doux bloc" href={lienWhatsApp(c.tiers_telephone, texte)} target="_blank" rel="noreferrer"><MessageCircle />Donner des nouvelles au client</a>}

      <h3 className="k-sous">Tâches</h3>
      <div>{taches.map((t) => <Tache key={t.id} t={t} gere={gere} supprimer={gere ? () => void gerer(() => supprimerTacheOperation(id, t.id)) : undefined} />)}</div>
      {gere && <form className="k-ajout" onSubmit={(e) => { e.preventDefault(); const titre = tache.trim(); if (!titre) return; setTache(''); void gerer(() => enregistrer(id, 'operation_tache', { commandeId: c.id, data: { titre, ...(c.responsable_id && { responsableId: c.responsable_id, responsableNom: c.responsable_nom ?? undefined }) } })); }}>
        <input value={tache} onChange={(e) => setTache(e.target.value)} maxLength={200} aria-label="Nouvelle tâche" placeholder="Ajouter une tâche" /><Bouton type="submit" ton="doux" Icone={Plus} aria-label="Ajouter la tâche" disabled={!tache.trim()} /></form>}

      {finance && <>
        <h3 className="k-sous">Argent {peut('facture:manage') && <button className="k-lien" onClick={() => setAction('echeance')}>Ajouter une avance</button>}</h3>
        {echeances.map((e) => <Ligne key={e.id} avant={<Rond Icone={HandCoins} ton={e.statut === 'payee' ? 'vert' : 'ambre'} />} titre={e.libelle} detail={e.statut === 'payee' ? `${e.type === 'encaissement' ? 'Reçue' : 'Remboursée'} le ${dateCourte(e.date_paiement)}` : `Prévue le ${dateCourte(e.date_prevue)}`} droite={fcfa(e.montant)}
          sousDroite={e.statut === 'a_venir' && peut('facture:manage') && <button className="k-lien" onClick={() => setPayer(e)}>{e.type === 'encaissement' ? 'Reçue' : 'Remboursée'}</button>} />)}
        {couts.map((k) => <Ligne key={k.id} avant={<Rond Icone={Wallet} ton="gris" />} titre={k.libelle} detail={`Frais du ${dateCourte(k.date)}`} droite={fcfa(-k.montant)} sousDroite={peut('depense:manage') && <button className="k-lien" onClick={() => void gerer(() => supprimerCoutOperation(id, k.id), 'Frais annulé')}>Annuler</button>} />)}
        {peut('depense:manage') && <Bouton petit ton="texte" Icone={Plus} onClick={() => setAction('cout')}>Ajouter un frais</Bouton>}
      </>}

      <h3 className="k-sous">Photos et documents</h3>
      {pieces.map((p) => <Ligne key={p.id} avant={<Rond Icone={FileText} ton="gris" />} titre={<button className="k-lien" onClick={() => { const o = window.open('', '_blank'); void urlPieceOperationMultiple(id, p.id).then((u) => { if (o) o.location.href = u; }).catch((e) => { o?.close(); toast.error(messageErreur(e)); }); }}>{p.nom}</button>} detail={dateCourte(p.created_at)}
        droite={gere && <button className="k-ico" aria-label={`Supprimer ${p.nom}`} onClick={() => void gerer(() => supprimerPieceOperationMultiple(id, p.id))}><Trash2 /></button>} />)}
      {gere && <label className="k-bouton doux bloc"><Camera />Ajouter une photo<input hidden type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => { const fichier = e.target.files?.[0]; e.target.value = ''; if (fichier) void gerer(() => enregistrer(id, 'operation_piece', { commandeId: c.id, fichier, categorie: 'autre' }), 'Document ajouté'); }} /></label>}

      <h3 className="k-sous">Notes de l'équipe</h3>
      {notes.map((n) => <div key={n.id} className="k-note"><p>{n.message}</p><small>{[n.auteur_nom, jourRelatif(n.cree_le), heure(n.cree_le)].filter(Boolean).join(' · ')}</small></div>)}
      {gere && <form className="k-ajout" onSubmit={(e) => { e.preventDefault(); const m = message.trim(); if (!m) return; setMessage(''); void gerer(() => enregistrer(id, 'operation_commentaire', { commandeId: c.id, message: m })); }}>
        <input value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} aria-label="Nouvelle note" placeholder="Écrire une note" /><Bouton type="submit" ton="doux" Icone={Send} aria-label="Envoyer la note" disabled={!message.trim()} /></form>}

      {facture.erreur && <Erreur>{facture.erreur}</Erreur>}
      <div className="k-rang">
        {peut('facture:manage') && (c.facture_id ? <Bouton petit ton="doux" Icone={FileText} onClick={() => aller(`/factures?id=${c.facture_id}`)}>Voir la facture</Bouton>
          : <Bouton petit ton="doux" Icone={FileText} charge={facture.charge} onClick={() => void facture.lancer(async () => { const r = await creerFactureOperation(id, c.id, crypto.randomUUID()); rafraichir(); aller(`/factures?id=${r.factureId}`); })}>Facturer</Bouton>)}
        {gere && <><Bouton petit ton="texte" Icone={FilePen} onClick={() => setAction('modifier')}>Modifier</Bouton>
          <Bouton petit ton="texte" Icone={Copy} onClick={() => void gerer(async () => { const r = await dupliquerCommande(id, c.id); ouvrir(r.commandeId); }, 'Commande recopiée')}>Refaire la même</Bouton>
          {!c.archivee && <Bouton petit ton="texte" Icone={Archive} onClick={() => setAction('archiver')}>Ranger</Bouton>}</>}
      </div>
      {action === 'modifier' && <Edition c={c} fermer={() => setAction(null)} />}
      {action === 'archiver' && <Confirmer titre="Ranger cette commande ?" bouton="Ranger" fermer={() => setAction(null)} faire={async () => { await archiverCommande(id, c.id); rafraichir(); fermer(); }}><p>Elle quitte la liste en cours et reste visible dans « Terminées ».</p></Confirmer>}
      {(action === 'echeance' || action === 'cout') && <FormArgent c={c} type={action} fermer={() => setAction(null)} />}
      {payer && <Regler e={payer} fermer={() => setPayer(null)} />}
    </Feuille>
  );
}

function FormArgent({ c, type, fermer }: { c: Commande; type: 'echeance' | 'cout'; fermer: () => void }) {
  const { id } = useEspace();
  const [sens, setSens] = useState('encaissement'); const [montant, setMontant] = useState(''); const [libelle, setLibelle] = useState(''); const [moyen, setMoyen] = useState('especes'); const [cat, setCat] = useState('transport'); const [date, setDate] = useState(jourLocal()); const [uuid] = useState(() => crypto.randomUUID());
  const envoi = useEnvoi(); const cout = type === 'cout';
  const defaut = cout ? CATEGORIES_DEPENSE.find((k) => k.code === cat)?.label ?? 'Frais' : sens === 'encaissement' ? 'Avance' : 'Remboursement';
  return <Formulaire titre={cout ? 'Frais de la commande' : 'Avance du client'} bouton="Enregistrer" fermer={fermer} bloque={!Number(montant)} charge={envoi.charge} erreur={envoi.erreur} valider={() => void envoi.lancer(async () => {
    const l = libelle.trim() || defaut;
    await enregistrer(id, cout ? 'operation_cout' : 'operation_echeance', { commandeId: c.id, data: cout ? { categorie: cat, libelle: l, montant: Number(montant), date, modePaiement: moyen } : { type: sens, libelle: l, montant: Number(montant), datePrevue: date } }, uuid);
    toast.success('Enregistré'); rafraichir(); fermer();
  })}>
    {!cout && <Liste label="Sens" value={sens} onChange={setSens} options={[{ value: 'encaissement', label: 'Le client me verse' }, { value: 'remboursement', label: 'Je rembourse le client' }]} />}
    <Montant label="Montant" value={montant} onChange={setMontant} autoFocus />
    {cout && <Liste label="Pour quoi ?" value={cat} onChange={setCat} options={[{ value: 'transport', label: 'Transport' }, { value: 'autre', label: 'Autre frais' }]} />}
    <Texte label="Précision" value={libelle} onChange={setLibelle} maxLength={160} aide="Facultatif" />
    <Texte label={cout ? 'Date' : 'Prévue le'} type="date" value={date} max={cout ? jourLocal() : undefined} onChange={(v) => setDate(v || jourLocal())} />
    {cout && <ChoixMoyen value={moyen} onChange={setMoyen} />}
  </Formulaire>;
}
function Regler({ e, fermer }: { e: EcheanceOperation; fermer: () => void }) {
  const { id } = useEspace();
  const [moyen, setMoyen] = useState('especes'); const envoi = useEnvoi();
  return <Formulaire titre={fcfa(e.montant)} detail={e.type === 'encaissement' ? 'Avance reçue du client' : 'Remboursement au client'} bouton="C'est fait" fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} valider={() => void envoi.lancer(async () => { await payerEcheanceOperation(id, e.id, { modePaiement: moyen }); toast.success('Enregistré'); rafraichir(); fermer(); })}><ChoixMoyen value={moyen} onChange={setMoyen} /></Formulaire>;
}

import { router } from 'expo-router';
import { Archive, CalendarOff, Check, ClipboardList, Copy, FilePen, FileText, HandCoins, MessageCircle, Plus, Send, Trash2, Wallet } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import {
  ajouterCommentaireOperation, ajouterCoutOperation, ajouterDisponibiliteEquipe, ajouterEcheanceOperation, ajouterFraisEquipe, archiverCommande, changerStatutCommande, changerStatutTache, creerFactureOperation, creerTacheOperation, dupliquerCommande,
  listerCommandes, listerEquipeOperations, modifierCommande, payerEcheanceOperation, supprimerCoutOperation, supprimerDisponibiliteEquipe, supprimerPieceOperationMultiple, supprimerTacheOperation, type Commande, type EcheanceOperation, type TacheOperation,
} from '../commun/api';
import { annoncer, Badge, Bouton, Carte, ChoixMoyen, Confirmer, DateChamp, Duo, Erreur, Etat, Feuille, Fiche, Formulaire, Lien, Ligne, Lignes, Liste, Montant, Onglets, Page, Pastille, Rang, Recherche, Rond, T, Texte, Vide, vibrer } from '../composants/kit';
import { BoutonPhoto, BoutonPiece, envoyerPhoto } from '../composants/pieces';
import { ChampTiers, type TiersChoisi } from '../composants/tiers';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees';
import { enregistrer, jourLocal, uuid } from '../lib/file';
import { contient, dateCourte, fcfa, heure, jourRelatif, pluriel } from '../lib/format';
import { messageErreur } from '../lib/http';
import { useOuvert } from '../lib/ouvert';
import { whatsApp } from '../lib/partage';
import { useEspace } from '../lib/session';
import { useC } from '../lib/theme';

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
  { value: '', label: 'Aucune, je les ajouterai', taches: [] as string[] }, { value: 'livraison', label: 'Livraison', taches: ['Préparer la commande', 'Livrer au client', 'Joindre la preuve de livraison'] },
  { value: 'service', label: 'Prestation de service', taches: ['Valider la demande avec le client', 'Réaliser la prestation', 'Faire valider par le client'] },
  { value: 'couture', label: 'Atelier, confection', taches: ['Prendre les mesures', 'Sortir ou acheter les matières', 'Couper et assembler', "Faire l'essayage et les retouches", 'Livrer'] },
];
/** Avances encaissées, remboursements déduits. */
const recu = (c: Commande) => c.encaissements_echeancier - c.remboursements_echeancier;
/** Rend `true` si c'est fait, pour ne vider un champ qu'après un envoi réussi. */
const gerer = async (f: () => Promise<unknown>, message?: string) => { try { await f(); if (message) annoncer(message); void rafraichir(); return true; } catch (e) { annoncer(messageErreur(e), 'alerte'); return false; } };

type Vue = 'encours' | 'taches' | 'equipe' | 'finies';
export default function Commandes() {
  const { id, peut } = useEspace(); const d = useDonnees(id, 'commandes', listerCommandes); const gere = peut('commande:manage');
  const [vue, setVue] = useState<Vue>('encours'); const [q, setQ] = useState(''); const [ouverte, setOuverte] = useOuvert('id'); const [nouveau, setNouveau] = useOuvert('nouveau');
  return (
    <Page>
      <Onglets label="Affichage" value={vue} onChange={setVue} options={[{ value: 'encours', label: 'En cours' }, { value: 'taches', label: 'Mes tâches' }, { value: 'equipe', label: 'Équipe' }, { value: 'finies', label: 'Terminées' }]} />
      {gere && vue === 'encours' && <Bouton bloc Icone={Plus} onClick={() => setNouveau('1')}>Nouvelle commande</Bouton>}
      <Etat d={d}>{(x) => {
        const actives = x.commandes.filter((c) => !c.archivee && !finie(c)); const choisie = x.commandes.find((c) => c.id === ouverte);
        const trouvees = (l: Commande[]) => q ? l.filter((c) => contient(`${c.libelle} ${c.tiers_nom ?? ''} ${c.reference ?? ''}`, q)) : l;
        return <>
          {(vue === 'encours' || vue === 'finies') && x.commandes.length > 6 && <View style={{ flexDirection: 'row' }}><Recherche value={q} onChange={setQ} placeholder="Commande ou client" /></View>}
          {vue === 'encours' && <Rangees l={trouvees(actives)} ouvrir={setOuverte} vide={<Vide Icone={ClipboardList} titre={q ? 'Aucun résultat' : 'Aucune commande en cours'}>{!q && 'Note ce que tes clients attendent, avec la date et qui s’en occupe.'}</Vide>} />}
          {vue === 'finies' && <Rangees l={trouvees(x.commandes.filter((c) => c.archivee || finie(c)))} ouvrir={setOuverte} vide={<Vide Icone={Check} titre="Rien ici pour le moment" />} />}
          {vue === 'taches' && <MesTaches x={x} ouvrir={setOuverte} gere={gere} />}
          {vue === 'equipe' && <Equipe x={x} />}
          {choisie && <Detail key={choisie.id} c={choisie} x={x} fermer={() => setOuverte(null)} ouvrir={setOuverte} />}
        </>;
      }}</Etat>
      {!!nouveau && <Edition fermer={() => setNouveau(null)} />}
    </Page>
  );
}
function Rangees({ l, ouvrir, vide }: { l: Commande[]; ouvrir: (id: string) => void; vide: ReactNode }) {
  const [max, setMax] = useState(60); const tri = [...l].sort((a, b) => (a.date_prevue ?? '9').localeCompare(b.date_prevue ?? '9'));
  return <Carte nue>{tri.length ? <>{tri.slice(0, max).map((c) => <Ligne key={c.id} avant={<Rond Icone={ClipboardList} ton={enRetard(c) || c.statut === 'bloquee' ? 'rouge' : 'gris'} />} titre={c.libelle}
    detail={[c.tiers_nom, c.nb_taches > 0 && `${pluriel(c.nb_taches_terminees, 'tâche')} sur ${c.nb_taches}`].filter(Boolean).join(' · ')} droite={c.montant ? fcfa(c.montant) : undefined}
    sousDroite={enRetard(c) ? <Badge ton="alerte">Prévue le {dateCourte(c.date_prevue)}</Badge> : <View style={{ alignItems: 'flex-end', gap: 3 }}><Badge ton={etape(c.statut).ton}>{etape(c.statut).nom}</Badge>{!finie(c) && c.date_prevue && <T s="petit">{jourRelatif(c.date_prevue)}</T>}</View>} onClick={() => ouvrir(c.id)} />)}
    {tri.length > max && <Bouton bloc ton="texte" onClick={() => setMax(max + 100)}>Voir plus</Bouton>}</> : vide}</Carte>;
}
function Tache({ t, gere, commande, ouvrir, supprimer }: { t: TacheOperation; gere: boolean; commande?: string; ouvrir?: () => void; supprimer?: () => void }) {
  const { id } = useEspace(); const C = useC(); const [optimiste, setOptimiste] = useState<boolean | null>(null); const faite = optimiste ?? t.statut === 'terminee'; const retard = !faite && !!t.date_echeance && t.date_echeance.slice(0, 10) < jourLocal();
  const qui = [commande, t.assignes_noms ?? t.responsable_nom].filter(Boolean).join(' · ');
  return <Ligne avant={<Pressable accessibilityRole="checkbox" accessibilityState={{ checked: faite, disabled: !gere }} accessibilityLabel={t.titre} hitSlop={10} disabled={!gere} style={{ width: 30, height: 30, borderRadius: 10, borderWidth: 2, borderColor: faite ? C.vert : C.pale, backgroundColor: faite ? C.vert : 'transparent', alignItems: 'center', justifyContent: 'center' }}
    onPress={() => { vibrer(); setOptimiste(!faite); void gerer(async () => { await changerStatutTache(id, t.id, faite ? 'a_faire' : 'terminee'); await rafraichir(); }).finally(() => setOptimiste(null)); }}>{faite && <Check size={19} color={C.surface} strokeWidth={3} />}</Pressable>}
    titre={<T s="fort" c={faite ? 'gris' : 'encre'} style={faite && { textDecorationLine: 'line-through' }}>{t.titre}</T>} detail={(qui || t.date_echeance) && <T s="petit" c={retard ? 'rouge' : undefined}>{[qui, t.date_echeance && jourRelatif(t.date_echeance)].filter(Boolean).join(' · ')}</T>}
    droite={supprimer && <Bouton petit ton="texte" Icone={Trash2} label={`Supprimer ${t.titre}`} onClick={supprimer} />} onClick={ouvrir} />;
}
function MesTaches({ x, ouvrir, gere }: { x: Donnees; ouvrir: (id: string) => void; gere: boolean }) {
  const { moi } = useEspace(); const [toutes, setToutes] = useState(false); const actives = new Map(x.commandes.filter((c) => !c.archivee && !finie(c)).map((c) => [c.id, c]));
  const l = x.taches.filter((t) => actives.has(t.commande_id) && t.statut !== 'terminee' && (toutes || t.responsable_id === moi)).sort((a, b) => (a.date_echeance ?? '9').localeCompare(b.date_echeance ?? '9'));
  return <Carte nue titre={toutes ? 'Toutes les tâches' : 'Ce que j’ai à faire'} action={<Lien onPress={() => setToutes(!toutes)}>{toutes ? 'Les miennes' : "Toute l'équipe"}</Lien>}>{l.length ? l.map((t) => <Tache key={t.id} t={t} gere={gere} commande={actives.get(t.commande_id)?.libelle} ouvrir={() => ouvrir(t.commande_id)} />) : <Vide Icone={Check} titre={toutes ? 'Aucune tâche ouverte' : 'Rien ne t’est confié'} />}</Carte>;
}
function Equipe({ x }: { x: Donnees }) {
  const { id, peut } = useEspace(); const membres = useDonnees(id, 'equipe-operations', listerEquipeOperations); const [form, setForm] = useState<'absence' | 'frais' | null>(null); const auj = jourLocal(); const gere = peut('commande:manage');
  const ouvertes = new Set(x.commandes.filter((c) => !c.archivee && !finie(c)).map((c) => c.id)); const absences = x.disponibilites.filter((d) => d.fin.slice(0, 10) >= auj);
  return <>
    <Carte nue titre="Qui fait quoi"><Etat d={membres}>{(l) => l.map((m) => {
      const n = x.taches.filter((t) => t.responsable_id === m.id && t.statut !== 'terminee' && ouvertes.has(t.commande_id)).length; const absent = absences.some((a) => a.utilisateur_id === m.id && a.type !== 'disponible' && a.debut.slice(0, 10) <= auj);
      return <Ligne key={m.id} avant={<Pastille nom={m.nom} />} titre={m.nom} detail={n ? pluriel(n, 'tâche ouverte', 'tâches ouvertes') : 'Aucune tâche'} droite={absent && <Badge ton="attente">Absent</Badge>} />;
    })}</Etat></Carte>
    <Carte nue titre="Absences" action={gere && <Lien onPress={() => setForm('absence')}>Ajouter</Lien>}>{absences.length ? absences.map((a) => <Ligne key={a.id} avant={<Rond Icone={CalendarOff} ton="gris" />} titre={a.nom} detail={`Du ${dateCourte(a.debut)} au ${dateCourte(a.fin)}${a.motif ? ` · ${a.motif}` : ''}`}
      droite={gere && <Bouton petit ton="texte" Icone={Trash2} label={`Supprimer l'absence de ${a.nom}`} onClick={() => void gerer(() => supprimerDisponibiliteEquipe(id, a.id), 'Absence supprimée')} />} />) : <Vide titre="Tout le monde est là" />}</Carte>
    {peut('compta:read') && <Carte nue titre="Avances et frais" action={peut('depense:manage') && <Lien onPress={() => setForm('frais')}>Ajouter</Lien>}>{x.fraisEquipe.length ? x.fraisEquipe.slice(0, 30).map((f) => <Ligne key={f.id} avant={<Rond Icone={Wallet} ton="gris" />} titre={f.nom} detail={`${f.type === 'avance' ? 'Avance sur salaire' : 'Remboursement de frais'} · ${dateCourte(f.date)}`} droite={fcfa(f.montant)} />) : <Vide titre="Rien pour le moment" />}</Carte>}
    {form && membres.data && <FormEquipe type={form} membres={membres.data} fermer={() => setForm(null)} />}
  </>;
}
function FormEquipe({ type, membres, fermer }: { type: 'absence' | 'frais'; membres: { id: string; nom: string }[]; fermer: () => void }) {
  const { id } = useEspace(); const auj = jourLocal(); const [qui, setQui] = useState(membres[0]?.id ?? ''); const [debut, setDebut] = useState(auj); const [fin, setFin] = useState(auj); const [motif, setMotif] = useState('');
  const [nature, setNature] = useState<'avance' | 'note_frais'>('avance'); const [montant, setMontant] = useState(''); const [moyen, setMoyen] = useState('especes'); const [u] = useState(uuid); const envoi = useEnvoi(); const nom = membres.find((m) => m.id === qui)?.nom ?? ''; const frais = type === 'frais';
  return <Formulaire titre={frais ? 'Avance ou frais' : 'Absence'} bouton="Enregistrer" fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={!qui || (frais ? !Number(montant) : fin < debut)} valider={() => void envoi.lancer(async () => {
    if (frais) await ajouterFraisEquipe(id, { utilisateurId: qui, nom, type: nature, libelle: motif.trim() || (nature === 'avance' ? 'Avance' : 'Frais'), montant: Number(montant), modePaiement: moyen, date: auj, clientUuid: u });
    else await ajouterDisponibiliteEquipe(id, { utilisateurId: qui, nom, type: 'absence', debut, fin, motif: motif.trim() || undefined });
    annoncer('Enregistré'); void rafraichir(); fermer();
  })}>
    <Liste label="Qui ?" value={qui} onChange={setQui} options={membres.map((m) => ({ value: m.id, label: m.nom }))} />
    {frais ? <><Liste label="Quoi ?" value={nature} onChange={(v) => setNature(v as 'avance')} options={[{ value: 'avance', label: 'Avance sur salaire' }, { value: 'note_frais', label: 'Remboursement de frais' }]} /><Montant label="Montant" value={montant} onChange={setMontant} /><ChoixMoyen value={moyen} onChange={setMoyen} /></>
      : <Duo><DateChamp label="Du" value={debut} onChange={(v) => { setDebut(v); if (v > fin) setFin(v); }} /><DateChamp label="Au" value={fin} min={debut} onChange={setFin} /></Duo>}
    <Texte label={frais ? 'Précision' : 'Raison'} value={motif} onChange={setMotif} maxLength={160} aide="Facultatif" /></Formulaire>;
}
function Edition({ c, fermer }: { c?: Commande; fermer: () => void }) {
  const { id, peut } = useEspace(); const finance = peut('compta:read') || !c; const membres = useDonnees(id, 'equipe-operations', listerEquipeOperations);
  const [libelle, setLibelle] = useState(c?.libelle ?? ''); const [montant, setMontant] = useState(c?.montant ? String(c.montant) : ''); const [date, setDate] = useState(c?.date_prevue?.slice(0, 10) ?? ''); const [tiers, setTiers] = useState<TiersChoisi | null>(null); const [resp, setResp] = useState(c?.responsable_id ?? ''); const [lieu, setLieu] = useState(c?.lieu ?? ''); const [desc, setDesc] = useState(c?.description ?? '');
  const [modele, setModele] = useState(''); const [avance, setAvance] = useState(''); const [plus, setPlus] = useState(!!c); const [u] = useState(uuid); const envoi = useEnvoi(); const responsable = membres.data?.find((m) => m.id === resp);
  return <Formulaire titre={c ? 'Modifier la commande' : 'Nouvelle commande'} bouton="Enregistrer" fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={!libelle.trim()} valider={() => void envoi.lancer(async () => {
    const commun = { libelle: libelle.trim(), datePrevue: date || null, responsableId: resp || null, responsableNom: responsable?.nom ?? null, lieu: lieu.trim() || null, description: desc.trim() || null };
    let mot = 'Commande enregistrée'; let ton: 'ok' | 'alerte' = 'ok';
    if (c) await modifierCommande(id, c.id, { ...commun, ...(finance && { montant: Number(montant) || null }) });
    else {
      const r = await enregistrer<{ commandeId: string }>(id, 'commande', { ...commun, type: 'commande', montant: Number(montant) || null, tiersId: tiers?.id ?? null }, u);
      const taches = MODELES.find((m) => m.value === modele)?.taches ?? [];
      if (!r) mot = taches.length || Number(avance) ? 'Gardée sur ce téléphone. Ajoute les tâches et l’avance quand elle sera partie' : 'Gardée sur ce téléphone, envoi au retour du réseau';
      else try {
        for (const titre of taches) await creerTacheOperation(id, r.commandeId, { titre, responsableId: resp || undefined, responsableNom: responsable?.nom });
        if (Number(avance)) await ajouterEcheanceOperation(id, r.commandeId, { type: 'encaissement', libelle: 'Avance', montant: Number(avance), datePrevue: jourLocal() });
      } catch { mot = 'Commande enregistrée, mais il manque des tâches ou l’avance : complète-la'; ton = 'alerte'; }
    }
    annoncer(mot, ton); void rafraichir(); fermer();
  })}>
    <Texte label="Que faut-il faire ou livrer ?" value={libelle} onChange={setLibelle} maxLength={160} autoFocus={!c} />{!c && <ChampTiers type="client" value={tiers} onChange={setTiers} facultatif />}
    {finance && <Montant label="Prix convenu" value={montant} onChange={setMontant} aide="Tu pourras le compléter plus tard" />}<DateChamp label="Pour quand ?" value={date} onChange={setDate} facultatif />
    {!plus ? <Bouton bloc ton="texte" onClick={() => setPlus(true)}>Avance, responsable, tâches, lieu</Bouton> : <>
      {!c && peut('facture:manage') && <Montant label="Avance demandée au client" value={avance} onChange={setAvance} aide="Elle n'entre en caisse que lorsque tu la marques comme reçue" />}
      <Liste label="Qui s'en occupe ?" value={resp} onChange={setResp} options={[{ value: '', label: 'Personne pour le moment' }, ...(membres.data ?? []).map((m) => ({ value: m.id, label: m.nom }))]} />
      {!c && <Liste label="Étapes prêtes à l'emploi" value={modele} onChange={setModele} options={MODELES} />}<Texte label="Lieu" value={lieu} onChange={setLieu} maxLength={200} /><Texte label="Détails" value={desc} onChange={setDesc} maxLength={2000} multiline numberOfLines={3} />
    </>}</Formulaire>;
}
/** Champ d'une ligne avec son bouton : ajoute une tâche ou une note sans ouvrir de formulaire. */
function Ajout({ label, Icone, action, faire }: { label: string; Icone: typeof Plus; action: string; faire: (x: string) => Promise<unknown> }) {
  const [x, setX] = useState(''); const [charge, setCharge] = useState(false);
  const envoyer = () => { const v = x.trim(); if (!v || charge) return; setCharge(true); void gerer(() => faire(v)).then((ok) => { if (ok) setX(''); setCharge(false); }); };
  return <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}><View style={{ flex: 1 }}><Texte label={label} value={x} onChange={setX} maxLength={200} returnKeyType="done" onSubmitEditing={envoyer} /></View><Bouton ton="doux" Icone={Icone} label={action} charge={charge} disabled={!x.trim()} onClick={envoyer} /></View>;
}
function Detail({ c, x, fermer, ouvrir }: { c: Commande; x: Donnees; fermer: () => void; ouvrir: (id: string) => void }) {
  const { id, peut, entreprise } = useEspace(); const C = useC(); const gere = peut('commande:manage'); const finance = peut('compta:read');
  const [action, setAction] = useState<'modifier' | 'echeance' | 'cout' | 'archiver' | null>(null); const fin = () => setAction(null); const [payer, setPayer] = useState<EcheanceOperation | null>(null); const [photo, setPhoto] = useState(false); const facture = useEnvoi(); const [u] = useState(uuid);
  const de = <Y extends { commande_id: string }>(l: Y[]) => l.filter((y) => y.commande_id === c.id); const taches = de(x.taches); const echeances = de(x.echeances).filter((e) => e.statut !== 'annulee'); const couts = de(x.couts); const pieces = de(x.pieces); const notes = de(x.commentaires); const depense = couts.reduce((s, k) => s + k.montant, 0);
  const etapeTexte = c.statut === 'prete' ? 'est prête' : c.statut === 'livree' ? 'a été livrée' : c.statut === 'en_attente' ? 'est bien enregistrée' : 'est en cours'; const aller = (y: string) => { fermer(); router.push(y as '/'); };
  return (
    <Feuille titre={c.libelle} detail={[c.tiers_nom, c.reference].filter(Boolean).join(' · ')} fermer={fermer}>
      {gere ? <Liste label="Où en est-elle ?" value={c.statut} onChange={(v) => void gerer(() => changerStatutCommande(id, c.id, v))} options={ETAPES.map((e) => ({ value: e.code, label: e.nom }))} /> : <Badge ton={etape(c.statut).ton}>{etape(c.statut).nom}</Badge>}
      <Fiche lignes={[
        c.date_prevue && ['Pour le', <T key="d" s="montant" c={enRetard(c) ? 'rouge' : 'encre'}>{dateCourte(c.date_prevue)}</T>], c.responsable_nom && ['Responsable', c.responsable_nom], c.lieu && ['Lieu', c.lieu], finance && c.montant !== null && ['Prix convenu', fcfa(c.montant)], finance && recu(c) > 0 && ['Avances reçues', fcfa(recu(c))], finance && !!c.montant && recu(c) > 0 && ['Reste à recevoir', fcfa(Math.max(0, c.montant - recu(c)))],
        finance && depense > 0 && ['Frais engagés', fcfa(depense)], finance && depense > 0 && !!c.montant && ['Il te reste', <T key="g" s="montant" c={c.montant < depense ? 'rouge' : 'ok'}>{fcfa(c.montant - depense)}</T>],
      ]} />
      {!!c.description && <T s="doux">{c.description}</T>}
      {!!c.tiers_nom && <Bouton bloc ton="doux" Icone={MessageCircle} onClick={() => void whatsApp(c.tiers_telephone, `Bonjour ${c.tiers_nom}, votre commande « ${c.libelle} » ${etapeTexte}${!finie(c) && c.date_prevue ? `, prévue le ${dateCourte(c.date_prevue)}` : ''}. ${entreprise.raison_sociale}`)}>Donner des nouvelles au client</Bouton>}
      <T s="h2">Tâches</T>
      {taches.length > 0 && <Lignes>{taches.map((t) => <Tache key={t.id} t={t} gere={gere} supprimer={gere ? () => void gerer(() => supprimerTacheOperation(id, t.id)) : undefined} />)}</Lignes>}
      {gere && <Ajout label="Nouvelle tâche" Icone={Plus} action="Ajouter la tâche" faire={(titre) => creerTacheOperation(id, c.id, { titre, ...(c.responsable_id && { responsableId: c.responsable_id, responsableNom: c.responsable_nom ?? undefined }) })} />}
      {finance && <><T s="h2">Argent</T>
        {(echeances.length > 0 || couts.length > 0) && <Lignes>
          {echeances.map((e) => <Ligne key={e.id} avant={<Rond Icone={HandCoins} ton={e.statut === 'payee' ? 'vert' : 'ambre'} />} titre={e.libelle} detail={e.statut === 'payee' ? `${e.type === 'encaissement' ? 'Reçue' : 'Remboursée'} le ${dateCourte(e.date_paiement)}` : `Prévue le ${dateCourte(e.date_prevue)}`} droite={fcfa(e.montant)} sousDroite={e.statut === 'a_venir' && peut('facture:manage') && <Lien onPress={() => setPayer(e)}>{e.type === 'encaissement' ? 'Reçue' : 'Remboursée'}</Lien>} />)}
          {couts.map((k) => <Ligne key={k.id} avant={<Rond Icone={Wallet} ton="gris" />} titre={k.libelle} detail={`Frais du ${dateCourte(k.date)}`} droite={fcfa(-k.montant)} sousDroite={peut('depense:manage') && <Lien onPress={() => void gerer(() => supprimerCoutOperation(id, k.id), 'Frais annulé')}>Annuler</Lien>} />)}</Lignes>}
        <Rang>{peut('facture:manage') && <Bouton petit ton="doux" Icone={Plus} onClick={() => setAction('echeance')}>Avance du client</Bouton>}{peut('depense:manage') && <Bouton petit ton="doux" Icone={Plus} onClick={() => setAction('cout')}>Frais</Bouton>}</Rang></>}
      <T s="h2">Photos et documents</T>
      {pieces.map((p) => <View key={p.id} style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><BoutonPiece chemin={`/api/commandes/pieces/${p.id}`} nom={p.nom} pdf={p.type_mime === 'application/pdf'} texte={`${p.nom}, ${dateCourte(p.created_at)}`} /></View>{gere && <Bouton ton="texte" Icone={Trash2} label={`Supprimer ${p.nom}`} onClick={() => void gerer(() => supprimerPieceOperationMultiple(id, p.id), 'Document supprimé')} />}</View>)}
      {gere && <BoutonPhoto texte="Ajouter une photo" charge={photo} choisie={(uri) => { setPhoto(true); void gerer(() => envoyerPhoto(id, `/api/commandes/${c.id}/pieces`, uri, { 'x-file-name': encodeURIComponent(`Photo ${pieces.length + 1}.jpg`), 'x-piece-category': 'autre' }), 'Photo ajoutée').finally(() => setPhoto(false)); }} />}
      <T s="h2">Notes de l'équipe</T>
      {notes.map((n) => <View key={n.id} style={{ backgroundColor: C.doux, borderRadius: 14, padding: 13, gap: 3 }}><T>{n.message}</T><T s="petit">{[n.auteur_nom, jourRelatif(n.cree_le), heure(n.cree_le)].filter(Boolean).join(' · ')}</T></View>)}
      {gere && <Ajout label="Nouvelle note" Icone={Send} action="Envoyer la note" faire={(message) => ajouterCommentaireOperation(id, c.id, { message })} />}
      {!!facture.erreur && <Erreur>{facture.erreur}</Erreur>}
      <Rang>
        {peut('facture:manage') && (c.facture_id ? <Bouton petit ton="doux" Icone={FileText} onClick={() => aller(`/factures?id=${c.facture_id}`)}>Voir la facture</Bouton> : <Bouton petit ton="doux" Icone={FileText} charge={facture.charge} onClick={() => void facture.lancer(async () => { const r = await creerFactureOperation(id, c.id, u); void rafraichir(); aller(`/factures?id=${r.factureId}`); })}>Facturer</Bouton>)}
        {gere && <><Bouton petit ton="texte" Icone={FilePen} onClick={() => setAction('modifier')}>Modifier</Bouton><Bouton petit ton="texte" Icone={Copy} onClick={() => void gerer(async () => { const r = await dupliquerCommande(id, c.id); await rafraichir(); ouvrir(r.commandeId); }, 'Commande recopiée')}>Refaire la même</Bouton>{!c.archivee && <Bouton petit ton="texte" Icone={Archive} onClick={() => setAction('archiver')}>Ranger</Bouton>}</>}
      </Rang>
      {action === 'modifier' && <Edition c={c} fermer={fin} />}
      {action === 'archiver' && <Confirmer titre="Ranger cette commande ?" bouton="Ranger" fermer={fin} faire={async () => { await archiverCommande(id, c.id); void rafraichir(); fermer(); }}>Elle quitte la liste en cours et reste visible dans « Terminées ».</Confirmer>}
      {(action === 'echeance' || action === 'cout') && <FormArgent c={c} type={action} fermer={fin} />}
      {payer && <Regler e={payer} fermer={() => setPayer(null)} />}
    </Feuille>
  );
}
const FRAIS = [{ value: 'transport', label: 'Transport' }, { value: 'autre', label: 'Autre frais' }];
function FormArgent({ c, type, fermer }: { c: Commande; type: 'echeance' | 'cout'; fermer: () => void }) {
  const { id } = useEspace(); const [sens, setSens] = useState<'encaissement' | 'remboursement'>('encaissement'); const [montant, setMontant] = useState(''); const [libelle, setLibelle] = useState(''); const [moyen, setMoyen] = useState('especes'); const [cat, setCat] = useState('transport'); const [date, setDate] = useState(jourLocal); const [u] = useState(uuid); const envoi = useEnvoi(); const cout = type === 'cout';
  return <Formulaire titre={cout ? 'Frais de la commande' : 'Avance du client'} bouton="Enregistrer" fermer={fermer} bloque={!Number(montant)} charge={envoi.charge} erreur={envoi.erreur} valider={() => void envoi.lancer(async () => {
    const l = libelle.trim() || (cout ? FRAIS.find((k) => k.value === cat)!.label : sens === 'encaissement' ? 'Avance' : 'Remboursement');
    if (cout) await ajouterCoutOperation(id, c.id, { categorie: cat, libelle: l, montant: Number(montant), date, modePaiement: moyen, clientUuid: u }); else await ajouterEcheanceOperation(id, c.id, { type: sens, libelle: l, montant: Number(montant), datePrevue: date });
    annoncer('Enregistré'); void rafraichir(); fermer();
  })}>
    {!cout && <Onglets label="Sens" value={sens} onChange={setSens} options={[{ value: 'encaissement', label: 'Il me verse' }, { value: 'remboursement', label: 'Je rembourse' }]} />}<Montant label="Montant" value={montant} onChange={setMontant} autoFocus />
    {cout && <Liste label="Pour quoi ?" value={cat} onChange={setCat} options={FRAIS} />}<Texte label="Précision" value={libelle} onChange={setLibelle} maxLength={160} aide="Facultatif" /><DateChamp label={cout ? 'Date' : 'Prévue le'} value={date} max={cout ? jourLocal() : undefined} onChange={(v) => setDate(v || jourLocal())} />{cout && <ChoixMoyen value={moyen} onChange={setMoyen} />}
  </Formulaire>;
}
function Regler({ e, fermer }: { e: EcheanceOperation; fermer: () => void }) {
  const { id } = useEspace(); const [moyen, setMoyen] = useState('especes'); const envoi = useEnvoi();
  return <Formulaire titre={fcfa(e.montant)} detail={e.type === 'encaissement' ? 'Avance reçue du client' : 'Remboursement au client'} bouton="C'est fait" fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} valider={() => void envoi.lancer(async () => { await payerEcheanceOperation(id, e.id, { modePaiement: moyen }); annoncer('Enregistré'); void rafraichir(); fermer(); })}><ChoixMoyen value={moyen} onChange={setMoyen} /></Formulaire>;
}

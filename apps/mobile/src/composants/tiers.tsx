/** Choix d'un client ou d'un fournisseur (création sur place, possible hors ligne) et enregistrement d'un paiement. */
import { Check, UserPlus, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { listerTiers, type Tiers } from '../commun/api';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees';
import { enregistrer, jourLocal, uuid } from '../lib/file';
import { contient, fcfa } from '../lib/format';
import { useEspace } from '../lib/session';
import { useC } from '../lib/theme';
import { annoncer, Attente, Bouton, Champ, ChoixMoyen, DateChamp, Erreur, Feuille, Formulaire, Lien, Ligne, Lignes, Montant, Pastille, Recherche, Rond, T, Texte } from './kit';

export type TiersChoisi = Pick<Tiers, 'id' | 'nom' | 'telephone'>;
type Genre = 'client' | 'fournisseur';

export function ChampTiers({ type, value, onChange, label, facultatif }: { type: Genre; value: TiersChoisi | null; onChange: (t: TiersChoisi | null) => void; label?: string; facultatif?: boolean }) {
  const C = useC(); const [ouvert, setOuvert] = useState(false);
  return (
    <Champ label={`${label ?? (type === 'client' ? 'Client' : 'Fournisseur')}${facultatif ? ' (facultatif)' : ''}`}>
      <Pressable accessibilityRole="button" onPress={() => setOuvert(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: C.ligne, borderRadius: 14, padding: 9, minHeight: 60 }}>
        {value ? <Pastille nom={value.nom} /> : <Rond Icone={UserRound} ton="gris" />}
        <View style={{ flex: 1 }}><T s="fort" numberOfLines={1}>{value?.nom ?? 'Choisir'}</T>{!!value?.telephone && <T s="petit">{value.telephone}</T>}</View>
        {value && <Lien onPress={() => (facultatif ? onChange(null) : setOuvert(true))}>{facultatif ? 'Retirer' : 'Changer'}</Lien>}
      </Pressable>
      {ouvert && <ChoixTiers type={type} choisi={value?.id} fermer={() => setOuvert(false)} choisir={(t) => { onChange(t); setOuvert(false); }} />}
    </Champ>
  );
}
function ChoixTiers({ type, choisi, choisir, fermer }: { type: Genre; choisi?: string; choisir: (t: TiersChoisi) => void; fermer: () => void }) {
  const { id, peut } = useEspace(); const C = useC();
  const tiers = useDonnees(id, 'tiers', listerTiers);
  const [q, setQ] = useState(''); const [creer, setCreer] = useState(false); const [tel, setTel] = useState('');
  const envoi = useEnvoi();
  const trouves = (tiers.data ?? []).filter((t) => t.type === type || t.type === 'les_deux').filter((t) => !q || contient(t.nom, q) || (t.telephone ?? '').includes(q));
  const valider = () => {
    const nom = q.trim();
    if (nom.length < 2) { envoi.setErreur('Écris le nom'); return; }
    void envoi.lancer(async () => {
      // Sans réseau, le contact n'a pas encore d'identifiant serveur : son clientUuid en tient lieu.
      const u = uuid(); const telephone = tel.trim() || null;
      const r = await enregistrer<{ tiersId: string }>(id, 'tiers', { nom, telephone: telephone ?? undefined, type }, u);
      const t = { id: r?.tiersId ?? u, nom, telephone };
      tiers.remplacer((l) => [...(l ?? []), { ...t, type, niu: null, email: null, adresse: null }]);
      choisir(t);
    });
  };
  return (
    <Feuille titre={creer ? `Nouveau ${type}` : `Choisir un ${type}`} fermer={fermer} pied={creer ? <>{!!envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}<Bouton bloc charge={envoi.charge} onClick={valider}>{`Ajouter ce ${type}`}</Bouton></>
      : peut('tiers:manage') && <Bouton bloc ton="doux" Icone={UserPlus} onClick={() => setCreer(true)}>{`Nouveau ${type}`}</Bouton>}>
      {creer ? <><Texte label="Nom" value={q} onChange={setQ} autoFocus autoCapitalize="words" maxLength={120} /><Texte label="Téléphone" value={tel} onChange={setTel} keyboardType="phone-pad" aide="Sert à envoyer reçus et rappels sur WhatsApp" /></> : <>
        <View style={{ flexDirection: 'row' }}><Recherche value={q} onChange={setQ} placeholder="Nom ou téléphone" /></View>
        {tiers.charge ? <Attente /> : trouves.length ? <Lignes>{trouves.slice(0, 100).map((t) => <Ligne key={t.id} avant={<Pastille nom={t.nom} />} titre={t.nom} detail={t.telephone} droite={t.id === choisi && <Check color={C.vert} />} onClick={() => choisir(t)} />)}</Lignes>
          : <T s="doux">{q ? `Aucun ${type} à ce nom.` : `Aucun ${type} pour le moment.`}</T>}
      </>}
    </Feuille>
  );
}

export function Paiement({ type, cible, reste, titre, fermer }: { type: 'paiement_vente' | 'paiement_facture' | 'paiement_achat'; cible: Record<string, string>; reste: number; titre: string; fermer: () => void }) {
  const { id } = useEspace();
  const [montant, setMontant] = useState(String(reste)); const [moyen, setMoyen] = useState('especes'); const [date, setDate] = useState(jourLocal);
  const [u] = useState(uuid);
  const envoi = useEnvoi();
  const m = Number(montant); const verse = type === 'paiement_achat';
  return (
    <Formulaire titre={titre} detail={`Reste ${fcfa(reste)}`} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={!m || m > reste}
      bouton={m > 0 && m < reste ? `Enregistrer ${fcfa(m)}, reste ${fcfa(reste - m)}` : verse ? 'Enregistrer le versement' : 'Enregistrer le paiement'}
      valider={() => void envoi.lancer(async () => {
        const r = await enregistrer(id, type, { ...cible, montant: m, modePaiement: moyen, ...(date !== jourLocal() && { dateOperation: date }) }, u);
        annoncer(r ? (verse ? 'Versement enregistré' : 'Paiement enregistré') : 'Gardé sur ce téléphone, envoi au retour du réseau'); void rafraichir(); fermer();
      })}>
      <Montant label={verse ? 'Montant versé' : 'Montant reçu'} value={montant} onChange={setMontant} aide={m > reste ? 'Plus que ce qui reste à payer' : undefined} />
      <ChoixMoyen value={moyen} onChange={setMoyen} />
      <DateChamp label="Date" value={date} max={jourLocal()} onChange={setDate} />
    </Formulaire>
  );
}

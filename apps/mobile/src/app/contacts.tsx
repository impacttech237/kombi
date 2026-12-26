import { router } from 'expo-router';
import { Archive, FileText, MessageCircle, Pencil, Phone, Truck, UserPlus, UsersRound } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { archiverTiers, creerTiers, getTiersDetail, listerTiers, modifierTiers, type Tiers, type TiersDetail } from '../commun/api';
import { DetailVente } from '../composants/DetailVente';
import { annoncer, Bouton, Carte, Chiffre, Chiffres, Confirmer, Etat, Feuille, Fiche, Formulaire, Ligne, Lignes, Liste, Onglets, Page, Pastille, Rang, Recherche, Rond, Statut, T, Texte, Vide } from '../composants/kit';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees';
import { uuid } from '../lib/file';
import { contient, dateCourte, fcfa } from '../lib/format';
import { useOuvert } from '../lib/ouvert';
import { ouvrir, whatsApp } from '../lib/partage';
import { useEspace } from '../lib/session';

type Genre = 'client' | 'fournisseur';
export default function Contacts() {
  const { id, peut } = useEspace(); const tiers = useDonnees(id, 'tiers', listerTiers);
  const [genre, setGenre] = useState<Genre>('client'); const [q, setQ] = useState(''); const [ouvert, setOuvert] = useOuvert('id'); const [nouveau, setNouveau] = useOuvert('nouveau'); const [max, setMax] = useState(80);
  const l = (tiers.data ?? []).filter((t) => (t.type === genre || t.type === 'les_deux') && (!q || contient(t.nom, q) || (t.telephone ?? '').includes(q)));
  return (
    <Page>
      <Onglets label="Type" value={genre} onChange={setGenre} options={[{ value: 'client', label: 'Clients' }, { value: 'fournisseur', label: 'Fournisseurs' }]} />
      <View style={{ flexDirection: 'row' }}><Recherche value={q} onChange={setQ} placeholder="Nom ou téléphone" /></View>
      {peut('tiers:manage') && <Bouton bloc Icone={UserPlus} onClick={() => setNouveau('1')}>{genre === 'client' ? 'Ajouter un client' : 'Ajouter un fournisseur'}</Bouton>}
      <Carte nue><Etat d={tiers}>{() => l.length ? <>{l.slice(0, max).map((t) => <Ligne key={t.id} avant={<Pastille nom={t.nom} />} titre={t.nom} detail={t.telephone ?? t.email} onClick={() => setOuvert(t.id)} />)}{l.length > max && <Bouton bloc ton="texte" onClick={() => setMax(max + 100)}>Voir plus</Bouton>}</>
        : <Vide Icone={UsersRound} titre={q ? 'Aucun contact à ce nom' : genre === 'client' ? 'Aucun client' : 'Aucun fournisseur'}>{!q && 'Ajoute-les pour vendre à crédit, facturer et relancer.'}</Vide>}</Etat></Carte>
      {ouvert && <FicheTiers tiersId={ouvert} fermer={() => setOuvert(null)} />}
      {nouveau && <FormTiers genre={genre} fermer={() => setNouveau(null)} />}
    </Page>
  );
}
const rappel = (t: TiersDetail, chez: string) => `Bonjour ${t.nom}, sauf erreur de notre part il reste ${fcfa(t.soldeDu)} à régler chez ${chez}. Merci de nous dire quand vous pouvez passer.`;
const Bloc = ({ titre, children }: { titre: string; children: ReactNode }) => <View style={{ gap: 4 }}><T s="h3">{titre}</T><Lignes>{children}</Lignes></View>;
function FicheTiers({ tiersId, fermer }: { tiersId: string; fermer: () => void }) {
  const { id, peut, entreprise } = useEspace(); const d = useDonnees(id, `tiers-${tiersId}`, (e) => getTiersDetail(e, tiersId));
  const [action, setAction] = useState<'modifier' | 'archiver' | null>(null); const [vente, setVente] = useState<string | null>(null); const t = d.data;
  const aller = (x: string) => { fermer(); router.push(x as '/'); };
  return (
    <Feuille titre={t?.nom ?? 'Contact'} detail={t && (t.type === 'client' ? 'Client' : t.type === 'fournisseur' ? 'Fournisseur' : 'Client et fournisseur')} fermer={fermer}>
      <Etat d={d}>{(x) => <>
        <Chiffres>{x.type !== 'fournisseur' && <Chiffre nom="Te doit" valeur={fcfa(x.soldeDu)} ton={x.soldeDu > 0 && 'attente'} />}{x.type !== 'client' && <Chiffre nom="Tu lui dois" valeur={fcfa(x.soldeAPayer)} ton={x.soldeAPayer > 0 && 'attente'} />}</Chiffres>
        <Rang>
          {!!x.telephone && <Bouton petit ton="doux" Icone={Phone} onClick={() => void ouvrir(`tel:${x.telephone}`)}>Appeler</Bouton>}
          <Bouton petit ton="doux" Icone={MessageCircle} onClick={() => void whatsApp(x.telephone, x.soldeDu > 0 ? rappel(x, entreprise.raison_sociale) : `Bonjour ${x.nom},`)}>{x.soldeDu > 0 ? 'Relancer' : 'WhatsApp'}</Bouton>
          {peut('facture:manage') && x.type !== 'fournisseur' && <Bouton petit ton="doux" Icone={FileText} onClick={() => aller(`/factures?nouveau=facture&client=${x.id}`)}>Facturer</Bouton>}
          {peut('tiers:manage') && <Bouton petit ton="doux" Icone={Pencil} onClick={() => setAction('modifier')}>Modifier</Bouton>}
        </Rang>
        <Fiche lignes={[x.telephone && ['Téléphone', x.telephone], x.email && ['Email', x.email], x.adresse && ['Adresse', x.adresse], x.niu && ['NIU', x.niu]]} />
        {x.factures.length > 0 && <Bloc titre="Factures">{x.factures.map((f) => <Ligne key={f.id} avant={<Rond Icone={FileText} ton="gris" />} titre={f.numero ?? 'Brouillon'} detail={dateCourte(f.date_emission)} droite={fcfa(f.total_ttc)} sousDroite={<Statut code={f.statut} />} onClick={peut('facture:read') ? () => aller(`/factures?id=${f.id}`) : undefined} />)}</Bloc>}
        {x.ventes.length > 0 && <Bloc titre="Achats au comptoir">{x.ventes.map((v) => <Ligne key={v.id} titre={dateCourte(v.date)} droite={fcfa(v.total_ttc)} sousDroite={v.statut !== 'payee' && <Statut code={v.statut} />} onClick={peut('vente:read') ? () => setVente(v.id) : undefined} />)}</Bloc>}
        {x.achats.length > 0 && <Bloc titre="Tes achats chez lui">{x.achats.map((a) => <Ligne key={a.id} avant={<Rond Icone={Truck} ton="gris" />} titre={dateCourte(a.date)} droite={fcfa(a.total_ttc)} sousDroite={a.statut !== 'payee' && <Statut code={a.statut} />} />)}</Bloc>}
        {peut('facture:manage') && x.soldeDu === 0 && x.soldeAPayer === 0 && <Bouton bloc ton="texte" Icone={Archive} onClick={() => setAction('archiver')}>Retirer ce contact</Bouton>}
      </>}</Etat>
      {action === 'modifier' && t && <FormTiers t={t} genre={t.type as Genre} fermer={() => setAction(null)} />}
      {action === 'archiver' && t && <Confirmer titre={`Retirer ${t.nom} ?`} bouton="Retirer" fermer={() => setAction(null)} faire={async () => { await archiverTiers(id, t.id); void rafraichir(); fermer(); }}>Le contact disparaît des listes. Ses factures et ses ventes sont conservées.</Confirmer>}
      {vente && <DetailVente venteId={vente} fermer={() => setVente(null)} />}
    </Feuille>
  );
}
function FormTiers({ t, genre, fermer }: { t?: Tiers; genre: Genre; fermer: () => void }) {
  const { id } = useEspace(); const envoi = useEnvoi(); const [u] = useState(uuid);
  const [f, setF] = useState({ nom: t?.nom ?? '', telephone: t?.telephone ?? '', email: t?.email ?? '', adresse: t?.adresse ?? '', niu: t?.niu ?? '', type: t?.type ?? genre as string });
  const x = (k: keyof typeof f) => ({ value: f[k], onChange: (v: string) => setF((o) => ({ ...o, [k]: v })) }); const v = (k: keyof typeof f) => f[k].trim() || undefined;
  return (
    <Formulaire titre={t ? 'Modifier le contact' : 'Nouveau contact'} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={f.nom.trim().length < 2} bouton="Enregistrer" valider={() => void envoi.lancer(async () => {
      if (t) await modifierTiers(id, t.id, { nom: f.nom.trim(), type: f.type, telephone: v('telephone') ?? null, email: v('email') ?? null, adresse: v('adresse') ?? null, niu: v('niu') ?? null });
      else await creerTiers(id, { nom: f.nom.trim(), type: f.type as Genre, telephone: v('telephone'), email: v('email'), adresse: v('adresse'), niu: v('niu'), clientUuid: u });
      annoncer('Contact enregistré'); void rafraichir(); fermer();
    })}>
      <Texte label="Nom" autoFocus={!t} autoCapitalize="words" maxLength={120} {...x('nom')} />
      <Liste label="C'est un" options={[{ value: 'client', label: 'Client' }, { value: 'fournisseur', label: 'Fournisseur' }, { value: 'les_deux', label: 'Les deux' }]} {...x('type')} />
      <Texte label="Téléphone" keyboardType="phone-pad" {...x('telephone')} /><Texte label="Adresse" {...x('adresse')} /><Texte label="Email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} {...x('email')} />
      <Texte label="NIU" autoCapitalize="characters" autoCorrect={false} aide="Numéro d'identifiant unique, utile sur ses factures" {...x('niu')} />
    </Formulaire>
  );
}

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, FileText, MessageCircle, Pencil, Phone, Truck, UserPlus, UsersRound } from 'lucide-react';
import { toast } from 'sonner';
import { archiverTiers, creerTiers, getTiersDetail, listerTiers, modifierTiers, type Tiers, type TiersDetail } from '../lib/api.js';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees.js';
import { useEspace, useOuvert } from '../lib/espace.js';
import { contient, dateCourte, fcfa, lienWhatsApp } from '../lib/format.js';
import { Bouton, Carte, Chiffre, Confirmer, Etat, Feuille, Fiche, Formulaire, Ligne, Liste, Onglets, Page, Pastille, Recherche, Rond, Statut, Texte, Vide } from '../components/kit.js';
import { Detail as DetailVente } from './Ventes.js';

type Genre = 'client' | 'fournisseur';
export function Contacts() {
  const { id, peut } = useEspace();
  const tiers = useDonnees(id, 'tiers', listerTiers);
  const [genre, setGenre] = useState<Genre>('client');
  const [q, setQ] = useState('');
  const [ouvert, setOuvert] = useOuvert('id');
  const [nouveau, setNouveau] = useOuvert('nouveau');
  const l = useMemo(() => (tiers.data ?? []).filter((t) => (t.type === genre || t.type === 'les_deux') && (!q || contient(t.nom, q) || (t.telephone ?? '').includes(q))), [tiers.data, genre, q]);
  return (
    <Page titre="Clients et fournisseurs" actions={peut('tiers:manage') && <Bouton Icone={UserPlus} onClick={() => setNouveau('1')}>Ajouter</Bouton>}>
      <Onglets label="Type" value={genre} onChange={setGenre} options={[{ value: 'client', label: 'Clients' }, { value: 'fournisseur', label: 'Fournisseurs' }]} />
      <Recherche value={q} onChange={setQ} placeholder="Nom ou téléphone" />
      <Carte nue><Etat d={tiers}>{() => l.length ? l.map((t) => <Ligne key={t.id} avant={<Pastille nom={t.nom} />} titre={t.nom} detail={t.telephone ?? t.email} onClick={() => setOuvert(t.id)} />)
        : <Vide Icone={UsersRound} titre={q ? 'Aucun contact à ce nom' : genre === 'client' ? 'Aucun client' : 'Aucun fournisseur'}>{!q && 'Ajoute-les pour vendre à crédit, facturer et relancer.'}</Vide>}</Etat></Carte>
      {ouvert && <FicheTiers tiersId={ouvert} fermer={() => setOuvert(null)} />}
      {nouveau && <FormTiers genre={genre} fermer={() => setNouveau(null)} />}
    </Page>
  );
}

function FicheTiers({ tiersId, fermer }: { tiersId: string; fermer: () => void }) {
  const { id, peut, entreprise } = useEspace();
  const aller = useNavigate();
  const d = useDonnees(id, `tiers-${tiersId}`, (e) => getTiersDetail(e, tiersId));
  const [action, setAction] = useState<'modifier' | 'archiver' | null>(null);
  const [vente, setVente] = useState<string | null>(null);
  const t = d.data;
  return (
    <Feuille titre={t?.nom ?? 'Contact'} detail={t && (t.type === 'client' ? 'Client' : t.type === 'fournisseur' ? 'Fournisseur' : 'Client et fournisseur')} fermer={fermer}>
      <Etat d={d}>{(x) => <>
        <div className="k-chiffres">
          {x.type !== 'fournisseur' && <Chiffre nom="Te doit" valeur={fcfa(x.soldeDu)} ton={x.soldeDu > 0 ? 'attente' : undefined} />}
          {x.type !== 'client' && <Chiffre nom="Tu lui dois" valeur={fcfa(x.soldeAPayer)} ton={x.soldeAPayer > 0 ? 'attente' : undefined} />}
        </div>
        <div className="k-rang">
          {x.telephone && <a className="k-bouton doux petit" href={`tel:${x.telephone}`}><Phone />Appeler</a>}
          <a className="k-bouton doux petit" target="_blank" rel="noreferrer" href={lienWhatsApp(x.telephone, x.soldeDu > 0 ? rappel(x, entreprise.raison_sociale) : `Bonjour ${x.nom},`)}><MessageCircle />{x.soldeDu > 0 ? 'Relancer' : 'WhatsApp'}</a>
          {peut('facture:manage') && x.type !== 'fournisseur' && <Bouton petit ton="doux" Icone={FileText} onClick={() => aller(`/factures?nouveau=facture&client=${x.id}`)}>Facturer</Bouton>}
          {peut('tiers:manage') && <Bouton petit ton="doux" Icone={Pencil} onClick={() => setAction('modifier')}>Modifier</Bouton>}
        </div>
        <Fiche lignes={[x.telephone && ['Téléphone', x.telephone], x.email && ['Email', x.email], x.adresse && ['Adresse', x.adresse], x.niu && ['NIU', x.niu]]} />
        {x.factures.length > 0 && <Bloc titre="Factures">{x.factures.map((f) => <Ligne key={f.id} avant={<Rond Icone={FileText} ton="gris" />} titre={f.numero ?? 'Brouillon'} detail={dateCourte(f.date_emission)} droite={fcfa(f.total_ttc)} sousDroite={<Statut code={f.statut} />} onClick={() => aller(`/factures?id=${f.id}`)} />)}</Bloc>}
        {x.ventes.length > 0 && <Bloc titre="Achats au comptoir">{x.ventes.map((v) => <Ligne key={v.id} titre={dateCourte(v.date)} droite={fcfa(v.total_ttc)} sousDroite={v.statut !== 'payee' && <Statut code={v.statut} />} onClick={peut('vente:read') ? () => setVente(v.id) : undefined} />)}</Bloc>}
        {x.achats.length > 0 && <Bloc titre="Tes achats chez lui">{x.achats.map((a) => <Ligne key={a.id} avant={<Rond Icone={Truck} ton="gris" />} titre={dateCourte(a.date)} droite={fcfa(a.total_ttc)} sousDroite={a.statut !== 'payee' && <Statut code={a.statut} />} />)}</Bloc>}
        {peut('facture:manage') && x.soldeDu === 0 && x.soldeAPayer === 0 && <Bouton ton="texte" Icone={Archive} onClick={() => setAction('archiver')}>Retirer ce contact</Bouton>}
      </>}</Etat>
      {action === 'modifier' && t && <FormTiers t={t} genre={t.type as Genre} fermer={() => setAction(null)} />}
      {action === 'archiver' && t && <Confirmer titre={`Retirer ${t.nom} ?`} bouton="Retirer" fermer={() => setAction(null)} faire={async () => { await archiverTiers(id, t.id); rafraichir(); fermer(); }}><p>Le contact disparaît des listes. Ses factures et ses ventes sont conservées.</p></Confirmer>}
      {vente && <DetailVente venteId={vente} fermer={() => setVente(null)} />}
    </Feuille>
  );
}
const rappel = (t: TiersDetail, chez: string) => `Bonjour ${t.nom}, sauf erreur de notre part il reste ${fcfa(t.soldeDu)} à régler chez ${chez}. Merci de nous dire quand vous pouvez passer.`;
const Bloc = ({ titre, children }: { titre: string; children: React.ReactNode }) => <div><h3>{titre}</h3><div className="k-lignes" style={{ margin: '4px -12px 0' }}>{children}</div></div>;

function FormTiers({ t, genre, fermer }: { t?: Tiers; genre: Genre; fermer: () => void }) {
  const { id } = useEspace();
  const [f, setF] = useState({ nom: t?.nom ?? '', telephone: t?.telephone ?? '', email: t?.email ?? '', adresse: t?.adresse ?? '', niu: t?.niu ?? '', type: t?.type ?? genre as string });
  const envoi = useEnvoi();
  const x = (k: keyof typeof f) => ({ value: f[k], onChange: (v: string) => setF((o) => ({ ...o, [k]: v })) });
  return (
    <Formulaire titre={t ? 'Modifier le contact' : 'Nouveau contact'} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={f.nom.trim().length < 2} bouton="Enregistrer" valider={() => void envoi.lancer(async () => {
      if (t) await modifierTiers(id, t.id, { nom: f.nom.trim(), type: f.type, telephone: f.telephone.trim() || null, email: f.email.trim() || null, adresse: f.adresse.trim() || null, niu: f.niu.trim() || null });
      else await creerTiers(id, { nom: f.nom.trim(), type: f.type as Genre, telephone: f.telephone.trim() || undefined, email: f.email.trim() || undefined, adresse: f.adresse.trim() || undefined, niu: f.niu.trim() || undefined, clientUuid: crypto.randomUUID() });
      toast.success('Contact enregistré'); rafraichir(); fermer();
    })}>
      <Texte label="Nom" autoFocus={!t} maxLength={120} {...x('nom')} />
      <Liste label="C'est un" options={[{ value: 'client', label: 'Client' }, { value: 'fournisseur', label: 'Fournisseur' }, { value: 'les_deux', label: 'Les deux' }]} {...x('type')} />
      <Texte label="Téléphone" type="tel" {...x('telephone')} />
      <Texte label="Adresse" {...x('adresse')} />
      <Texte label="Email" type="email" {...x('email')} />
      <Texte label="NIU" aide="Numéro d'identifiant unique, utile sur ses factures" {...x('niu')} />
    </Formulaire>
  );
}

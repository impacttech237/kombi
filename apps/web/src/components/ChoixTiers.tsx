/** Choix d'un client ou d'un fournisseur, avec création sur place (possible hors ligne). */
import { useState } from 'react';
import { Check, UserPlus, UserRound } from 'lucide-react';
import { listerTiers, type Tiers } from '../lib/api.js';
import { useDonnees, useEnvoi } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { contient } from '../lib/format.js';
import { enregistrer } from '../offline/sync.js';
import { Attente, Bouton, Erreur, Feuille, Ligne, Pastille, Recherche, Rond, Texte } from './kit.js';

export type TiersChoisi = Pick<Tiers, 'id' | 'nom' | 'telephone'>;

export function ChampTiers({ type, value, onChange, label, facultatif }: {
  type: 'client' | 'fournisseur'; value: TiersChoisi | null; onChange: (t: TiersChoisi | null) => void; label?: string; facultatif?: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <div className="k-champ">
      <label>{label ?? (type === 'client' ? 'Client' : 'Fournisseur')}{facultatif && <span className="k-doux" style={{ fontWeight: 400 }}> (facultatif)</span>}</label>
      <div className="k-saisie" style={{ padding: 4 }}>
        <Ligne avant={value ? <Pastille nom={value.nom} /> : <Rond Icone={UserRound} ton="gris" />} titre={value?.nom ?? 'Choisir'} detail={value?.telephone}
          droite={value && facultatif ? undefined : <span className="k-lien">{value ? 'Changer' : ''}</span>} onClick={() => setOuvert(true)} />
      </div>
      {value && facultatif && <button type="button" className="k-lien" onClick={() => onChange(null)}>Retirer</button>}
      {ouvert && <ChoixTiers type={type} choisi={value?.id} fermer={() => setOuvert(false)} choisir={(t) => { onChange(t); setOuvert(false); }} />}
    </div>
  );
}

export function ChoixTiers({ type, choisi, choisir, fermer }: { type: 'client' | 'fournisseur'; choisi?: string; choisir: (t: TiersChoisi) => void; fermer: () => void }) {
  const { id, peut } = useEspace();
  const tiers = useDonnees(id, 'tiers', listerTiers);
  const [q, setQ] = useState('');
  const [creer, setCreer] = useState(false);
  const [tel, setTel] = useState('');
  const envoi = useEnvoi();
  const mot = type === 'client' ? 'client' : 'fournisseur';
  const trouves = (tiers.data ?? []).filter((t) => t.type === type || t.type === 'les_deux').filter((t) => !q || contient(t.nom, q) || (t.telephone ?? '').includes(q));

  async function valider() {
    const nom = q.trim();
    if (nom.length < 2) { envoi.setErreur('Écris le nom'); return; }
    // Sans réseau, le contact n'a pas encore d'identifiant serveur : son clientUuid en tient lieu.
    await envoi.lancer(async () => {
      const uuid = crypto.randomUUID();
      const r = await enregistrer<{ tiersId: string }>(id, 'tiers', { nom, telephone: tel.trim() || undefined, type }, uuid);
      const t = { id: r?.tiersId ?? uuid, nom, telephone: tel.trim() || null };
      void tiers.relire([...(tiers.data ?? []), { ...t, type, niu: null, email: null, adresse: null }], { revalidate: !!r });
      choisir(t);
    });
  }
  return (
    <Feuille titre={type === 'client' ? 'Choisir un client' : 'Choisir un fournisseur'} fermer={fermer} pied={creer ? <>
      {envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}
      <Bouton bloc charge={envoi.charge} onClick={() => void valider()}>Ajouter ce {mot}</Bouton>
    </> : peut('tiers:manage') && <Bouton bloc ton="doux" Icone={UserPlus} onClick={() => setCreer(true)}>Nouveau {mot}</Bouton>}>
      {creer ? (
        <form className="k-form" onSubmit={(e) => { e.preventDefault(); void valider(); }}>
          <Texte label="Nom" value={q} onChange={setQ} autoFocus required />
          <Texte label="Téléphone" value={tel} onChange={setTel} type="tel" aide="Sert à envoyer reçus et rappels sur WhatsApp" />
          <button type="submit" hidden />
        </form>
      ) : <>
        <Recherche value={q} onChange={setQ} placeholder="Nom ou téléphone" autoFocus />
        <div className="k-lignes">
          {tiers.charge ? <Attente /> : trouves.map((t) => (
            <Ligne key={t.id} avant={<Pastille nom={t.nom} />} titre={t.nom} detail={t.telephone} droite={t.id === choisi && <Check className="k-vert" />} onClick={() => choisir(t)} />
          ))}
          {!tiers.charge && !trouves.length && <p className="k-doux" style={{ padding: 12 }}>{q ? `Aucun ${mot} à ce nom.` : `Aucun ${mot} pour le moment.`}</p>}
        </div>
      </>}
    </Feuille>
  );
}

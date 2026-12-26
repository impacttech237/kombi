import { BriefcaseBusiness, Layers, Store } from 'lucide-react-native';
import { useState } from 'react';
import { creerEntreprise, majParametresEntreprise } from '../commun/api';
import { useEnvoi } from '../lib/donnees';
import { useSession } from '../lib/session';
import { Bascule, Bouton, Carte, Erreur, Ligne, Liste, Rond, T, Texte } from './kit';

const SECTEURS = [
  { code: 'commerce', nom: 'Je vends des articles', detail: 'Boutique, dépôt, supérette, pharmacie', Icone: Store, nature: 'negoce' },
  { code: 'service', nom: 'Je rends des services', detail: 'Coiffure, transport, conseil, dépannage', Icone: BriefcaseBusiness, nature: 'service' },
  { code: 'mixte', nom: 'Les deux', detail: 'Restaurant, atelier, garage', Icone: Layers, nature: 'artisanal' },
];
const NATURES = [{ value: 'negoce', label: 'Commerce, achat et revente' }, { value: 'artisanal', label: 'Artisanat, fabrication' }, { value: 'service', label: 'Prestation de service' }, { value: 'liberale', label: 'Profession libérale' }];

/** Deux questions, puis on entre. Le reste se règle plus tard. */
export function NouvelleEntreprise({ fini }: { fini?: () => void }) {
  const { recharger, changer } = useSession();
  const [secteur, setSecteur] = useState<(typeof SECTEURS)[number] | null>(null);
  const [nom, setNom] = useState(''); const [nature, setNature] = useState(''); const [niu, setNiu] = useState(''); const [cga, setCga] = useState(false);
  const envoi = useEnvoi();
  if (!secteur) return <><T s="titre">Que fait ton entreprise ?</T><Carte nue>{SECTEURS.map((s) => <Ligne key={s.code} avant={<Rond Icone={s.Icone} />} titre={s.nom} detail={s.detail} onClick={() => { setSecteur(s); setNature(s.nature); }} />)}</Carte></>;
  return <>
    <T s="titre">Présente-la</T>
    <Texte label="Nom de l'entreprise" value={nom} onChange={setNom} maxLength={120} autoCapitalize="words" />
    <Liste label="Activité" value={nature} onChange={setNature} options={NATURES} aide="Sert à calculer ton impôt" />
    <Texte label="NIU" value={niu} onChange={setNiu} autoCapitalize="characters" aide="Facultatif, tu pourras l'ajouter plus tard" />
    <Bascule label="Adhérent d'un centre de gestion agréé" detail="Réduit ton impôt de moitié au régime IGS. Laisse sur non si tu ne sais pas." value={cga} onChange={setCga} />
    {!!envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}
    <Bouton bloc charge={envoi.charge} disabled={!nom.trim()} onClick={() => void envoi.lancer(async () => {
      const { entrepriseId } = await creerEntreprise({ raisonSociale: nom.trim(), secteur: secteur.code, natureActivite: nature, niu: niu.trim() || undefined });
      if (cga) await majParametresEntreprise(entrepriseId, { adherentCga: true }).catch(() => {});
      changer(entrepriseId); await recharger(); fini?.();
    })}>Ouvrir mon espace</Bouton>
    <Bouton bloc ton="texte" onClick={() => setSecteur(null)}>Retour</Bouton>
  </>;
}

import { useState } from 'react';
import { ArrowLeft, BriefcaseBusiness, Layers, Store } from 'lucide-react';
import { creerEntreprise, majParametresEntreprise } from '../lib/api.js';
import { useEnvoi } from '../lib/donnees.js';
import { Bascule, Bouton, Erreur, Ligne, Liste, Rond, Texte } from '../components/kit.js';
import { Marque } from '../components/Marque.js';

const SECTEURS = [
  { code: 'commerce', nom: 'Je vends des articles', detail: 'Boutique, dépôt, supérette, pharmacie', Icone: Store, nature: 'negoce' },
  { code: 'service', nom: 'Je rends des services', detail: 'Coiffure, transport, conseil, dépannage', Icone: BriefcaseBusiness, nature: 'service' },
  { code: 'mixte', nom: 'Les deux', detail: 'Restaurant, atelier, garage', Icone: Layers, nature: 'artisanal' },
];
const NATURES = [{ value: 'negoce', label: 'Commerce, achat et revente' }, { value: 'artisanal', label: 'Artisanat, fabrication' }, { value: 'service', label: 'Prestation de service' }, { value: 'liberale', label: 'Profession libérale' }];

/** Deux questions, puis on entre. Le reste se règle plus tard. */
export function Bienvenue({ cree, annuler }: { cree: (id: string) => void; annuler?: () => void }) {
  const [secteur, setSecteur] = useState<(typeof SECTEURS)[number] | null>(null);
  const [nom, setNom] = useState(''); const [nature, setNature] = useState(''); const [niu, setNiu] = useState(''); const [cga, setCga] = useState(false);
  const envoi = useEnvoi();
  const retour = secteur ? () => setSecteur(null) : annuler;
  return (
    <div className="k-demarrage"><div style={{ width: 'min(520px, 100%)', padding: 20 }} className="k-pile">
      <div className="k-rang">{retour && <button className="k-ico" onClick={retour} aria-label="Retour"><ArrowLeft /></button>}<Marque taille={44} /></div>
      {!secteur ? <>
        <h1 style={{ fontSize: 28 }}>Que fait ton entreprise ?</h1>
        <div className="k-carte nue">{SECTEURS.map((s) => <Ligne key={s.code} avant={<Rond Icone={s.Icone} />} titre={s.nom} detail={s.detail} onClick={() => { setSecteur(s); setNature(s.nature); }} />)}</div>
      </> : <form className="k-form" onSubmit={(e) => { e.preventDefault(); void envoi.lancer(async () => {
        const { entrepriseId } = await creerEntreprise({ raisonSociale: nom.trim(), secteur: secteur.code, natureActivite: nature, niu: niu.trim() || undefined });
        if (cga) await majParametresEntreprise(entrepriseId, { adherentCga: true }).catch(() => {});
        cree(entrepriseId);
      }); }}>
        <h1 style={{ fontSize: 28 }}>Présente-la</h1>
        <Texte label="Nom de l'entreprise" value={nom} onChange={setNom} autoFocus required maxLength={120} />
        <Liste label="Activité" value={nature} onChange={setNature} options={NATURES} aide="Sert à calculer ton impôt" />
        <Texte label="NIU" value={niu} onChange={setNiu} aide="Facultatif, tu pourras l'ajouter plus tard" />
        <Bascule label="Adhérent d'un centre de gestion agréé" detail="Réduit ton impôt de moitié au régime IGS. Laisse sur non si tu ne sais pas." value={cga} onChange={setCga} />
        {envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}
        <Bouton bloc type="submit" charge={envoi.charge} disabled={!nom.trim()}>Ouvrir mon espace</Bouton>
      </form>}
    </div></div>
  );
}

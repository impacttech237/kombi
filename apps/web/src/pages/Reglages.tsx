import { useState } from 'react';
import { toast } from 'sonner';
import { getParametresEntreprise, majParametresEntreprise, type ParametresEntreprise } from '../lib/api.js';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { Bascule, Bouton, Carte, Champ, Erreur, Etat, Fiche, Page, Texte } from '../components/kit.js';

const REGIMES: Record<string, string> = { igs: 'IGS, forfait sans TVA', reel_simplifie: 'Réel simplifié', reel_normal: 'Réel normal' };
export function Reglages() {
  const { id } = useEspace();
  const p = useDonnees(id, 'parametres', getParametresEntreprise);
  return <Page titre="Entreprise"><Etat d={p}>{(x) => <Form p={x} />}</Etat></Page>;
}
function Form({ p }: { p: ParametresEntreprise }) {
  const { id, recharger } = useEspace();
  const [f, setF] = useState({ nom: p.raison_sociale, niu: p.niu ?? '', cga: !!p.adherent_cga, tva: !!p.assujetti_tva, entete: p.en_tete_facture ?? '', note: p.note_facture ?? '', couleur: p.couleur_facture ?? '#0B7F51' });
  const envoi = useEnvoi();
  const mettre = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((o) => ({ ...o, [k]: v }));
  return <form className="k-pile" onSubmit={(e) => { e.preventDefault(); void envoi.lancer(async () => {
    await majParametresEntreprise(id, { raisonSociale: f.nom.trim(), niu: f.niu.trim() || null, adherentCga: f.cga, ...(p.regime_fiscal !== 'igs' && { assujettiTva: f.tva }), enTeteFacture: f.entete.trim() || null, noteFacture: f.note.trim() || null, couleurFacture: f.couleur });
    await recharger(); rafraichir(); toast.success('Réglages enregistrés');
  }); }}>
    <div className="k-grille k-g2">
      <Carte titre="Identité et impôts"><div className="k-form">
        <Texte label="Nom de l'entreprise" value={f.nom} onChange={mettre('nom')} required maxLength={120} /><Texte label="NIU" value={f.niu} onChange={mettre('niu')} aide="Numéro d'identifiant unique, imprimé sur les factures" />
        <Fiche lignes={[['Régime fiscal', REGIMES[p.regime_fiscal] ?? p.regime_fiscal]]} />
        <p className="k-doux" style={{ marginTop: -8 }}>Kombi change le régime tout seul quand ton chiffre d'affaires dépasse le seuil légal.</p>
        <Bascule label="Adhérent d'un centre de gestion agréé" detail="Réduit ton impôt de moitié au régime IGS" value={f.cga} onChange={mettre('cga')} />
        {p.regime_fiscal !== 'igs' && <Bascule label="Je facture la TVA" detail="19,25 % ajoutés à tes ventes et factures" value={f.tva} onChange={mettre('tva')} />}
      </div></Carte>
      <Carte titre="Mes factures"><div className="k-form">
        <Champ label="Sous le nom de l'entreprise" aide="Adresse, téléphone, registre du commerce">{(i) => <textarea id={i} rows={3} maxLength={300} value={f.entete} onChange={(e) => mettre('entete')(e.target.value)} />}</Champ>
        <Champ label="En bas de la facture" aide="Conditions, numéro de paiement mobile, remerciement">{(i) => <textarea id={i} rows={3} maxLength={300} value={f.note} onChange={(e) => mettre('note')(e.target.value)} />}</Champ>
        <Champ label="Couleur">{(i) => <input id={i} type="color" value={f.couleur} onChange={(e) => mettre('couleur')(e.target.value)} style={{ width: 80, height: 48, border: 0, background: 'none', padding: 0 }} />}</Champ>
      </div></Carte>
    </div>
    {envoi.erreur && <Erreur>{envoi.erreur}</Erreur>}
    <div><Bouton type="submit" charge={envoi.charge}>Enregistrer</Bouton></div>
  </form>;
}

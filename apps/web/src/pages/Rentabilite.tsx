import { useState } from 'react';
import { listerMargeClients, listerMargeProduits } from '../lib/api.js';
import { useDonnees } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { nombre } from '../lib/format.js';
import { Carte, Etat, Onglets, Page, Vide } from '../components/kit.js';
import { Tableau } from './Rapports.js';

const Taux = ({ v }: { v: number | null }) => <span className={v === null ? '' : v < 0 ? 'k-rouge' : v < 10 ? 'k-ambre' : 'k-vert'}>{v === null ? '' : `${Math.round(v)} %`}</span>;

export function Rentabilite() {
  const { id } = useEspace();
  const [vue, setVue] = useState<'articles' | 'clients'>('articles');
  const produits = useDonnees(id, 'marge-produits', listerMargeProduits);
  const clients = useDonnees(vue === 'clients' && id, 'marge-clients', listerMargeClients);
  return (
    <Page titre="Rentabilité" detail="Ce que chaque article et chaque client te rapporte vraiment, une fois le coût retiré">
      <Onglets label="Classer par" value={vue} onChange={setVue} options={[{ value: 'articles', label: 'Par article' }, { value: 'clients', label: 'Par client' }]} />
      <Carte>{vue === 'articles'
        ? <Etat d={produits}>{(l) => l.length ? <Tableau tete={['Article', 'Vendus', 'Ventes', 'Coût', 'Gain', 'Taux']} lignes={l.map((p) => [p.designation, nombre(p.quantite), nombre(p.ca_ht), nombre(p.cogs), nombre(p.marge), <Taux key="t" v={p.margePct} />])} /> : <Vide titre="Pas encore de vente" />}</Etat>
        : <Etat d={clients}>{(l) => l.length ? <Tableau tete={['Client', 'Ventes', 'Montant', 'Coût', 'Gain', 'Taux']} lignes={l.map((c) => [c.nom, nombre(c.nb_ventes), nombre(c.ca_ht), nombre(c.cogs), nombre(c.marge), <Taux key="t" v={c.margePct} />])} /> : <Vide titre="Pas encore de vente" />}</Etat>}</Carte>
    </Page>
  );
}

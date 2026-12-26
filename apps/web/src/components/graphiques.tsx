/** Graphiques. La bibliothèque de tracé (lourde) n'est chargée qu'au premier graphique affiché. */
import { lazy, Suspense, type ComponentProps } from 'react';
import { fcfa } from '../lib/format.js';

const B = lazy(() => import('./courbes.js').then((m) => ({ default: m.Barres })));
const E = lazy(() => import('./courbes.js').then((m) => ({ default: m.EntreesSorties })));
const place = (h: number) => <div className="k-attente-bloc" style={{ height: h }} />;
export const Barres = (p: ComponentProps<typeof B>) => <Suspense fallback={place(p.hauteur ?? 210)}><B {...p} /></Suspense>;
export const EntreesSorties = (p: ComponentProps<typeof E>) => <Suspense fallback={place(p.hauteur ?? 230)}><E {...p} /></Suspense>;

/** Classement : nom, montant, part du total. Plus lisible qu'un camembert dès quatre postes. */
export function Classement({ data, max = 8, ouvrir }: { data: { cle: string; nom: string; valeur: number }[]; max?: number; ouvrir?: (cle: string) => void }) {
  const total = data.reduce((s, d) => s + Math.max(0, d.valeur), 0) || 1;
  const haut = Math.max(1, ...data.map((d) => d.valeur));
  return (
    <div className="k-classement">{data.slice(0, max).map((d) => {
      const dedans = <>
        <span>{d.nom}</span><b>{fcfa(d.valeur)}</b><small>{Math.round((Math.max(0, d.valeur) / total) * 100)} %</small>
        <div className="k-jauge"><i style={{ width: `${Math.max(1, (d.valeur / haut) * 100)}%` }} /></div>
      </>;
      return ouvrir ? <button key={d.cle} onClick={() => ouvrir(d.cle)}>{dedans}</button> : <div key={d.cle}>{dedans}</div>;
    })}</div>
  );
}

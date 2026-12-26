/** Graphiques (Recharts). Une seule teinte par série, valeurs toujours écrites à côté ou au survol. */
import { Bar, BarChart, CartesianGrid, Cell, Line, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from 'recharts';
import { abrege, fcfa } from '../lib/format.js';

const texte = { fill: 'var(--k-muted)', fontSize: 12.5, fontFamily: 'var(--font-sans)' };
const bulle = {
  contentStyle: { background: 'var(--k-ink)', color: 'var(--k-canvas)', border: 0, borderRadius: 12, fontSize: 14, padding: '8px 12px' },
  itemStyle: { color: 'inherit', padding: 0 }, labelStyle: { color: 'inherit', fontWeight: 600 }, cursor: { fill: 'var(--k-surface-soft)' },
};

/** Barres verticales ; `accent` = indice mis en avant (aujourd'hui, mois en cours). */
export function Barres({ data, hauteur = 210, accent, nom = 'Total', repere }: {
  data: { label: string; valeur: number }[]; hauteur?: number; accent?: number; nom?: string; repere?: { valeur: number; label: string };
}) {
  return (
    <ResponsiveContainer width="100%" height={hauteur}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--k-line-soft)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={texte} interval="preserveStartEnd" />
        <YAxis width={48} tickLine={false} axisLine={false} tick={texte} tickFormatter={abrege} tickCount={4} />
        <Tooltip {...bulle} formatter={(v) => [fcfa(Number(v)), nom]} />
        {repere && <ReferenceLine y={repere.valeur} stroke="var(--k-danger)" strokeDasharray="5 4" label={{ value: repere.label, position: 'insideTopRight', ...texte }} />}
        <Bar dataKey="valeur" radius={[7, 7, 2, 2]} maxBarSize={46} isAnimationActive={false}>
          {data.map((d, i) => <Cell key={d.label + i} fill="var(--k-lime)" fillOpacity={accent === undefined || accent === i ? 1 : 0.42} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Entrées et sorties par jour, avec le solde du jour en ligne. */
export function EntreesSorties({ data, hauteur = 230 }: { data: { label: string; entrees: number; sorties: number }[]; hauteur?: number }) {
  return (
    <ResponsiveContainer width="100%" height={hauteur}>
      <ComposedChart data={data.map((d) => ({ ...d, net: d.entrees - d.sorties }))} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--k-line-soft)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={texte} interval="preserveStartEnd" />
        <YAxis width={48} tickLine={false} axisLine={false} tick={texte} tickFormatter={abrege} tickCount={4} />
        <Tooltip {...bulle} formatter={(v, n) => [fcfa(Number(v)), n]} />
        <Bar dataKey="entrees" name="Entrées" fill="var(--k-lime)" radius={[6, 6, 2, 2]} maxBarSize={22} isAnimationActive={false} />
        <Bar dataKey="sorties" name="Sorties" fill="var(--k-orange)" radius={[6, 6, 2, 2]} maxBarSize={22} isAnimationActive={false} />
        <Line dataKey="net" name="Différence" stroke="var(--k-ink)" strokeWidth={2} dot={false} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

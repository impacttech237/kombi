/** Une vraie petite caisse à essayer dans la page. Tout reste dans le navigateur : rien n'est enregistré. */
import { useEffect, useRef, useState } from 'react';
import { Banknote, Check, CloudOff, CupSoda, Droplets, Milk, RotateCcw, Smartphone, Sparkles, Wheat, Wifi, Candy, type LucideIcon } from 'lucide-react';
import { fcfa } from '../lib/format.js';

interface Article { id: string; nom: string; prix: number; cout: number; stock: number; Icone: LucideIcon }
const ARTICLES: Article[] = [
  { id: 'riz', nom: 'Riz 25 kg', prix: 16500, cout: 14200, stock: 12, Icone: Wheat },
  { id: 'huile', nom: 'Huile 5 L', prix: 7500, cout: 6300, stock: 9, Icone: Droplets },
  { id: 'lait', nom: 'Lait 400 g', prix: 3200, cout: 2700, stock: 24, Icone: Milk },
  { id: 'savon', nom: 'Savon', prix: 400, cout: 290, stock: 40, Icone: Sparkles },
  { id: 'eau', nom: 'Eau 1,5 L', prix: 500, cout: 320, stock: 36, Icone: CupSoda },
  { id: 'sucre', nom: 'Sucre 1 kg', prix: 850, cout: 700, stock: 18, Icone: Candy },
];
const MODES = [{ id: 'especes', nom: 'Espèces', Icone: Banknote }, { id: 'momo', nom: 'MTN MoMo', Icone: Smartphone }, { id: 'om', nom: 'Orange Money', Icone: Smartphone }] as const;
type Mode = (typeof MODES)[number]['id'];
const VIDE = { ventes: 0, cout: 0, argent: { especes: 0, momo: 0, om: 0 } as Record<Mode, number>, sorti: {} as Record<string, number> };

/** Le nombre file vers sa nouvelle valeur. */
function Defile({ n }: { n: number }) {
  const [v, setV] = useState(n);
  const de = useRef(n);
  useEffect(() => {
    const a = de.current, t0 = performance.now(); let id = 0;
    if (a === n) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { de.current = n; setV(n); return; }
    const pas = (t: number) => { const p = Math.min(1, (t - t0) / 600), x = Math.round(a + (n - a) * (1 - (1 - p) ** 4)); de.current = x; setV(x); if (p < 1) id = requestAnimationFrame(pas); };
    id = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(id);
  }, [n]);
  return <>{fcfa(v)}</>;
}

export function Essai({ content }: { content: () => void }) {
  const [panier, setPanier] = useState<Record<string, number>>({});
  const [mode, setMode] = useState<Mode>('especes');
  const [bilan, setBilan] = useState(VIDE);
  const [ligne, setLigne] = useState(true);
  const [attente, setAttente] = useState(0);
  const [mot, setMot] = useState('Touche un article pour commencer.');
  const lignes = ARTICLES.filter((a) => panier[a.id]);
  const total = lignes.reduce((s, a) => s + a.prix * panier[a.id]!, 0);
  const reste = (a: Article) => a.stock - (bilan.sorti[a.id] ?? 0) - (panier[a.id] ?? 0);

  function encaisser() {
    if (!total) return;
    const cout = lignes.reduce((s, a) => s + a.cout * panier[a.id]!, 0);
    setBilan((b) => ({
      ventes: b.ventes + total, cout: b.cout + cout, argent: { ...b.argent, [mode]: b.argent[mode] + total },
      sorti: lignes.reduce((s, a) => ({ ...s, [a.id]: (s[a.id] ?? 0) + panier[a.id]! }), b.sorti),
    }));
    setPanier({}); content();
    if (ligne) setMot('Vendu. Regarde à droite : tout est déjà à jour.');
    else { setAttente((n) => n + 1); setMot('Vendu, sans internet. La vente est gardée sur ton appareil.'); }
  }
  function basculer() {
    if (ligne) { setLigne(false); setMot('Internet est coupé. Vas-y, vends quand même.'); return; }
    setLigne(true);
    setMot(attente ? `Internet est revenu : ${attente > 1 ? `${attente} ventes envoyées` : 'ta vente est partie'}, rien en double.` : 'Internet est revenu.');
    if (attente) content();
    setAttente(0);
  }
  const recommencer = () => { setPanier({}); setBilan(VIDE); setLigne(true); setAttente(0); setMot('Touche un article pour commencer.'); };
  const bouges = ARTICLES.filter((a) => bilan.sorti[a.id]).slice(0, 3);

  return (
    <div className="v-essai" data-coupe={!ligne || undefined}>
      <div className="v-essai-g">
        <div className="v-essai-h">
          <p role="status">{mot}</p>
          <button type="button" role="switch" aria-checked={ligne} className="v-net" onClick={basculer}>
            {ligne ? <Wifi /> : <CloudOff />}<span>{ligne ? 'Couper internet' : 'Rétablir internet'}</span>
          </button>
        </div>
        <div className="v-articles">
          {ARTICLES.map((a) => (
            <button type="button" key={a.id} disabled={reste(a) <= 0} onClick={() => setPanier((p) => ({ ...p, [a.id]: (p[a.id] ?? 0) + 1 }))}>
              <a.Icone /><b>{a.nom}</b><span>{fcfa(a.prix)}</span>
              {panier[a.id] ? <i key={panier[a.id]}>{panier[a.id]}</i> : null}
            </button>
          ))}
        </div>
        <div className="v-modes" role="group" aria-label="Moyen de paiement">
          {MODES.map((m) => <button type="button" key={m.id} aria-pressed={mode === m.id} onClick={() => setMode(m.id)}><m.Icone />{m.nom}</button>)}
        </div>
        <button type="button" className="v-encaisser" disabled={!total} onClick={encaisser}>{total ? <>Encaisser <b>{fcfa(total)}</b></> : 'Choisis un article'}</button>
      </div>
      <div className="v-essai-d" aria-live="off">
        <dl>
          <div><dt>Ton argent</dt><dd><Defile n={bilan.ventes} /></dd></div>
          {MODES.map((m) => <div key={m.id} className="petit"><dt>{m.nom}</dt><dd><Defile n={bilan.argent[m.id]} /></dd></div>)}
        </dl>
        <dl>
          <div><dt>Ton stock</dt><dd>{bouges.length ? '' : 'complet'}</dd></div>
          {bouges.map((a) => <div key={a.id} className="petit"><dt>{a.nom}</dt><dd>{a.stock} → {a.stock - bilan.sorti[a.id]!}</dd></div>)}
        </dl>
        <dl>
          <div><dt>Ton gain</dt><dd><Defile n={bilan.ventes - bilan.cout} /></dd></div>
          <div className="petit"><dt>Ventes, compte 701</dt><dd><Defile n={bilan.ventes} /></dd></div>
          <div className="petit"><dt>Coût des articles, compte 6031</dt><dd><Defile n={bilan.cout} /></dd></div>
        </dl>
        <p className="v-essai-p">{attente ? <><CloudOff />{attente > 1 ? `${attente} ventes attendent` : '1 vente attend'} internet</> : <><Check />{ligne ? 'Tout est enregistré' : 'Prêt à vendre sans internet'}</>}</p>
        <button type="button" className="v-reco" onClick={recommencer}><RotateCcw />Recommencer</button>
      </div>
    </div>
  );
}

/** Briques d'écran communes à toute l'application. Le style est dans theme.css (.k-*). */
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowLeft, Inbox, LoaderCircle, Search, TriangleAlert, WifiOff, X, type LucideIcon } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { MOYENS, STATUTS, nombre } from '../lib/format.js';

export function Page({ titre, detail, retour, actions, large, children }: {
  titre: string; detail?: ReactNode; retour?: string; actions?: ReactNode; large?: boolean; children: ReactNode;
}) {
  const aller = useNavigate();
  return (
    <div className={`k-page${large ? ' large' : ''}`}>
      <header className="k-entete">
        {retour && <button className="k-ico" onClick={() => aller(retour)} aria-label="Retour"><ArrowLeft /></button>}
        <div className="k-entete-t"><h1>{titre}</h1>{detail && <p>{detail}</p>}</div>
        {actions && <div className="k-entete-a">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

export function Carte({ titre, action, children, className = '', nue }: {
  titre?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; nue?: boolean;
}) {
  return (
    <section className={`k-carte ${nue ? 'nue' : ''} ${className}`}>
      {(titre || action) && <div className="k-carte-t"><h2>{titre}</h2>{action}</div>}
      {children}
    </section>
  );
}

export function Bouton({ children, Icone, charge, ton = 'principal', bloc, petit, type = 'button', ...reste }: {
  children?: ReactNode; Icone?: LucideIcon; charge?: boolean; ton?: 'principal' | 'doux' | 'texte' | 'danger'; bloc?: boolean; petit?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={`k-bouton ${ton}${bloc ? ' bloc' : ''}${petit ? ' petit' : ''}`} {...reste} disabled={reste.disabled || charge}>
      {charge ? <LoaderCircle className="k-tourne" /> : Icone && <Icone />}{children}
    </button>
  );
}

export function Champ({ label, aide, children }: { label: string; aide?: ReactNode; children: (id: string) => ReactNode }) {
  const id = useId();
  return <div className="k-champ"><label htmlFor={id}>{label}</label>{children(id)}{aide && <small>{aide}</small>}</div>;
}
type Entree = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & { label: string; aide?: ReactNode; value: string; onChange: (v: string) => void };
export function Texte({ label, aide, value, onChange, ...x }: Entree) {
  return <Champ label={label} aide={aide}>{(id) => <input id={id} value={value} onChange={(e) => onChange(e.target.value)} {...x} />}</Champ>;
}
/** Entier (quantité ou francs) : clavier numérique, milliers séparés, valeur rendue en chiffres nus. */
export function Entier({ label, aide, value, onChange, suffixe, ...x }: Entree & { suffixe?: string }) {
  return (
    <Champ label={label} aide={aide}>{(id) => (
      <span className="k-entier">
        <input id={id} inputMode="numeric" autoComplete="off" value={value ? nombre(Number(value)) : value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 12))} {...x} />
        {suffixe && <i>{suffixe}</i>}
      </span>
    )}</Champ>
  );
}
export const Montant = (p: Entree) => <Entier suffixe="FCFA" {...p} />;
export function Liste({ label, aide, value, onChange, options, ...x }: {
  label: string; aide?: ReactNode; value: string; onChange: (v: string) => void; options: { value: string; label: string }[];
} & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'>) {
  return (
    <Champ label={label} aide={aide}>{(id) => (
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} {...x}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    )}</Champ>
  );
}
export function Bascule({ label, detail, value, onChange, disabled }: { label: string; detail?: ReactNode; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="k-bascule">
      <span><b>{label}</b>{detail && <small>{detail}</small>}</span>
      <input type="checkbox" role="switch" checked={value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
export function Recherche({ value, onChange, placeholder, ...x }: { value: string; onChange: (v: string) => void; placeholder: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  return (
    <div className="k-cherche"><Search aria-hidden />
      <input type="search" value={value} aria-label={placeholder} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} {...x} />
    </div>
  );
}
export function Onglets<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; nb?: number }[]; label: string;
}) {
  return (
    <div className="k-onglets" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}{o.nb !== undefined && o.nb > 0 && <span>{nombre(o.nb)}</span>}
        </button>
      ))}
    </div>
  );
}
export function ChoixMoyen({ value, onChange, sans = [] }: { value: string; onChange: (v: string) => void; sans?: string[] }) {
  return (
    <fieldset className="k-moyens"><legend>Moyen de paiement</legend>
      {MOYENS.filter((m) => !sans.includes(m.code)).map((m) => (
        <button type="button" key={m.code} aria-pressed={value === m.code} onClick={() => onChange(m.code)}>
          <m.Icone style={{ color: m.couleur }} />{m.nom}
        </button>
      ))}
    </fieldset>
  );
}

/** Panneau de saisie : feuille qui monte du bas sur téléphone, volet à droite sur ordinateur. */
export function Feuille({ titre, detail, fermer, pied, children, large }: {
  titre: string; detail?: ReactNode; fermer: () => void; pied?: ReactNode; children: ReactNode; large?: boolean;
}) {
  return (
    <Dialog.Root open onOpenChange={(o) => { if (!o) fermer(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="k-voile" />
        <Dialog.Content className={`k-feuille${large ? ' large' : ''}`} aria-describedby={undefined}>
          <div className="k-feuille-t">
            <div><Dialog.Title>{titre}</Dialog.Title>{detail && <p>{detail}</p>}</div>
            <Dialog.Close className="k-ico" aria-label="Fermer"><X /></Dialog.Close>
          </div>
          <div className="k-feuille-c">{children}</div>
          {pied && <div className="k-feuille-p">{pied}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
/** Formulaire dans une feuille : validation à la touche Entrée, erreur au-dessus du bouton. */
export function Formulaire({ titre, detail, fermer, valider, bouton, charge, erreur, bloque, danger, large, children }: {
  titre: string; detail?: ReactNode; fermer: () => void; valider: () => void; bouton: string; charge: boolean; erreur?: string; bloque?: boolean; danger?: boolean; large?: boolean; children?: ReactNode;
}) {
  const id = useId();
  return (
    <Feuille titre={titre} detail={detail} fermer={fermer} large={large} pied={<>
      {erreur && <Erreur>{erreur}</Erreur>}
      <Bouton bloc type="submit" form={id} charge={charge} disabled={bloque} ton={danger ? 'danger' : 'principal'}>{bouton}</Bouton>
    </>}>
      <form id={id} className="k-form" onSubmit={(e) => { e.preventDefault(); if (!charge && !bloque) valider(); }}>{children}</form>
    </Feuille>
  );
}
export function Confirmer({ titre, children, bouton, faire, fermer }: { titre: string; children: ReactNode; bouton: string; faire: () => Promise<unknown>; fermer: () => void }) {
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState('');
  return (
    <Formulaire titre={titre} fermer={fermer} bouton={bouton} charge={charge} erreur={erreur} danger valider={async () => {
      setCharge(true); setErreur('');
      try { await faire(); fermer(); } catch (e) { setErreur(e instanceof Error ? e.message : 'Une erreur est survenue'); } finally { setCharge(false); }
    }}><div className="k-prose">{children}</div></Formulaire>
  );
}

export const Erreur = ({ children }: { children: ReactNode }) => <p className="k-erreur" role="alert"><TriangleAlert aria-hidden />{children}</p>;
export function Vide({ Icone = Inbox, titre, children, action }: { Icone?: LucideIcon; titre: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="k-vide"><span><Icone /></span><b>{titre}</b>{children && <p>{children}</p>}{action}</div>;
}
export const Attente = ({ lignes = 4 }: { lignes?: number }) => (
  <div className="k-squelette" role="status" aria-label="Chargement">{Array.from({ length: lignes }, (_, i) => <i key={i} />)}</div>
);
/** Chargement, panne ou contenu — la même réponse partout. */
export function Etat<T>({ d, children, lignes }: { d: { data: T | undefined; erreur: string; charge: boolean; relire: () => void }; children: (data: T) => ReactNode; lignes?: number }) {
  if (d.data !== undefined) return <>{children(d.data)}</>;
  if (d.erreur) return <Vide Icone={WifiOff} titre="Impossible d'afficher ces données" action={<Bouton ton="doux" onClick={() => d.relire()}>Réessayer</Bouton>}>{d.erreur}</Vide>;
  return <Attente lignes={lignes} />;
}

export const Badge = ({ ton = 'neutre', children }: { ton?: 'ok' | 'attente' | 'alerte' | 'neutre'; children: ReactNode }) => <span className={`k-badge ${ton}`}>{children}</span>;
export const Statut = ({ code, retard }: { code: string; retard?: boolean }) => {
  const s = retard ? STATUTS.en_retard! : STATUTS[code] ?? { nom: code, ton: 'neutre' as const };
  return <Badge ton={s.ton}>{s.nom}</Badge>;
};
const TEINTES = ['#1f7a50', '#a5511b', '#2c6aa8', '#7a4fb0', '#9a3f66', '#0f7575', '#7b6413', '#4d5fb8'];
export function Pastille({ nom, taille = 38 }: { nom: string; taille?: number }) {
  const initiales = nom.trim().split(/\s+/).slice(0, 2).map((m) => m[0]).join('').toUpperCase();
  const c = TEINTES[[...nom].reduce((s, l) => s + l.charCodeAt(0), 0) % TEINTES.length]!;
  return <span className="k-pastille" aria-hidden style={{ width: taille, height: taille, fontSize: taille * 0.36, background: c }}>{initiales}</span>;
}
/** Ligne de liste cliquable. */
export function Ligne({ avant, titre, detail, droite, sousDroite, onClick, className = '' }: {
  avant?: ReactNode; titre: ReactNode; detail?: ReactNode; droite?: ReactNode; sousDroite?: ReactNode; onClick?: () => void; className?: string;
}) {
  const dedans = <>{avant}<span className="k-ligne-m"><b>{titre}</b>{detail && <small>{detail}</small>}</span>
    {(droite || sousDroite) && <span className="k-ligne-d">{droite}{sousDroite && <small>{sousDroite}</small>}</span>}</>;
  return onClick ? <button className={`k-ligne ${className}`} onClick={onClick}>{dedans}</button> : <div className={`k-ligne ${className}`}>{dedans}</div>;
}
export const Rond = ({ Icone, ton = 'vert', couleur }: { Icone: LucideIcon; ton?: 'vert' | 'rouge' | 'ambre' | 'gris'; couleur?: string }) =>
  <span className={`k-rond ${ton}`} style={couleur ? { color: couleur } : undefined}><Icone /></span>;
export const Chiffre = ({ nom, valeur, ton, detail }: { nom: string; valeur: ReactNode; ton?: 'ok' | 'alerte' | 'attente'; detail?: ReactNode }) =>
  <div className="k-chiffre"><span>{nom}</span><b className={ton}>{valeur}</b>{detail && <small>{detail}</small>}</div>;
/** Détail « libellé … valeur ». */
export const Fiche = ({ lignes }: { lignes: ([string, ReactNode] | false | null | undefined | '')[] }) => (
  <dl className="k-fiche">{lignes.filter((l): l is [string, ReactNode] => !!l).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
);

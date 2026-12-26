import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ClipboardCheck, Flag, PiggyBank, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { enregistrerPointage, listerMouvementsTresorerie, listerOperationsTresorerie, listerPointages, regulariserPointage, soldesTresorerie, type CompteArgent, type MouvementTresorerie, type OperationTresorerie } from '../lib/api.js';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees.js';
import { useEspace, useOuvert } from '../lib/espace.js';
import { COMPTES, enDate, fcfa, jourRelatif, nomCompte, parGroupe } from '../lib/format.js';
import { jourLocal } from '../offline/db.js';
import { enregistrer } from '../offline/sync.js';
import { EntreesSorties } from '../components/graphiques.js';
import { Badge, Bouton, Carte, Etat, Formulaire, Ligne, Liste, Montant, Onglets, Page, Rond, Texte, Vide } from '../components/kit.js';

type Op = OperationTresorerie['type'];
const OPS: Record<Op, { nom: string; Icone: typeof Flag; aide: string }> = {
  depart: { nom: 'Solde de départ', Icone: Flag, aide: "L'argent que tu avais avant de commencer avec Kombi" },
  apport: { nom: "Je mets de l'argent", Icone: PiggyBank, aide: "Ton argent personnel que tu mets dans l'entreprise. Ce n'est pas une vente." },
  retrait: { nom: "Je prends de l'argent", Icone: ArrowUpRight, aide: "L'argent que tu prends pour toi. Ce n'est pas une dépense de l'entreprise." },
  transfert: { nom: 'Je déplace', Icone: ArrowLeftRight, aide: 'De la caisse vers la banque, du mobile money vers la caisse…' },
};

export function Argent() {
  const { id, peut } = useEspace();
  const soldes = useDonnees(id, 'soldes', soldesTresorerie);
  const mvts = useDonnees(id, 'mouvements', listerMouvementsTresorerie);
  const [compte, setCompte] = useOuvert('compte');
  const [nouveau, setNouveau] = useOuvert('nouveau');
  const [vue, setVue] = useState<'mouvements' | 'comptages'>('mouvements');
  const [compter, setCompter] = useState(false);
  const total = soldes.data ? Object.values(soldes.data).reduce((s, x) => s + x, 0) : 0;
  const choisi = COMPTES.find((c) => c.code === compte);
  const liste = useMemo(() => (mvts.data ?? []).filter((m) => !choisi || m.compte_numero === choisi.numero || (choisi.code === 'banque' && m.compte_numero.startsWith('52'))), [mvts.data, choisi]);
  const parJour = useMemo(() => {
    const jours = Array.from({ length: 14 }, (_, i) => jourLocal(new Date(Date.now() - (13 - i) * 864e5)));
    return jours.map((j) => { const l = liste.filter((m) => m.date.slice(0, 10) === j);
      return { label: enDate(j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), entrees: l.reduce((s, m) => s + Math.max(0, m.montant_net), 0), sorties: l.reduce((s, m) => s + Math.max(0, -m.montant_net), 0) }; });
  }, [liste]);
  const gere = peut('tresorerie:manage');
  return (
    <Page large titre="Trésorerie" actions={<Bouton ton="doux" Icone={ClipboardCheck} onClick={() => setCompter(true)}>Compter mon argent</Bouton>}>
      <section className="k-vedette"><div><span>Tout ton argent</span><strong className="k-gros">{soldes.data ? fcfa(total) : ' '}</strong></div>
        {gere && <div className="k-rang">
          <Bouton ton="doux" Icone={ArrowDownLeft} onClick={() => setNouveau('apport')}>Mettre</Bouton><Bouton ton="doux" Icone={ArrowUpRight} onClick={() => setNouveau('retrait')}>Prendre</Bouton><Bouton ton="doux" Icone={ArrowLeftRight} onClick={() => setNouveau('transfert')}>Déplacer</Bouton>
        </div>}
      </section>
      <Etat d={soldes} lignes={2}>{(s) => <div className="k-comptes">{COMPTES.map((c) => (
        <button key={c.code} className="k-compte" aria-pressed={compte === c.code} style={{ background: 'var(--k-surface)', outline: compte === c.code ? '2px solid var(--k-lime)' : undefined }} onClick={() => setCompte(compte === c.code ? null : c.code)}>
          <span><c.Icone style={{ color: c.couleur }} />{c.nom}</span><b className={s[c.code] < 0 ? 'k-rouge' : ''}>{fcfa(s[c.code])}</b>
        </button>
      ))}</div>}</Etat>
      {soldes.data && Object.values(soldes.data).some((x) => x < 0) && gere && <p className="k-info ambre">Un compte est en dessous de zéro : il manque sans doute ton solde de départ ou un apport. <button className="k-lien" onClick={() => setNouveau('depart')}>Ajouter le solde de départ</button></p>}
      <div className="k-grille k-g21">
        <Carte nue titre={choisi ? choisi.nom : 'Mouvements'} action={<Onglets label="Affichage" value={vue} onChange={setVue} options={[{ value: 'mouvements', label: 'Mouvements' }, { value: 'comptages', label: 'Comptages' }]} />}>
          {vue === 'comptages' ? <Comptages /> : <Etat d={mvts}>{() => liste.length === 0 ? <Vide Icone={Wallet} titre="Aucun mouvement" action={gere && <Bouton onClick={() => setNouveau('depart')}>Ajouter mon solde de départ</Bouton>}>Commence par dire combien tu as aujourd'hui.</Vide> : <Jours liste={liste} />}</Etat>}
        </Carte>
        <Carte titre="Entrées et sorties, 14 jours"><EntreesSorties data={parJour} /></Carte>
      </div>
      {nouveau && nouveau in OPS && <FormOperation type={nouveau as Op} fermer={() => setNouveau(null)} />}
      {compter && <Compter soldes={soldes.data} fermer={() => setCompter(false)} />}
    </Page>
  );
}

function Jours({ liste }: { liste: MouvementTresorerie[] }) {
  const [max, setMax] = useState(60);
  const groupes = useMemo(() => parGroupe(liste.slice(0, max), (m) => m.date.slice(0, 10)), [liste, max]);
  return <>{groupes.map(([j, l]) => <div key={j}><div className="k-jour">{jourRelatif(j)}</div>{l.map((m) => (
    <Ligne key={m.id + m.compte_numero} avant={<Rond Icone={m.montant_net >= 0 ? ArrowDownLeft : ArrowUpRight} ton={m.montant_net >= 0 ? 'vert' : 'gris'} />} titre={m.libelle}
      detail={COMPTES.find((c) => m.compte_numero.startsWith(c.numero))?.nom ?? 'Banque'} droite={<span className={m.montant_net >= 0 ? 'k-vert' : ''}>{m.montant_net > 0 ? '+' : ''}{fcfa(m.montant_net)}</span>} />
  ))}</div>)}{liste.length > max && <Bouton bloc ton="texte" onClick={() => setMax(max + 100)}>Voir plus</Bouton>}</>;
}

function Comptages() {
  const { id, peut } = useEspace();
  const p = useDonnees(id, 'pointages', listerPointages);
  const envoi = useEnvoi();
  return <Etat d={p}>{(l) => l.length === 0 ? <Vide Icone={ClipboardCheck} titre="Aucun comptage">Compte ta caisse chaque soir pour repérer vite un écart.</Vide> : <>
    {envoi.erreur && <p className="k-erreur">{envoi.erreur}</p>}
    {l.map((x) => <Ligne key={x.id} titre={nomCompte(x.compte)} detail={[jourRelatif(x.date), `compté ${fcfa(x.solde_declare)}`, x.note].filter(Boolean).join(' · ')}
      droite={x.ecart === 0 ? <Badge ton="ok">Juste</Badge> : <span className="k-rouge">{x.ecart > 0 ? '+' : ''}{fcfa(x.ecart)}</span>}
      sousDroite={x.ecart !== 0 && (x.regularise ? 'Corrigé' : peut('tresorerie:manage') && <button className="k-lien" disabled={envoi.charge} onClick={() => void envoi.lancer(async () => { await regulariserPointage(id, x.id); toast.success('Solde corrigé'); rafraichir(); })}>Corriger</button>)} />)}
  </>}</Etat>;
}

function FormOperation({ type, fermer }: { type: Op; fermer: () => void }) {
  const { id } = useEspace();
  const ops = useDonnees(id, 'operations-argent', listerOperationsTresorerie);
  const o = OPS[type];
  const [montant, setMontant] = useState(''); const [frais, setFrais] = useState(''); const [motif, setMotif] = useState('');
  const [de, setDe] = useState<CompteArgent>('especes'); const [vers, setVers] = useState<CompteArgent>(type === 'transfert' ? 'banque' : 'especes');
  const [date, setDate] = useState(jourLocal());
  const [uuid, setUuid] = useState(() => crypto.randomUUID());
  const envoi = useEnvoi();
  const choix = COMPTES.map((c) => ({ value: c.code, label: c.nom }));
  const sort = type === 'retrait' || type === 'transfert'; const entre = type !== 'retrait';
  const deja = ops.data?.filter((x) => x.type === 'depart') ?? [];
  return (
    <Formulaire titre={o.nom} detail={o.aide} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bouton="Enregistrer" bloque={!Number(montant) || (type === 'transfert' && de === vers)} valider={() => void envoi.lancer(async () => {
      await enregistrer(id, 'tresorerie', { type, de: sort ? de : null, vers: entre ? vers : null, montant: Number(montant), frais: Number(frais) || 0, motif: motif.trim() || null, ...(date !== jourLocal() && { dateOperation: date }) }, uuid);
      toast.success('Enregistré'); rafraichir();
      if (type === 'depart') { setMontant(''); setUuid(crypto.randomUUID()); const reste = COMPTES.find((c) => c.code !== vers && !deja.some((d) => d.compte_vers === c.code)); if (reste) { setVers(reste.code); return; } }
      fermer();
    })}>
      {type === 'depart' && deja.length > 0 && <p className="k-info">Déjà enregistré : {deja.map((d) => `${nomCompte(d.compte_vers)} ${fcfa(d.montant)}`).join(', ')}</p>}
      <Montant label="Montant" value={montant} onChange={setMontant} autoFocus />
      {sort && <Liste label="Depuis" value={de} onChange={(v) => setDe(v as CompteArgent)} options={choix} />}
      {entre && <Liste label={type === 'transfert' ? 'Vers' : 'Où est cet argent ?'} value={vers} onChange={(v) => setVers(v as CompteArgent)} options={choix} aide={type === 'transfert' && de === vers ? 'Choisis deux comptes différents' : undefined} />}
      {type === 'transfert' && <Montant label="Frais de transfert" value={frais} onChange={setFrais} aide="Pris sur le compte de départ, comptés en dépense" />}
      {type !== 'depart' && <Texte label="Remarque" value={motif} onChange={setMotif} maxLength={160} aide="Facultatif" />}
      <Texte label="Date" type="date" value={date} max={jourLocal()} onChange={(v) => setDate(v || jourLocal())} />
    </Formulaire>
  );
}

function Compter({ soldes, fermer }: { soldes?: Record<CompteArgent, number>; fermer: () => void }) {
  const { id, peut } = useEspace();
  const [compte, setCompte] = useState<CompteArgent>('especes'); const [montant, setMontant] = useState('');
  const [res, setRes] = useState<{ id: string; ecart: number } | null>(null);
  const envoi = useEnvoi();
  const attendu = soldes?.[compte] ?? 0;
  return (
    <Formulaire titre="Compter mon argent" detail="Compare ce que tu as vraiment avec ce que Kombi calcule" fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={montant === ''}
      bouton={res ? (res.ecart !== 0 && peut('tresorerie:manage') ? 'Corriger le solde' : 'Terminé') : 'Comparer'} valider={() => void envoi.lancer(async () => {
        if (!res) { setRes(await enregistrerPointage(id, compte, Number(montant))); rafraichir(); return; }
        if (res.ecart !== 0 && peut('tresorerie:manage')) { await regulariserPointage(id, res.id); toast.success('Solde corrigé'); rafraichir(); }
        fermer();
      })}>
      <Liste label="Quel compte ?" value={compte} disabled={!!res} onChange={(v) => setCompte(v as CompteArgent)} options={COMPTES.map((c) => ({ value: c.code, label: c.nom }))} />
      <Montant label="Combien as-tu vraiment ?" value={montant} onChange={setMontant} readOnly={!!res} autoFocus />
      {res && (res.ecart === 0 ? <p className="k-info">C'est juste.</p> : <p className="k-info ambre">Kombi attendait {fcfa(attendu)}. {res.ecart < 0 ? `Il manque ${fcfa(-res.ecart)} : cherche une dépense ou un retrait non saisi avant de corriger.` : `Il y a ${fcfa(res.ecart)} de trop : cherche une vente non saisie avant de corriger.`}</p>)}
    </Formulaire>
  );
}

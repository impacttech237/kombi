import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, FilePen, MessageCircle, Minus, PackagePlus, PauseCircle, Percent, Plus, Printer, ScanBarcode, ShoppingCart, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { TAUX_TVA_EFFECTIF } from '@kombi/fiscal';
import { listerProduits, type Produit } from '../lib/api.js';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { contient, fcfa, lienWhatsApp, nombre, nomMoyen, pluriel } from '../lib/format.js';
import { ouvrirPdf, partagerWhatsApp } from '../lib/partage.js';
import { enregistrer } from '../offline/sync.js';
import { ChampTiers, type TiersChoisi } from '../components/ChoixTiers.js';
import { Scanner, scannerDisponible } from '../components/Scanner.js';
import { Attente, Bouton, ChoixMoyen, Entier, Erreur, Feuille, Formulaire, Ligne, Montant, Onglets, Recherche, Rond, Texte, Vide } from '../components/kit.js';

interface Article { cle: string; produitId?: string; designation: string; prix: number; quantite: number; remise: number }
interface Attente_ { id: string; nom: string; le: number; articles: Article[] }
interface Recu { venteId: string | null; total: number; moyen: string | null; rendu: number; client: TiersChoisi | null; articles: Article[] }

const lire = <T,>(cle: string, defaut: T): T => { try { return JSON.parse(localStorage.getItem(cle) ?? '') as T; } catch { return defaut; } };
const prixNet = (a: Article) => Math.max(0, Math.round(a.prix * (1 - a.remise / 100)));

export function Caisse() {
  const { entreprise, id, peut } = useEspace();
  const service = entreprise.secteur === 'service';
  const produits = useDonnees(!service && id, 'produits', listerProduits);
  const [articles, setArticles] = useState<Article[]>(() => lire(`kombi.panier.${id}`, []));
  const [attente, setAttente] = useState<Attente_[]>(() => lire(`kombi.attente.${id}`, []));
  const [q, setQ] = useState('');
  const [scan, setScan] = useState(false);
  const [libre, setLibre] = useState(false);
  const [voir, setVoir] = useState(false);
  const [payer, setPayer] = useState(false);
  const [remise, setRemise] = useState<Article | null>(null);
  const [reprendre, setReprendre] = useState(false);
  const [recu, setRecu] = useState<Recu | null>(null);
  useEffect(() => { localStorage.setItem(`kombi.panier.${id}`, JSON.stringify(articles)); }, [articles, id]);
  useEffect(() => { localStorage.setItem(`kombi.attente.${id}`, JSON.stringify(attente)); }, [attente, id]);

  const parId = useMemo(() => new Map((produits.data ?? []).map((p) => [p.id, p])), [produits.data]);
  const visibles = useMemo(() => (produits.data ?? []).filter((p) => !q || contient(p.nom, q) || p.sku === q.trim()), [produits.data, q]);
  const nb = articles.reduce((s, a) => s + a.quantite, 0);
  const ht = articles.reduce((s, a) => s + prixNet(a) * a.quantite, 0);
  const taux = entreprise.regime_fiscal !== 'igs' && entreprise.assujetti_tva ? TAUX_TVA_EFFECTIF : 0;
  const tva = Math.round(ht * taux);
  const total = ht + tva;

  function ajouter(p: Produit) {
    setArticles((l) => l.some((a) => a.produitId === p.id) ? l.map((a) => a.produitId === p.id ? { ...a, quantite: a.quantite + 1 } : a)
      : [...l, { cle: p.id, produitId: p.id, designation: p.nom, prix: p.prix_vente, quantite: 1, remise: 0 }]);
  }
  function parCode(code: string): boolean {
    const p = (produits.data ?? []).find((x) => x.sku && x.sku === code.trim());
    if (!p) return false;
    ajouter(p); setQ(''); return true;
  }
  const changer = (cle: string, x: Partial<Article>) => setArticles((l) => l.map((a) => a.cle === cle ? { ...a, ...x } : a).filter((a) => a.quantite > 0));
  function deCote() {
    setAttente((l) => [{ id: crypto.randomUUID(), nom: articles[0]!.designation, le: Date.now(), articles }, ...l]);
    setArticles([]); setVoir(false); toast.success('Panier mis de côté');
  }

  const panier = (
    <>
      <div className="k-panier-l">
        {articles.length === 0 ? <Vide Icone={ShoppingCart} titre="Panier vide">Touche un article pour l'ajouter.</Vide> : articles.map((a) => {
          const p = a.produitId ? parId.get(a.produitId) : undefined;
          const manque = p && a.quantite > p.stock_actuel;
          return (
            <div key={a.cle} className="k-article-p">
              <b>{a.designation}<br /><small className={manque ? 'bas' : ''}>{manque ? `Il en reste ${Math.max(0, p.stock_actuel)} en stock` : `${fcfa(prixNet(a))} l'unité`}{a.remise > 0 && ` · remise ${a.remise} %`}</small></b>
              <span>{fcfa(prixNet(a) * a.quantite)}</span>
              <div className="k-compteur">
                <button onClick={() => changer(a.cle, { quantite: a.quantite - 1 })} aria-label={`Retirer un ${a.designation}`}>{a.quantite === 1 ? <Trash2 /> : <Minus />}</button>
                <input inputMode="numeric" aria-label={`Quantité de ${a.designation}`} value={a.quantite} onFocus={(e) => e.target.select()}
                  onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '').slice(0, 5)); if (n > 0) changer(a.cle, { quantite: n }); }} />
                <button onClick={() => changer(a.cle, { quantite: a.quantite + 1 })} aria-label={`Ajouter un ${a.designation}`}><Plus /></button>
              </div>
              <button className="k-ico" onClick={() => setRemise(a)} aria-label={`Prix et remise de ${a.designation}`}><Percent /></button>
            </div>
          );
        })}
      </div>
      {articles.length > 0 && (
        <div className="k-panier-p">
          {tva > 0 && <div className="k-total k-doux"><span>TVA 19,25 %</span><span className="k-num">{fcfa(tva)}</span></div>}
          <div className="k-total"><span>Total</span><b>{fcfa(total)}</b></div>
          <Bouton bloc disabled={total <= 0} onClick={() => { setVoir(false); setPayer(true); }}>Encaisser</Bouton>
          <div className="k-rang" style={{ justifyContent: 'center' }}>
            <Bouton petit ton="texte" Icone={PauseCircle} onClick={deCote}>Mettre de côté</Bouton>
            <Bouton petit ton="texte" Icone={Trash2} onClick={() => { const avant = articles; setArticles([]); setVoir(false); toast('Panier vidé', { action: { label: 'Annuler', onClick: () => setArticles(avant) } }); }}>Vider</Bouton>
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="k-page large">
      <div className="k-entete">
        <div className="k-entete-t"><h1>Caisse</h1></div>
        <div className="k-entete-a">
          {attente.length > 0 && <Bouton petit ton="doux" Icone={Clock} onClick={() => setReprendre(true)}>{pluriel(attente.length, 'panier')} de côté</Bouton>}
          <Link className="k-bouton doux petit" to="/ventes">Ventes du jour</Link>
        </div>
      </div>
      <div className="k-caisse">
        <div className="k-pile">
          <div className="k-rang">
            {!service && <Recherche value={q} onChange={setQ} placeholder="Nom de l'article ou code-barres" autoComplete="off"
              onKeyDown={(e) => { if (e.key !== 'Enter') return; e.preventDefault(); if (!parCode(q)) { if (visibles.length === 1) { ajouter(visibles[0]!); setQ(''); } else if (/^\d{6,}$/.test(q.trim())) toast.error('Aucun article avec ce code'); } }} />}
            {!service && scannerDisponible() && <button className="k-bouton doux" onClick={() => setScan(true)} aria-label="Scanner un code-barres"><ScanBarcode /></button>}
            <Bouton ton="doux" Icone={FilePen} onClick={() => setLibre(true)}>{service ? 'Ajouter une prestation' : 'Article libre'}</Bouton>
          </div>
          {service ? (articles.length === 0 && <div className="k-carte"><Vide Icone={FilePen} titre="Que vends-tu ?" action={<Bouton onClick={() => setLibre(true)}>Ajouter une prestation</Bouton>}>Écris la prestation et son prix, puis encaisse.</Vide></div>)
            : produits.charge ? <Attente /> : !produits.data ? <Erreur>{produits.erreur}</Erreur>
            : produits.data.length === 0 ? (
              <div className="k-carte"><Vide Icone={PackagePlus} titre="Aucun article" action={peut('stock:manage') && <Link className="k-bouton principal" to="/stock?nouveau=1">Ajouter un article</Link>}>Ajoute tes articles, ou vends tout de suite avec « Article libre ».</Vide></div>
            ) : visibles.length === 0 ? <Vide titre="Aucun article trouvé">Vérifie l'orthographe ou utilise « Article libre ».</Vide> : (
              <div className="k-articles">{visibles.slice(0, 120).map((p) => {
                const pris = articles.find((a) => a.produitId === p.id)?.quantite;
                return (
                  <button key={p.id} className={`k-article${pris ? ' pris' : ''}`} onClick={() => ajouter(p)}>
                    {pris && <i>{pris}</i>}<b>{p.nom}</b>
                    <span><strong>{fcfa(p.prix_vente)}</strong><br /><small className={p.en_alerte ? 'bas' : ''}>{p.en_rupture ? 'Rupture' : `${nombre(p.stock_actuel)} en stock`}</small></span>
                  </button>
                );
              })}</div>
            )}
        </div>
        <aside className="k-panier"><div className="k-panier-t"><h2>Panier</h2>{nb > 0 && <span className="k-doux">{pluriel(nb, 'article')}</span>}</div>{panier}</aside>
      </div>

      {nb > 0 && <button className="k-barre-panier" onClick={() => setVoir(true)}><span>Voir le panier · {pluriel(nb, 'article')}</span><b>{fcfa(total)}</b></button>}
      {voir && articles.length > 0 && <Feuille titre="Panier" fermer={() => setVoir(false)}><div style={{ margin: '0 -14px' }}>{panier}</div></Feuille>}
      {scan && <Scanner fermer={() => setScan(false)} lu={(c) => { setScan(false); if (!parCode(c)) { setQ(c); toast.error('Aucun article avec ce code'); } }} />}
      {libre && <ArticleLibre fermer={() => setLibre(false)} ajouter={(a) => { setArticles((l) => [...l, a]); setLibre(false); }} />}
      {remise && <PrixRemise article={remise} fermer={() => setRemise(null)} valider={(x) => { changer(remise.cle, x); setRemise(null); }} />}
      {reprendre && (
        <Feuille titre="Paniers mis de côté" fermer={() => setReprendre(false)}>
          <div className="k-lignes">{attente.map((p) => (
            <Ligne key={p.id} avant={<Rond Icone={PauseCircle} ton="gris" />} titre={p.nom + (p.articles.length > 1 ? ` et ${p.articles.length - 1} de plus` : '')}
              detail={new Date(p.le).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} droite={fcfa(p.articles.reduce((s, a) => s + prixNet(a) * a.quantite, 0))}
              onClick={() => {
                const reste = attente.filter((x) => x.id !== p.id);
                // Le panier en cours n'est jamais perdu : il prend la place de celui qu'on reprend.
                setAttente(articles.length ? [{ id: crypto.randomUUID(), nom: articles[0]!.designation, le: Date.now(), articles }, ...reste] : reste);
                setArticles(p.articles); setReprendre(false);
              }} />
          ))}</div>
        </Feuille>
      )}
      {payer && <Encaisser articles={articles} total={total} taux={taux} fermer={() => setPayer(false)} fini={(r) => {
        const vendus = new Map(articles.filter((a) => a.produitId).map((a) => [a.produitId!, a.quantite]));
        void produits.relire((l) => l?.map((p) => { const s = p.stock_actuel - (vendus.get(p.id) ?? 0); return { ...p, stock_actuel: s, en_rupture: s <= 0 ? 1 : 0, en_alerte: s <= p.seuil_alerte ? 1 : 0 }; }), { revalidate: false });
        setPayer(false); setArticles([]); setRecu(r); if (r.venteId) rafraichir();
      }} />}
      {recu && <RecuVente recu={recu} fermer={() => setRecu(null)} />}
    </div>
  );
}

function ArticleLibre({ ajouter, fermer }: { ajouter: (a: Article) => void; fermer: () => void }) {
  const [nom, setNom] = useState(''); const [prix, setPrix] = useState(''); const [qte, setQte] = useState('1');
  return (
    <Formulaire titre="Article libre" detail="Vendu sans toucher au stock" fermer={fermer} bouton="Ajouter au panier" charge={false} bloque={!nom.trim() || !Number(prix) || !Number(qte)}
      valider={() => ajouter({ cle: crypto.randomUUID(), designation: nom.trim(), prix: Number(prix), quantite: Number(qte), remise: 0 })}>
      <Texte label="Désignation" value={nom} onChange={setNom} autoFocus maxLength={120} />
      <Montant label="Prix" value={prix} onChange={setPrix} />
      <Entier label="Quantité" value={qte} onChange={setQte} />
    </Formulaire>
  );
}

function PrixRemise({ article, valider, fermer }: { article: Article; valider: (x: Partial<Article>) => void; fermer: () => void }) {
  const [prix, setPrix] = useState(String(article.prix)); const [pct, setPct] = useState(article.remise ? String(article.remise) : '');
  const r = Math.min(99, Number(pct) || 0);
  return (
    <Formulaire titre={article.designation} fermer={fermer} bouton="Appliquer" charge={false} bloque={!Number(prix)} valider={() => valider({ prix: Number(prix), remise: r })}>
      <Montant label="Prix pour ce client" value={prix} onChange={setPrix} />
      <Entier label="Remise" suffixe="%" value={pct} onChange={(v) => setPct(v.slice(0, 2))} />
      <div className="k-total"><span>Prix à l'unité</span><b>{fcfa(Math.round(Number(prix) * (1 - r / 100)))}</b></div>
    </Formulaire>
  );
}

const COUPURES = [500, 1000, 2000, 5000, 10000];

function Encaisser({ articles, total, taux, fermer, fini }: { articles: Article[]; total: number; taux: number; fermer: () => void; fini: (r: Recu) => void }) {
  const { id } = useEspace();
  const [mode, setMode] = useState<'comptant' | 'credit'>('comptant');
  const [moyen, setMoyen] = useState('especes');
  const [donne, setDonne] = useState('');
  const [client, setClient] = useState<TiersChoisi | null>(null);
  const [echeance, setEcheance] = useState('');
  const envoi = useEnvoi();
  const [uuid] = useState(() => crypto.randomUUID());
  const rendu = Number(donne) - total;
  const credit = mode === 'credit';
  // Montants ronds que le client peut tendre : au-dessus du total, sur les coupures en circulation.
  const ronds = [...new Set(COUPURES.map((c) => Math.ceil(total / c) * c))].filter((x) => x > total).slice(0, 4);

  async function valider() {
    if (credit && !client) { envoi.setErreur('Choisis le client qui te doit cet argent'); return; }
    await envoi.lancer(async () => {
      const r = await enregistrer<{ venteId: string }>(id, 'vente', {
        lignes: articles.map((a) => ({ designation: a.designation, quantite: a.quantite, prixUnitaire: prixNet(a), ...(a.produitId && { produitId: a.produitId }), tauxTva: taux })),
        modePaiement: credit ? null : moyen, aCredit: credit, tiersId: client?.id ?? null, dateEcheance: credit && echeance ? echeance : null,
      }, uuid);
      fini({ venteId: r?.venteId ?? null, total, moyen: credit ? null : moyen, rendu: !credit && moyen === 'especes' ? Math.max(0, rendu) : 0, client, articles });
    });
  }
  return (
    <Formulaire titre={fcfa(total)} detail="À encaisser" fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} valider={() => void valider()}
      bouton={credit ? 'Enregistrer la vente à crédit' : 'Valider la vente'}>
      <Onglets label="Règlement" value={mode} onChange={setMode} options={[{ value: 'comptant', label: 'Payé maintenant' }, { value: 'credit', label: 'À crédit' }]} />
      {credit ? <>
        <ChampTiers type="client" value={client} onChange={setClient} label="Qui doit payer ?" />
        <Texte label="Date promise" type="date" value={echeance} onChange={setEcheance} aide="Kombi te préviendra en cas de retard" />
      </> : <>
        <ChoixMoyen value={moyen} onChange={setMoyen} />
        {moyen === 'especes' && <>
          <Montant label="Le client donne" value={donne} onChange={setDonne} />
          {ronds.length > 0 && <div className="k-coupures">{ronds.map((r) => <button type="button" key={r} onClick={() => setDonne(String(r))}>{nombre(r)}</button>)}</div>}
          {donne && rendu !== 0 && <div className={`k-monnaie${rendu < 0 ? ' manque' : ''}`}><span>{rendu < 0 ? 'Il manque' : 'À rendre'}</span><b>{fcfa(Math.abs(rendu))}</b></div>}
        </>}
        <ChampTiers type="client" value={client} onChange={setClient} facultatif />
      </>}
    </Formulaire>
  );
}

function RecuVente({ recu, fermer }: { recu: Recu; fermer: () => void }) {
  const { id, entreprise } = useEspace();
  const texte = [entreprise.raison_sociale, ...recu.articles.map((a) => `${a.quantite} x ${a.designation} : ${fcfa(prixNet(a) * a.quantite)}`), `Total : ${fcfa(recu.total)}`, recu.moyen ? `Payé : ${nomMoyen(recu.moyen)}` : 'À crédit', 'Merci !'].join('\n');
  return (
    <Feuille titre="Vente enregistrée" fermer={fermer} pied={<Bouton bloc autoFocus onClick={fermer}>Nouvelle vente</Bouton>}>
      <div className="k-recu"><Rond Icone={Check} /><b>{fcfa(recu.total)}</b><span className="k-doux">{recu.moyen ? nomMoyen(recu.moyen) : `À crédit, ${recu.client?.nom}`}</span></div>
      {recu.rendu > 0 && <div className="k-monnaie"><span>Monnaie à rendre</span><b>{fcfa(recu.rendu)}</b></div>}
      {!recu.venteId && <p className="k-info ambre">Pas de réseau : la vente est gardée sur cet appareil et partira toute seule.</p>}
      <Bouton bloc ton="doux" Icone={MessageCircle} onClick={() => recu.venteId ? void partagerWhatsApp(id, 'vente', recu.venteId, recu.client?.telephone, `Merci pour votre achat chez ${entreprise.raison_sociale}. Votre reçu de ${fcfa(recu.total)} :`)
        : window.open(lienWhatsApp(recu.client?.telephone, texte), '_blank')}>Envoyer le reçu sur WhatsApp</Bouton>
      {recu.venteId && <Bouton bloc ton="doux" Icone={Printer} onClick={() => void ouvrirPdf(id, `/api/ventes/${recu.venteId}/recu`)}>Ouvrir le reçu à imprimer</Bouton>}
    </Feuille>
  );
}

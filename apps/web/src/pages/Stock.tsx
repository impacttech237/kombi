import { useMemo, useState } from 'react';
import { Archive, ClipboardCheck, MessageCircle, Package, PackagePlus, Pencil, ScanBarcode, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { TAUX_TVA_EFFECTIF } from '@kombi/fiscal';
import { ajusterStock, archiverProduit, conseilsStock, creerProduit, listerProduits, modifierProduit, mouvementsProduit, type Produit } from '../lib/api.js';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees.js';
import { useEspace, useOuvert } from '../lib/espace.js';
import { contient, dateCourte, fcfa, lienWhatsApp, nombre, pluriel } from '../lib/format.js';
import { enregistrer } from '../offline/sync.js';
import { ChampTiers, type TiersChoisi } from '../components/ChoixTiers.js';
import { Scanner, scannerDisponible } from '../components/Scanner.js';
import { Badge, Bascule, Bouton, Carte, Chiffre, ChoixMoyen, Confirmer, Entier, Etat, Feuille, Fiche, Formulaire, Ligne, Liste, Montant, Onglets, Page, Pastille, Recherche, Texte, Vide } from '../components/kit.js';

type Filtre = 'tous' | 'alerte' | 'rupture' | 'conseils';

export function Stock() {
  const { id, peut } = useEspace();
  const produits = useDonnees(id, 'produits', listerProduits);
  const [q, setQ] = useState('');
  const [filtre, setFiltre] = useState<Filtre>('tous');
  const [ouvert, setOuvert] = useOuvert('id');
  const [nouveau, setNouveau] = useOuvert('nouveau');
  const l = produits.data ?? [];
  const bas = l.filter((p) => p.en_alerte && !p.en_rupture).length;
  const vides = l.filter((p) => p.en_rupture).length;
  const visibles = useMemo(() => l.filter((p) => (!q || contient(p.nom, q) || (p.sku ?? '').includes(q))
    && (filtre === 'tous' || (filtre === 'rupture' ? p.en_rupture : p.en_alerte && !p.en_rupture))), [l, q, filtre]);
  const choisi = l.find((p) => p.id === ouvert);

  return (
    <Page titre="Stock" actions={peut('stock:manage') && <Bouton Icone={PackagePlus} onClick={() => setNouveau('1')}>Nouvel article</Bouton>}>
      <Onglets label="Filtrer" value={filtre} onChange={setFiltre} options={[
        { value: 'tous', label: 'Articles' }, { value: 'alerte', label: 'Bientôt vides', nb: bas }, { value: 'rupture', label: 'En rupture', nb: vides }, { value: 'conseils', label: 'Quoi commander' },
      ]} />
      {filtre === 'conseils' ? <Conseils ouvrir={setOuvert} /> : <>
        <Recherche value={q} onChange={setQ} placeholder="Nom ou code-barres" />
        <Carte nue><Etat d={produits}>{() => l.length === 0 ? (
          <Vide Icone={Package} titre="Ton rayon est vide" action={peut('stock:manage') && <Bouton onClick={() => setNouveau('1')}>Ajouter un article</Bouton>}>Ajoute tes articles avec leur prix et la quantité que tu as.</Vide>
        ) : visibles.length === 0 ? <Vide titre="Aucun article ici" /> : visibles.map((p) => (
          <Ligne key={p.id} avant={<Pastille nom={p.nom} />} titre={p.nom} detail={fcfa(p.prix_vente)} droite={`${nombre(p.stock_actuel)} ${p.unite === 'unite' || !p.unite ? '' : p.unite}`}
            sousDroite={p.en_rupture ? <Badge ton="alerte">Rupture</Badge> : p.en_alerte ? <Badge ton="attente">Bientôt vide</Badge> : undefined} onClick={() => setOuvert(p.id)} />
        ))}</Etat></Carte>
      </>}
      {choisi && <FicheArticle p={choisi} fermer={() => setOuvert(null)} />}
      {nouveau && <FormArticle fermer={() => setNouveau(null)} />}
    </Page>
  );
}

function Conseils({ ouvrir }: { ouvrir: (id: string) => void }) {
  const { id, entreprise } = useEspace();
  const c = useDonnees(id, 'conseils-stock', conseilsStock);
  return <Etat d={c}>{(d) => <>
    <div className="k-chiffres">
      <Chiffre nom="Valeur du stock" valeur={fcfa(d.valeurStock)} detail="au prix d'achat" />
      <Chiffre nom="À commander" valeur={fcfa(d.aCommander.reduce((s, x) => s + x.coutEstime, 0))} detail={pluriel(d.aCommander.length, 'article')} />
      <Chiffre nom="Argent qui dort" valeur={fcfa(d.dormants.reduce((s, x) => s + x.valeur, 0))} detail="aucune vente depuis 60 jours" />
    </div>
    <div className="k-grille k-g2">
      <Carte nue titre="À commander" action={d.aCommander.length > 0 && <a className="k-lien" target="_blank" rel="noreferrer"
        href={lienWhatsApp(null, `Commande de ${entreprise.raison_sociale}\n${d.aCommander.map((x) => `${x.quantiteConseillee} x ${x.nom}`).join('\n')}`)}><MessageCircle style={{ display: 'inline', width: 16, marginRight: 6, verticalAlign: 'text-bottom' }} />Envoyer la liste</a>}>
        {d.aCommander.length === 0 ? <Vide Icone={ClipboardCheck} titre="Rien à commander">D'après tes ventes, ton stock tient au moins un mois.</Vide> : d.aCommander.map((x) => (
          <Ligne key={x.id} titre={x.nom} detail={x.stock <= 0 ? `Rupture, ${nombre(x.vendus30j)} vendus en 30 jours` : `Vide dans ${pluriel(Math.round(x.joursRestants), 'jour')}, ${nombre(x.stock)} en stock`}
            droite={`${nombre(x.quantiteConseillee)} à prendre`} sousDroite={x.coutEstime > 0 ? `environ ${fcfa(x.coutEstime)}` : undefined} onClick={() => ouvrir(x.id)} />
        ))}
      </Carte>
      <Carte nue titre="Ne se vend plus">
        {d.dormants.length === 0 ? <Vide titre="Tout tourne">Chaque article a été vendu récemment.</Vide> : d.dormants.map((x) => (
          <Ligne key={x.id} titre={x.nom} detail={x.derniereVente ? `Dernière vente le ${dateCourte(x.derniereVente)}` : 'Jamais vendu'} droite={fcfa(x.valeur)} sousDroite={`${nombre(x.stock)} en stock`} onClick={() => ouvrir(x.id)} />
        ))}
      </Carte>
    </div>
  </>}</Etat>;
}

const NOM_MVT: Record<string, string> = { entree: 'Entrée', sortie: 'Vente', ajustement: 'Correction' };

function FicheArticle({ p, fermer }: { p: Produit; fermer: () => void }) {
  const { id, peut } = useEspace();
  const mvts = useDonnees(id, `mouvements-${p.id}`, (e) => mouvementsProduit(e, p.id));
  const [action, setAction] = useState<'entree' | 'compte' | 'modifier' | 'archiver' | null>(null);
  const cout = p.cout_moyen_pondere ?? 0;
  const gere = peut('stock:manage');
  return (
    <Feuille titre={p.nom} detail={p.sku ? `Code ${p.sku}` : undefined} fermer={fermer} pied={gere && <Bouton bloc Icone={Truck} onClick={() => setAction('entree')}>J'ai reçu de la marchandise</Bouton>}>
      <div className="k-chiffres"><Chiffre nom="En stock" valeur={nombre(p.stock_actuel)} ton={p.en_rupture ? 'alerte' : p.en_alerte ? 'attente' : undefined} /><Chiffre nom="Prix de vente" valeur={fcfa(p.prix_vente)} /></div>
      <Fiche lignes={[
        ["Prix d'achat moyen", cout ? fcfa(cout) : 'Inconnu'],
        cout > 0 && p.prix_vente > 0 && ['Gain par vente', <span key="g" className={p.prix_vente < cout ? 'k-rouge' : 'k-vert'}>{fcfa(p.prix_vente - cout)} ({Math.round(((p.prix_vente - cout) / p.prix_vente) * 100)} %)</span>],
        ['Valeur en rayon', fcfa(Math.max(0, p.stock_actuel) * cout)], ['Alerte à partir de', nombre(p.seuil_alerte)],
      ]} />
      {gere && <div className="k-rang">
        <Bouton petit ton="doux" Icone={ClipboardCheck} onClick={() => setAction('compte')}>Corriger la quantité</Bouton>
        <Bouton petit ton="doux" Icone={Pencil} onClick={() => setAction('modifier')}>Modifier</Bouton>
        <Bouton petit ton="texte" Icone={Archive} onClick={() => setAction('archiver')}>Retirer</Bouton>
      </div>}
      <div><h3>Mouvements</h3><Etat d={mvts} lignes={3}>{(l) => l.length === 0 ? <p className="k-doux">Aucun mouvement.</p> : <div className="k-lignes" style={{ margin: '0 -12px' }}>{l.map((m) => (
        <Ligne key={m.id} titre={m.motif && m.type === 'ajustement' ? m.motif : NOM_MVT[m.type] ?? m.type} detail={dateCourte(m.date)}
          droite={<span className={m.quantite < 0 || m.type === 'sortie' ? '' : 'k-vert'}>{m.type === 'sortie' ? `-${nombre(Math.abs(m.quantite))}` : `${m.quantite > 0 ? '+' : ''}${nombre(m.quantite)}`}</span>} />
      ))}</div>}</Etat></div>
      {action === 'entree' && <Entree p={p} fermer={() => setAction(null)} />}
      {action === 'compte' && <Correction p={p} fermer={() => setAction(null)} />}
      {action === 'modifier' && <FormArticle p={p} fermer={() => setAction(null)} />}
      {action === 'archiver' && <Confirmer titre={`Retirer ${p.nom} ?`} bouton="Retirer de la vente" fermer={() => setAction(null)}
        faire={async () => { await archiverProduit(id, p.id); rafraichir(); fermer(); toast.success('Article retiré'); }}><p>Il n'apparaîtra plus en caisse ni dans le stock. Les ventes passées sont conservées.</p></Confirmer>}
    </Feuille>
  );
}

function FormArticle({ p, fermer }: { p?: Produit; fermer: () => void }) {
  const { id } = useEspace();
  const [nom, setNom] = useState(p?.nom ?? ''); const [prix, setPrix] = useState(p ? String(p.prix_vente) : '');
  const [code, setCode] = useState(p?.sku ?? ''); const [seuil, setSeuil] = useState(p ? String(p.seuil_alerte) : '');
  const [stock, setStock] = useState(''); const [cout, setCout] = useState('');
  const [scan, setScan] = useState(false);
  const envoi = useEnvoi();
  const valider = (encore: boolean) => envoi.lancer(async () => {
    const commun = { nom: nom.trim(), sku: code.trim() || null, prixVente: Number(prix), seuilAlerte: Number(seuil) || 0 };
    if (p) await modifierProduit(id, p.id, commun);
    else await creerProduit(id, { ...commun, ...(Number(stock) > 0 && { stockInitial: Number(stock), coutInitial: Number(cout) || 0 }) });
    rafraichir(); toast.success(p ? 'Article modifié' : `${nom.trim()} ajouté`);
    if (encore) { setNom(''); setPrix(''); setCode(''); setStock(''); setCout(''); } else fermer();
  });
  return (
    <Formulaire titre={p ? "Modifier l'article" : 'Nouvel article'} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={!nom.trim() || prix === ''} bouton={p ? 'Enregistrer' : "Ajouter l'article"} valider={() => void valider(false)}>
      <Texte label="Nom" value={nom} onChange={setNom} maxLength={120} autoFocus={!p} />
      <Montant label="Prix de vente" value={prix} onChange={setPrix} />
      {!p && <div className="k-duo">
        <Entier label="Quantité en rayon" value={stock} onChange={setStock} />
        <Montant label="Prix d'achat" value={cout} onChange={setCout} />
      </div>}
      {!p && <p className="k-doux" style={{ marginTop: -8, fontSize: 13 }}>La quantité est comptée comme déjà payée. Pour un achat du jour, ajoute l'article puis « J'ai reçu de la marchandise ».</p>}
      <Entier label="Me prévenir quand il en reste" value={seuil} onChange={setSeuil} />
      <Texte label="Code-barres" value={code} onChange={setCode} maxLength={64} inputMode="numeric" aide="Facultatif. Un lecteur USB ou Bluetooth l'écrit tout seul." onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} />
      {scannerDisponible() && <Bouton ton="doux" Icone={ScanBarcode} onClick={() => setScan(true)}>Scanner le code</Bouton>}
      {!p && <Bouton ton="texte" disabled={!nom.trim() || prix === '' || envoi.charge} onClick={() => void valider(true)}>Ajouter et passer au suivant</Bouton>}
      {scan && <Scanner fermer={() => setScan(false)} lu={(c) => { setCode(c); setScan(false); }} />}
    </Formulaire>
  );
}

function Entree({ p, fermer }: { p: Produit; fermer: () => void }) {
  const { id, entreprise } = useEspace();
  const [qte, setQte] = useState(''); const [cout, setCout] = useState(p.cout_moyen_pondere ? String(p.cout_moyen_pondere) : '');
  const [credit, setCredit] = useState<'paye' | 'credit'>('paye');
  const [moyen, setMoyen] = useState('especes'); const [fournisseur, setFournisseur] = useState<TiersChoisi | null>(null);
  const [echeance, setEcheance] = useState(''); const [tva, setTva] = useState(false);
  const [uuid] = useState(() => crypto.randomUUID());
  const envoi = useEnvoi();
  const total = Number(qte) * Number(cout);
  const tvaPossible = entreprise.regime_fiscal !== 'igs' && !!entreprise.assujetti_tva;
  return (
    <Formulaire titre="Marchandise reçue" detail={p.nom} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={!Number(qte) || cout === '' || (credit === 'credit' && !fournisseur)}
      bouton={total ? `Enregistrer ${fcfa(total * (tva ? 1 + TAUX_TVA_EFFECTIF : 1))}` : 'Enregistrer'} valider={() => void envoi.lancer(async () => {
        const r = await enregistrer(id, 'stock_entree', { produitId: p.id, quantite: Number(qte), coutUnitaire: Number(cout), aCredit: credit === 'credit', modePaiement: credit === 'credit' ? null : moyen,
          tiersId: fournisseur?.id ?? null, tauxTva: tva ? TAUX_TVA_EFFECTIF : 0, dateEcheance: credit === 'credit' && echeance ? echeance : null }, uuid);
        toast.success(r ? 'Stock mis à jour' : 'Gardé sur cet appareil, envoi au retour du réseau'); rafraichir(); fermer();
      })}>
      <div className="k-duo"><Entier label="Quantité" value={qte} onChange={setQte} autoFocus /><Montant label="Prix d'achat à l'unité" value={cout} onChange={setCout} /></div>
      <Onglets label="Règlement" value={credit} onChange={setCredit} options={[{ value: 'paye', label: 'Payé' }, { value: 'credit', label: 'À payer plus tard' }]} />
      {credit === 'paye' && <ChoixMoyen value={moyen} onChange={setMoyen} />}
      <ChampTiers type="fournisseur" value={fournisseur} onChange={setFournisseur} facultatif={credit === 'paye'} />
      {credit === 'credit' && <Texte label="À payer avant le" type="date" value={echeance} onChange={setEcheance} />}
      {tvaPossible && <Bascule label="TVA récupérable de 19,25 %" detail="Seulement avec une facture qui la mentionne" value={tva} onChange={setTva} />}
    </Formulaire>
  );
}

const MOTIFS = ["Écart d'inventaire", 'Casse', 'Vol', 'Périmé', 'Autre'];
/** On écrit ce qu'on a compté ; Kombi calcule la différence. */
function Correction({ p, fermer }: { p: Produit; fermer: () => void }) {
  const { id } = useEspace();
  const [compte, setCompte] = useState(''); const [motif, setMotif] = useState(MOTIFS[0]!);
  const envoi = useEnvoi();
  const delta = Number(compte) - p.stock_actuel;
  return (
    <Formulaire titre="Corriger la quantité" detail={`${p.nom}, ${nombre(p.stock_actuel)} selon Kombi`} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={compte === '' || delta === 0} bouton="Corriger"
      valider={() => void envoi.lancer(async () => { await ajusterStock(id, p.id, { delta, motif }); toast.success('Quantité corrigée'); rafraichir(); fermer(); })}>
      <Entier label="Quantité comptée en rayon" value={compte} onChange={setCompte} autoFocus />
      {compte !== '' && delta !== 0 && <p className={`k-info${delta < 0 ? ' ambre' : ''}`}>{delta < 0 ? `${nombre(-delta)} en moins` : `${nombre(delta)} en plus`}{p.cout_moyen_pondere ? `, soit ${fcfa(Math.abs(delta) * p.cout_moyen_pondere)}` : ''}</p>}
      <Liste label="Raison" value={motif} onChange={setMotif} options={MOTIFS.map((m) => ({ value: m, label: m }))} />
    </Formulaire>
  );
}

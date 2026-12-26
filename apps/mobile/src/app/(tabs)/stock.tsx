import { useLocalSearchParams } from 'expo-router';
import { Archive, ClipboardCheck, MessageCircle, Package, PackagePlus, Pencil, ScanBarcode, Truck } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ajusterStock, archiverProduit, conseilsStock, creerProduit, listerProduits, modifierProduit, mouvementsProduit, type Produit } from '../../commun/api';
import { TAUX_TVA_EFFECTIF } from '../../commun/tva';
import { annoncer, Bascule, Bouton, Carte, Chiffre, Chiffres, ChoixMoyen, Confirmer, DateChamp, Duo, Entier, Etat, Feuille, Fiche, Formulaire, Info, Ligne, Lignes, Liste, Montant, Onglets, Page, Rang, Recherche, Rond, T, Texte, Vide } from '../../composants/kit';
import { Scanner } from '../../composants/Scanner';
import { ChampTiers, type TiersChoisi } from '../../composants/tiers';
import { rafraichir, useDonnees, useEnvoi } from '../../lib/donnees';
import { enregistrer, uuid } from '../../lib/file';
import { contient, dateCourte, enUnites, fcfa, nombre, pluriel } from '../../lib/format';
import { whatsApp } from '../../lib/partage';
import { useEspace } from '../../lib/session';

export default function Stock() {
  const { id, peut } = useEspace(); const { nouveau } = useLocalSearchParams<{ nouveau?: string }>();
  const produits = useDonnees(id, 'produits', listerProduits);
  const [vue, setVue] = useState<'tous' | 'alerte' | 'conseils'>('tous'); const [q, setQ] = useState('');
  const [ouvert, setOuvert] = useState<string | null>(null); const [ajout, setAjout] = useState(false); const [scan, setScan] = useState(false); const [max, setMax] = useState(60);
  useEffect(() => { if (nouveau) setAjout(true); }, [nouveau]);
  const l = produits.data ?? []; const alertes = l.filter((p) => p.en_alerte); const p = l.find((x) => x.id === ouvert);
  const visibles = (vue === 'alerte' ? alertes : l).filter((x) => !q || contient(x.nom, q) || x.sku === q.trim());
  return (
    <Page>
      <Onglets label="Affichage" value={vue} onChange={setVue} options={[{ value: 'tous', label: 'Articles' }, { value: 'alerte', label: 'Bientôt vides', nb: alertes.length }, { value: 'conseils', label: 'Conseils' }]} />
      {vue === 'conseils' ? <Conseils ouvrir={setOuvert} /> : <>
        <View style={{ flexDirection: 'row', gap: 8 }}><Recherche value={q} onChange={setQ} placeholder="Chercher un article" /><Bouton ton="doux" Icone={ScanBarcode} label="Scanner" onClick={() => setScan(true)} /></View>
        {peut('stock:manage') && <Bouton bloc Icone={PackagePlus} onClick={() => setAjout(true)}>Ajouter un article</Bouton>}
        <Carte nue><Etat d={produits}>{() => !visibles.length ? <Vide Icone={Package} titre={q ? 'Aucun article trouvé' : vue === 'alerte' ? 'Tout est en quantité suffisante' : 'Aucun article'}>{!q && vue === 'tous' && 'Ajoute ce que tu vends : le nom, le prix et la quantité en rayon.'}</Vide> : <>
          {visibles.slice(0, max).map((x) => <Ligne key={x.id} avant={<Rond Icone={Package} ton={x.en_rupture ? 'rouge' : x.en_alerte ? 'ambre' : 'gris'} />} titre={x.nom} detail={fcfa(x.prix_vente)} droite={enUnites(x.stock_actuel, x.unite)} sousDroite={x.en_rupture ? <T s="petit" c="rouge">Rupture</T> : x.en_alerte ? <T s="petit" c="ambre">Bientôt vide</T> : undefined} onClick={() => setOuvert(x.id)} />)}
          {visibles.length > max && <Bouton bloc ton="texte" onClick={() => setMax(max + 100)}>Voir plus</Bouton>}
        </>}</Etat></Carte>
      </>}
      {p && <FicheArticle p={p} fermer={() => setOuvert(null)} />}
      {ajout && <FormArticle fermer={() => setAjout(false)} />}
      {scan && <Scanner fermer={() => setScan(false)} lu={(c) => { setScan(false); const x = l.find((a) => a.sku === c); if (x) setOuvert(x.id); else annoncer('Aucun article avec ce code', 'alerte'); }} />}
    </Page>
  );
}
function Conseils({ ouvrir }: { ouvrir: (id: string) => void }) {
  const { id, entreprise } = useEspace(); const d = useDonnees(id, 'conseils-stock', conseilsStock);
  return <Etat d={d}>{(x) => <>
    <Carte nue titre="À commander">{!x.aCommander.length ? <Vide Icone={ClipboardCheck} titre="Rien à commander">D'après tes ventes, ton stock tient au moins un mois.</Vide> : <>
      {x.aCommander.map((a) => <Ligne key={a.id} titre={a.nom} detail={a.stock <= 0 ? `Rupture, ${nombre(a.vendus30j)} vendus en 30 jours` : `Vide dans ${pluriel(Math.round(a.joursRestants), 'jour')}`} droite={`${nombre(a.quantiteConseillee)} à prendre`} sousDroite={a.coutEstime > 0 ? `environ ${fcfa(a.coutEstime)}` : undefined} onClick={() => ouvrir(a.id)} />)}
      <Bouton bloc ton="texte" Icone={MessageCircle} onClick={() => void whatsApp(null, `Commande de ${entreprise.raison_sociale}\n${x.aCommander.map((a) => `${a.quantiteConseillee} x ${a.nom}`).join('\n')}`)}>Envoyer la liste au fournisseur</Bouton></>}</Carte>
    <Carte nue titre="Ne se vend plus">{!x.dormants.length ? <Vide titre="Tout tourne">Chaque article a été vendu récemment.</Vide> : x.dormants.map((a) => <Ligne key={a.id} titre={a.nom} detail={a.derniereVente ? `Dernière vente le ${dateCourte(a.derniereVente)}` : 'Jamais vendu'} droite={fcfa(a.valeur)} sousDroite={`${nombre(a.stock)} en stock`} onClick={() => ouvrir(a.id)} />)}</Carte>
  </>}</Etat>;
}
const NOM_MVT: Record<string, string> = { entree: 'Entrée', sortie: 'Vente', ajustement: 'Correction' };
function FicheArticle({ p, fermer }: { p: Produit; fermer: () => void }) {
  const { id, peut } = useEspace(); const mvts = useDonnees(id, `mouvements-${p.id}`, (e) => mouvementsProduit(e, p.id));
  const [action, setAction] = useState<'entree' | 'compte' | 'modifier' | 'archiver' | null>(null); const fin = () => setAction(null);
  const cout = p.cout_moyen_pondere ?? 0; const gere = peut('stock:manage');
  return (
    <Feuille titre={p.nom} detail={p.sku ? `Code ${p.sku}` : undefined} fermer={fermer} pied={gere && <Bouton bloc Icone={Truck} onClick={() => setAction('entree')}>J'ai reçu de la marchandise</Bouton>}>
      <Chiffres><Chiffre nom="En stock" valeur={enUnites(p.stock_actuel, p.unite)} ton={p.en_rupture ? 'alerte' : p.en_alerte ? 'attente' : undefined} /><Chiffre nom="Prix de vente" valeur={fcfa(p.prix_vente)} /></Chiffres>
      <Fiche lignes={[p.cout_moyen_pondere !== undefined && ["Prix d'achat moyen", cout ? fcfa(cout) : 'Inconnu'], cout > 0 && p.prix_vente > 0 && ['Gain par vente', <T key="g" s="montant" c={p.prix_vente < cout ? 'rouge' : 'ok'}>{fcfa(p.prix_vente - cout)} ({Math.round(((p.prix_vente - cout) / p.prix_vente) * 100)} %)</T>], ['Alerte à partir de', nombre(p.seuil_alerte)]]} />
      {gere && <Rang><Bouton petit ton="doux" Icone={ClipboardCheck} onClick={() => setAction('compte')}>Corriger la quantité</Bouton><Bouton petit ton="doux" Icone={Pencil} onClick={() => setAction('modifier')}>Modifier</Bouton><Bouton petit ton="texte" Icone={Archive} onClick={() => setAction('archiver')}>Retirer</Bouton></Rang>}
      <T s="h3">Mouvements</T>
      <Etat d={mvts} lignes={3}>{(l) => !l.length ? <T s="doux">Aucun mouvement.</T> : <Lignes>{l.slice(0, 30).map((m) => <Ligne key={m.id} titre={m.motif && m.type === 'ajustement' ? m.motif : NOM_MVT[m.type] ?? m.type} detail={dateCourte(m.date)} droite={<T s="montant" c={m.type === 'sortie' || m.quantite < 0 ? 'encre' : 'ok'}>{m.type === 'sortie' ? `-${nombre(Math.abs(m.quantite))}` : `${m.quantite > 0 ? '+' : ''}${nombre(m.quantite)}`}</T>} />)}</Lignes>}</Etat>
      {action === 'entree' && <Entree p={p} fermer={fin} />}
      {action === 'compte' && <Correction p={p} fermer={fin} />}
      {action === 'modifier' && <FormArticle p={p} fermer={fin} />}
      {action === 'archiver' && <Confirmer titre={`Retirer ${p.nom} ?`} bouton="Retirer de la vente" fermer={fin} faire={async () => { await archiverProduit(id, p.id); void rafraichir(); fermer(); annoncer('Article retiré'); }}>Il n'apparaîtra plus en caisse ni dans le stock. Les ventes passées sont conservées.</Confirmer>}
    </Feuille>
  );
}
function FormArticle({ p, fermer }: { p?: Produit; fermer: () => void }) {
  const { id } = useEspace();
  const [nom, setNom] = useState(p?.nom ?? ''); const [prix, setPrix] = useState(p ? String(p.prix_vente) : ''); const [code, setCode] = useState(p?.sku ?? ''); const [seuil, setSeuil] = useState(p ? String(p.seuil_alerte) : '');
  const [stock, setStock] = useState(''); const [cout, setCout] = useState(''); const [scan, setScan] = useState(false); const envoi = useEnvoi();
  const valider = (encore: boolean) => void envoi.lancer(async () => {
    const commun = { nom: nom.trim(), sku: code.trim() || null, prixVente: Number(prix), seuilAlerte: Number(seuil) || 0 };
    if (p) await modifierProduit(id, p.id, commun); else await creerProduit(id, { ...commun, ...(Number(stock) > 0 && { stockInitial: Number(stock), coutInitial: Number(cout) || 0 }) });
    void rafraichir(); annoncer(p ? 'Article modifié' : `${nom.trim()} ajouté`);
    if (encore) { setNom(''); setPrix(''); setCode(''); setStock(''); setCout(''); } else fermer();
  });
  return (
    <Formulaire titre={p ? "Modifier l'article" : 'Nouvel article'} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={!nom.trim() || prix === ''} bouton={p ? 'Enregistrer' : "Ajouter l'article"} valider={() => valider(false)}>
      <Bouton bloc ton="doux" Icone={ScanBarcode} onClick={() => setScan(true)}>{code ? `Code ${code}` : 'Scanner le code-barres'}</Bouton>
      <Texte label="Nom" value={nom} onChange={setNom} maxLength={120} /><Montant label="Prix de vente" value={prix} onChange={setPrix} />
      {!p && <><Duo><Entier label="Quantité en rayon" value={stock} onChange={setStock} /><Montant label="Prix d'achat" value={cout} onChange={setCout} /></Duo><T s="petit">La quantité est comptée comme déjà payée. Pour un achat du jour, ajoute l'article puis « J'ai reçu de la marchandise ».</T></>}
      <Entier label="Me prévenir quand il en reste" value={seuil} onChange={setSeuil} /><Texte label="Code-barres" value={code} onChange={setCode} maxLength={64} keyboardType="number-pad" aide="Facultatif" />
      {!p && <Bouton bloc ton="texte" disabled={!nom.trim() || prix === '' || envoi.charge} onClick={() => valider(true)}>Ajouter et passer au suivant</Bouton>}
      {scan && <Scanner fermer={() => setScan(false)} lu={(c) => { setCode(c); setScan(false); }} />}
    </Formulaire>
  );
}
function Entree({ p, fermer }: { p: Produit; fermer: () => void }) {
  const { id, entreprise } = useEspace();
  const [qte, setQte] = useState(''); const [cout, setCout] = useState(p.cout_moyen_pondere ? String(p.cout_moyen_pondere) : ''); const [regle, setRegle] = useState<'paye' | 'credit'>('paye'); const [moyen, setMoyen] = useState('especes');
  const [fournisseur, setFournisseur] = useState<TiersChoisi | null>(null); const [echeance, setEcheance] = useState(''); const [tva, setTva] = useState(false); const [u] = useState(uuid); const envoi = useEnvoi();
  const total = Number(qte) * Number(cout); const credit = regle === 'credit';
  return (
    <Formulaire titre="Marchandise reçue" detail={p.nom} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={!Number(qte) || cout === '' || (credit && !fournisseur)} bouton={total ? `Enregistrer ${fcfa(total * (tva ? 1 + TAUX_TVA_EFFECTIF : 1))}` : 'Enregistrer'} valider={() => void envoi.lancer(async () => {
      const r = await enregistrer(id, 'stock_entree', { produitId: p.id, quantite: Number(qte), coutUnitaire: Number(cout), aCredit: credit, modePaiement: credit ? null : moyen, tiersId: fournisseur?.id ?? null, tauxTva: tva ? TAUX_TVA_EFFECTIF : 0, dateEcheance: credit && echeance ? echeance : null }, u);
      annoncer(r ? 'Stock mis à jour' : 'Gardé sur ce téléphone, envoi au retour du réseau'); void rafraichir(); fermer();
    })}>
      <Duo><Entier label="Quantité" value={qte} onChange={setQte} autoFocus /><Montant label="Prix à l'unité" value={cout} onChange={setCout} /></Duo>
      <Onglets label="Règlement" value={regle} onChange={setRegle} options={[{ value: 'paye', label: 'Payé' }, { value: 'credit', label: 'À payer plus tard' }]} />
      {!credit && <ChoixMoyen value={moyen} onChange={setMoyen} />}
      <ChampTiers type="fournisseur" value={fournisseur} onChange={setFournisseur} facultatif={!credit} />
      {credit && <DateChamp label="À payer avant le" value={echeance} onChange={setEcheance} facultatif />}
      {entreprise.regime_fiscal !== 'igs' && !!entreprise.assujetti_tva && <Bascule label="TVA récupérable de 19,25 %" detail="Seulement avec une facture qui la mentionne" value={tva} onChange={setTva} />}
    </Formulaire>
  );
}
const MOTIFS = ["Écart d'inventaire", 'Casse', 'Vol', 'Périmé', 'Autre'];
function Correction({ p, fermer }: { p: Produit; fermer: () => void }) {
  const { id } = useEspace(); const [compte, setCompte] = useState(''); const [motif, setMotif] = useState(MOTIFS[0]!); const envoi = useEnvoi(); const delta = Number(compte) - p.stock_actuel;
  return (
    <Formulaire titre="Corriger la quantité" detail={`${p.nom}, ${nombre(p.stock_actuel)} selon Kombi`} fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bloque={compte === '' || delta === 0} bouton="Corriger" valider={() => void envoi.lancer(async () => { await ajusterStock(id, p.id, { delta, motif }); annoncer('Quantité corrigée'); void rafraichir(); fermer(); })}>
      <Entier label="Quantité comptée en rayon" value={compte} onChange={setCompte} autoFocus />
      {compte !== '' && delta !== 0 && <Info ambre={delta < 0}>{delta < 0 ? `${nombre(-delta)} en moins` : `${nombre(delta)} en plus`}{p.cout_moyen_pondere ? `, soit ${fcfa(Math.abs(delta) * p.cout_moyen_pondere)}` : ''}</Info>}
      <Liste label="Raison" value={motif} onChange={setMotif} options={MOTIFS.map((m) => ({ value: m, label: m }))} />
    </Formulaire>
  );
}

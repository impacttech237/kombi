import { router, Tabs } from 'expo-router';
import { Check, Clock, FilePen, MessageCircle, Minus, PackagePlus, PauseCircle, Percent, Plus, Printer, ScanBarcode, ShoppingCart, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { listerProduits, type Produit } from '../../commun/api';
import { TAUX_TVA_EFFECTIF } from '../../commun/tva';
import { annoncer, Bandeau, Bouton, ChoixMoyen, DateChamp, Entier, Etat, Feuille, Formulaire, Info, Ligne, Lignes, Montant, Onglets, Rang, Recherche, Rond, T, Texte, Total, useLarge, vibrer, vibrerOk, Vide } from '../../composants/kit';
import { Scanner } from '../../composants/Scanner';
import { ChampTiers, type TiersChoisi } from '../../composants/tiers';
import { ecrire, lire } from '../../lib/disque';
import { rafraichir, useDonnees, useEnvoi } from '../../lib/donnees';
import { enregistrer, uuid } from '../../lib/file';
import { contient, fcfa, nombre, nomMoyen, pluriel } from '../../lib/format';
import { ouvrirPdf, partagerWhatsApp, whatsApp } from '../../lib/partage';
import { useEspace } from '../../lib/session';
import { P, useC } from '../../lib/theme';

interface Article { cle: string; produitId?: string; designation: string; prix: number; quantite: number; remise: number }
interface DeCote { id: string; nom: string; le: number; articles: Article[] }
interface Recu { venteId: string | null; total: number; moyen: string | null; rendu: number; client: TiersChoisi | null; articles: Article[] }
const prixNet = (a: Article) => Math.max(0, Math.round(a.prix * (1 - a.remise / 100)));

/** Le panier appartient à une entreprise : en changer repart de son propre panier. */
export default function Ecran() { const { id } = useEspace(); return id ? <Caisse key={id} /> : null; }

function Caisse() {
  const { entreprise, id, peut } = useEspace(); const C = useC(); const large = useLarge(); const { width } = useWindowDimensions();
  const service = entreprise.secteur === 'service';
  const produits = useDonnees(!service && id, 'produits', listerProduits);
  const [articles, setArticles] = useState<Article[]>(() => lire('panier', id) ?? []);
  const [cote, setCote] = useState<DeCote[]>(() => lire('decote', id) ?? []);
  const [q, setQ] = useState('');
  const [ouvert, setOuvert] = useState<'scan' | 'libre' | 'panier' | 'payer' | 'reprendre' | null>(null);
  const [remise, setRemise] = useState<Article | null>(null); const [recu, setRecu] = useState<Recu | null>(null);
  useEffect(() => { ecrire('panier', id, articles); }, [articles, id]);
  useEffect(() => { ecrire('decote', id, cote); }, [cote, id]);
  const fermer = () => setOuvert(null);

  const parId = useMemo(() => new Map((produits.data ?? []).map((p) => [p.id, p])), [produits.data]);
  const visibles = useMemo(() => (produits.data ?? []).filter((p) => !q || contient(p.nom, q) || p.sku === q.trim()), [produits.data, q]);
  const nb = articles.reduce((s, a) => s + a.quantite, 0);
  const ht = articles.reduce((s, a) => s + prixNet(a) * a.quantite, 0);
  const taux = entreprise.regime_fiscal !== 'igs' && entreprise.assujetti_tva ? TAUX_TVA_EFFECTIF : 0;
  const tva = Math.round(ht * taux); const total = ht + tva;

  const ajouter = (p: Produit) => { vibrer(); setArticles((l) => l.some((a) => a.produitId === p.id) ? l.map((a) => a.produitId === p.id ? { ...a, quantite: a.quantite + 1 } : a) : [...l, { cle: p.id, produitId: p.id, designation: p.nom, prix: p.prix_vente, quantite: 1, remise: 0 }]); };
  const changer = (cle: string, x: Partial<Article>) => setArticles((l) => l.map((a) => a.cle === cle ? { ...a, ...x } : a).filter((a) => a.quantite > 0));
  const scanne = (code: string) => { const p = (produits.data ?? []).find((x) => x.sku && x.sku === code.trim()); if (p) { ajouter(p); annoncer(`${p.nom} ajouté`); } else annoncer('Aucun article avec ce code', 'alerte'); };

  const panier = articles.length === 0 ? <Vide Icone={ShoppingCart} titre="Panier vide">Touche un article pour l'ajouter.</Vide> : (
    <View style={{ gap: 4 }}>{articles.map((a) => {
      const p = a.produitId ? parId.get(a.produitId) : undefined; const manque = p && a.quantite > p.stock_actuel;
      const bouton = { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' } as const;
      return (
        <View key={a.cle} style={{ gap: 8, paddingVertical: 12, borderBottomWidth: 1, borderColor: C.ligneDouce }}>
          <View style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1 }}><T s="fort">{a.designation}</T><T s="petit" c={manque ? 'rouge' : 'gris'}>{manque ? `Il en reste ${Math.max(0, p.stock_actuel)} en stock` : `${fcfa(prixNet(a))} l'unité`}{a.remise > 0 ? `, remise ${a.remise} %` : ''}</T></View><T s="montant">{fcfa(prixNet(a) * a.quantite)}</T></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.creux, borderRadius: 14 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Retirer un ${a.designation}`} style={bouton} onPress={() => { vibrer(); changer(a.cle, { quantite: a.quantite - 1 }); }}>{a.quantite === 1 ? <Trash2 size={19} color={C.encre} /> : <Minus size={20} color={C.encre} />}</Pressable>
              <T s="montant" style={{ minWidth: 34, textAlign: 'center', fontSize: 18 }}>{a.quantite}</T>
              <Pressable accessibilityRole="button" accessibilityLabel={`Ajouter un ${a.designation}`} style={bouton} onPress={() => { vibrer(); changer(a.cle, { quantite: a.quantite + 1 }); }}><Plus size={20} color={C.encre} /></Pressable>
            </View>
            <Bouton petit ton="texte" Icone={Percent} onClick={() => setRemise(a)}>Prix, quantité</Bouton>
          </View>
        </View>
      );
    })}</View>
  );
  const pied = articles.length > 0 && <>
    {tva > 0 && <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T s="doux">TVA 19,25 %</T><T s="doux">{fcfa(tva)}</T></View>}
    <Total nom="Total" valeur={fcfa(total)} />
    <Bouton bloc disabled={total <= 0} onClick={() => setOuvert('payer')}>Encaisser</Bouton>
    <Rang style={{ justifyContent: 'center' }}>
      <Bouton petit ton="texte" Icone={PauseCircle} onClick={() => { setCote((l) => [{ id: uuid(), nom: articles[0]!.designation, le: Date.now(), articles }, ...l]); setArticles([]); fermer(); annoncer('Panier mis de côté'); }}>Mettre de côté</Bouton>
      <Bouton petit ton="texte" Icone={Trash2} onClick={() => { setArticles([]); fermer(); }}>Vider</Bouton>
    </Rang>
  </>;
  const zone = large ? width - 190 - 380 : width; const colonnes = Math.max(2, Math.floor((zone - 32) / 172)); const largeur = Math.floor((zone - 32 - 10 * (colonnes - 1)) / colonnes);

  return (
    <View style={{ flex: 1, backgroundColor: C.fond }}>
      <Tabs.Screen options={{ headerRight: () => cote.length > 0 && <View style={{ paddingRight: 12 }}><Bouton petit ton="doux" Icone={Clock} onClick={() => setOuvert('reprendre')}>{`${cote.length} de côté`}</Bouton></View> }} />
      <Bandeau />
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 12, paddingTop: 4 }}>
            {!service && <Recherche value={q} onChange={setQ} placeholder="Chercher un article" />}
            {!service && <Bouton Icone={ScanBarcode} label="Scanner" onClick={() => setOuvert('scan')} />}
            <Bouton ton="doux" Icone={FilePen} label="Article libre" onClick={() => setOuvert('libre')}>{service ? 'Ajouter une prestation' : undefined}</Bouton>
          </View>
          {service ? (large || <ScrollView contentContainerStyle={{ padding: 16 }}>{panier}</ScrollView>) : <Etat d={produits}>{() => (
            <FlatList key={colonnes} data={visibles} numColumns={colonnes} keyExtractor={(p) => p.id} keyboardShouldPersistTaps="handled" columnWrapperStyle={{ gap: 10 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingBottom: 110 }}
              ListEmptyComponent={q ? <Vide titre="Aucun article trouvé" action={<Bouton ton="doux" onClick={() => setOuvert('libre')}>Vendre un article libre</Bouton>} /> : <Vide Icone={PackagePlus} titre="Aucun article" action={peut('stock:manage') && <Bouton onClick={() => router.navigate('/stock?nouveau=1')}>Ajouter un article</Bouton>}>Ajoute tes articles, ou vends tout de suite avec « Article libre ».</Vide>}
              renderItem={({ item: p }) => <Case p={p} pris={articles.find((a) => a.produitId === p.id)?.quantite} largeur={largeur} ajouter={ajouter} />} />
          )}</Etat>}
        </View>
        {large && <View style={{ width: 380, backgroundColor: C.surface, padding: 18, gap: 12 }}><T s="h2">Panier</T><ScrollView style={{ flex: 1 }}>{panier}</ScrollView>{pied}</View>}
      </View>
      {!large && nb > 0 && (
        <Pressable accessibilityRole="button" onPress={() => setOuvert(service ? 'payer' : 'panier')} style={({ pressed }) => ({ position: 'absolute', left: 12, right: 12, bottom: 12, minHeight: 60, borderRadius: 18, backgroundColor: C.action, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', elevation: 6, opacity: pressed ? 0.9 : 1 })}>
          <Text style={{ color: C.surAction, fontFamily: P.s, fontSize: 16 }}>{service ? 'Encaisser' : `Panier, ${pluriel(nb, 'article')}`}</Text><Text style={{ color: C.surAction, fontFamily: P.t, fontSize: 19 }}>{fcfa(total)}</Text>
        </Pressable>
      )}
      {ouvert === 'panier' && articles.length > 0 && <Feuille titre="Panier" fermer={fermer} pied={pied}>{panier}{remise && <PrixRemise article={remise} fermer={() => setRemise(null)} valider={(x) => { changer(remise.cle, x); setRemise(null); }} />}</Feuille>}
      {ouvert !== 'panier' && remise && <PrixRemise article={remise} fermer={() => setRemise(null)} valider={(x) => { changer(remise.cle, x); setRemise(null); }} />}
      {ouvert === 'scan' && <Scanner continu fermer={fermer} lu={scanne} bas={nb > 0 ? `${pluriel(nb, 'article')}, ${fcfa(total)}` : undefined} />}
      {ouvert === 'libre' && <ArticleLibre fermer={fermer} ajouter={(a) => { setArticles((l) => [...l, a]); fermer(); }} />}
      {ouvert === 'reprendre' && <Feuille titre="Paniers mis de côté" fermer={fermer}><Lignes>{cote.map((p) => <Ligne key={p.id} avant={<Rond Icone={PauseCircle} ton="gris" />} titre={p.nom + (p.articles.length > 1 ? ` et ${p.articles.length - 1} de plus` : '')}
        detail={new Date(p.le).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} droite={fcfa(p.articles.reduce((s, a) => s + prixNet(a) * a.quantite, 0))} onClick={() => {
          const reste = cote.filter((x) => x.id !== p.id);
          // Le panier en cours n'est jamais perdu : il prend la place de celui qu'on reprend.
          setCote(articles.length ? [{ id: uuid(), nom: articles[0]!.designation, le: Date.now(), articles }, ...reste] : reste); setArticles(p.articles); fermer();
        }} />)}</Lignes></Feuille>}
      {ouvert === 'payer' && <Encaisser articles={articles} total={total} taux={taux} fermer={fermer} fini={(r) => {
        const vendus = new Map(articles.filter((a) => a.produitId).map((a) => [a.produitId!, a.quantite]));
        produits.remplacer((l) => l?.map((p) => { const s = p.stock_actuel - (vendus.get(p.id) ?? 0); return { ...p, stock_actuel: s, en_rupture: s <= 0 ? 1 : 0, en_alerte: s <= p.seuil_alerte ? 1 : 0 }; }));
        vibrerOk(); fermer(); setArticles([]); setQ(''); setRecu(r); if (r.venteId) void rafraichir();
      }} />}
      {recu && <RecuVente recu={recu} fermer={() => setRecu(null)} />}
    </View>
  );
}
function Case({ p, pris, largeur, ajouter }: { p: Produit; pris?: number; largeur: number; ajouter: (p: Produit) => void }) {
  const C = useC();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${p.nom}, ${fcfa(p.prix_vente)}`} onPress={() => ajouter(p)}
      style={({ pressed }) => ({ flex: 1, maxWidth: largeur, minHeight: 116, backgroundColor: pressed ? C.voile : C.surface, borderRadius: 18, borderWidth: 2, borderColor: pris ? C.vert : 'transparent', padding: 13, justifyContent: 'space-between', gap: 8 })}>
      <View style={{ flexDirection: 'row', gap: 6 }}><T s="fort" numberOfLines={2} style={{ flex: 1, fontSize: 15, lineHeight: 20 }}>{p.nom}</T>{!!pris && <View style={{ minWidth: 26, height: 26, paddingHorizontal: 6, borderRadius: 13, backgroundColor: C.vert, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.surAction, fontFamily: P.t, fontSize: 14 }}>{pris}</Text></View>}</View>
      <View><T s="montant" numberOfLines={1} adjustsFontSizeToFit>{fcfa(p.prix_vente)}</T><T s="petit" c={p.en_alerte ? 'ambre' : 'gris'}>{p.en_rupture ? 'Rupture' : `${nombre(p.stock_actuel)} en stock`}</T></View>
    </Pressable>
  );
}
function ArticleLibre({ ajouter, fermer }: { ajouter: (a: Article) => void; fermer: () => void }) {
  const [nom, setNom] = useState(''); const [prix, setPrix] = useState(''); const [qte, setQte] = useState('1');
  return (
    <Formulaire titre="Article libre" detail="Vendu sans toucher au stock" fermer={fermer} bouton="Ajouter au panier" charge={false} bloque={!nom.trim() || !Number(prix) || !Number(qte)} valider={() => ajouter({ cle: uuid(), designation: nom.trim(), prix: Number(prix), quantite: Number(qte), remise: 0 })}>
      <Texte label="Désignation" value={nom} onChange={setNom} autoFocus maxLength={120} /><Montant label="Prix" value={prix} onChange={setPrix} /><Entier label="Quantité" value={qte} onChange={setQte} />
    </Formulaire>
  );
}
function PrixRemise({ article, valider, fermer }: { article: Article; valider: (x: Partial<Article>) => void; fermer: () => void }) {
  const [prix, setPrix] = useState(String(article.prix)); const [pct, setPct] = useState(article.remise ? String(article.remise) : ''); const [qte, setQte] = useState(String(article.quantite));
  const r = Math.min(99, Number(pct) || 0);
  return (
    <Formulaire titre={article.designation} fermer={fermer} bouton="Appliquer" charge={false} bloque={!Number(prix) || !Number(qte)} valider={() => valider({ prix: Number(prix), remise: r, quantite: Number(qte) })}>
      <Entier label="Quantité" value={qte} onChange={(v) => setQte(v.slice(0, 5))} /><Montant label="Prix pour ce client" value={prix} onChange={setPrix} /><Entier label="Remise" suffixe="%" value={pct} onChange={(v) => setPct(v.slice(0, 2))} />
      <Total nom="Prix à l'unité" valeur={fcfa(Math.round(Number(prix) * (1 - r / 100)))} />
    </Formulaire>
  );
}
const COUPURES = [500, 1000, 2000, 5000, 10000];
function Encaisser({ articles, total, taux, fermer, fini }: { articles: Article[]; total: number; taux: number; fermer: () => void; fini: (r: Recu) => void }) {
  const { id } = useEspace(); const C = useC();
  const [mode, setMode] = useState<'comptant' | 'credit'>('comptant'); const [moyen, setMoyen] = useState('especes'); const [donne, setDonne] = useState('');
  const [client, setClient] = useState<TiersChoisi | null>(null); const [echeance, setEcheance] = useState('');
  const [u] = useState(uuid); const envoi = useEnvoi();
  const rendu = Number(donne) - total; const credit = mode === 'credit';
  const ronds = [...new Set(COUPURES.map((c) => Math.ceil(total / c) * c))].filter((x) => x > total).slice(0, 4);
  return (
    <Formulaire titre={fcfa(total)} detail="À encaisser" fermer={fermer} charge={envoi.charge} erreur={envoi.erreur} bouton={credit ? 'Enregistrer la vente à crédit' : 'Valider la vente'} valider={() => {
      if (credit && !client) { envoi.setErreur('Choisis le client qui te doit cet argent'); return; }
      void envoi.lancer(async () => {
        const r = await enregistrer<{ venteId: string }>(id, 'vente', {
          lignes: articles.map((a) => ({ designation: a.designation, quantite: a.quantite, prixUnitaire: prixNet(a), ...(a.produitId && { produitId: a.produitId }), tauxTva: taux })),
          modePaiement: credit ? null : moyen, aCredit: credit, tiersId: client?.id ?? null, dateEcheance: credit && echeance ? echeance : null,
        }, u);
        fini({ venteId: r?.venteId ?? null, total, moyen: credit ? null : moyen, rendu: !credit && moyen === 'especes' ? Math.max(0, rendu) : 0, client, articles });
      });
    }}>
      <Onglets label="Règlement" value={mode} onChange={setMode} options={[{ value: 'comptant', label: 'Payé maintenant' }, { value: 'credit', label: 'À crédit' }]} />
      {credit ? <><ChampTiers type="client" value={client} onChange={setClient} label="Qui doit payer ?" /><DateChamp label="Date promise" value={echeance} onChange={setEcheance} facultatif aide="Kombi te préviendra en cas de retard" /></> : <>
        <ChoixMoyen value={moyen} onChange={setMoyen} />
        {moyen === 'especes' && <>
          <Montant label="Le client donne" value={donne} onChange={setDonne} />
          {ronds.length > 0 && <Rang>{ronds.map((r) => <Bouton key={r} petit ton="doux" onClick={() => setDonne(String(r))}>{nombre(r)}</Bouton>)}</Rang>}
          {!!donne && rendu !== 0 && <View style={{ backgroundColor: rendu < 0 ? C.ambreDoux : C.okDoux, borderRadius: 16, padding: 15 }}><Total nom={rendu < 0 ? 'Il manque' : 'À rendre'} valeur={fcfa(Math.abs(rendu))} /></View>}
        </>}
        <ChampTiers type="client" value={client} onChange={setClient} facultatif />
      </>}
    </Formulaire>
  );
}
function RecuVente({ recu, fermer }: { recu: Recu; fermer: () => void }) {
  const { id, entreprise } = useEspace(); const C = useC();
  const texte = [entreprise.raison_sociale, ...recu.articles.map((a) => `${a.quantite} x ${a.designation} : ${fcfa(prixNet(a) * a.quantite)}`), `Total : ${fcfa(recu.total)}`, recu.moyen ? `Payé : ${nomMoyen(recu.moyen)}` : 'À crédit', 'Merci !'].join('\n');
  return (
    <Feuille titre="Vente enregistrée" fermer={fermer} pied={<Bouton bloc onClick={fermer}>Nouvelle vente</Bouton>}>
      <View style={{ alignItems: 'center', gap: 6 }}><Rond Icone={Check} /><T s="gros">{fcfa(recu.total)}</T><T s="doux">{recu.moyen ? nomMoyen(recu.moyen) : `À crédit, ${recu.client?.nom}`}</T></View>
      {recu.rendu > 0 && <View style={{ backgroundColor: C.okDoux, borderRadius: 16, padding: 15 }}><Total nom="Monnaie à rendre" valeur={fcfa(recu.rendu)} /></View>}
      {!recu.venteId && <Info ambre>Pas de réseau : la vente est gardée sur ce téléphone et partira toute seule.</Info>}
      <Bouton bloc ton="doux" Icone={MessageCircle} onClick={() => void (recu.venteId ? partagerWhatsApp(id, 'vente', recu.venteId, recu.client?.telephone, `Merci pour votre achat chez ${entreprise.raison_sociale}. Votre reçu de ${fcfa(recu.total)} :`) : whatsApp(recu.client?.telephone, texte))}>Envoyer le reçu sur WhatsApp</Bouton>
      {recu.venteId && <Bouton bloc ton="doux" Icone={Printer} onClick={() => void ouvrirPdf(id, 'vente', recu.venteId!)}>Ouvrir le reçu à imprimer</Bouton>}
    </Feuille>
  );
}

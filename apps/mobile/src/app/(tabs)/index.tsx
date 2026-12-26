import { router, Tabs } from 'expo-router';
import { CircleCheck, PackagePlus, ScrollText, ShoppingCart, TriangleAlert, Wallet } from 'lucide-react-native';
import { useSyncExternalStore } from 'react';
import { Pressable, View } from 'react-native';
import { getCockpit, listerDecisions, listerOperationsTresorerie, listerProduits, listerVentesRecentes, resumeJour, soldesTresorerie, tendance7Jours } from '../../commun/api';
import { Bouton, Carte, Chiffre, Chiffres, Etat, Info, Lien, Ligne, Page, Rond, T, Vedette, Vide } from '../../composants/kit';
import { useDonnees } from '../../lib/donnees';
import { file } from '../../lib/file';
import { abrege, COMPTES, enDate, fcfa, pluriel } from '../../lib/format';
import { useEspace } from '../../lib/session';
import { useC } from '../../lib/theme';

export default function Accueil() {
  const { id, nom, peut, entreprise } = useEspace(); const C = useC();
  const ventes = peut('vente:read'); const finance = peut('compta:read');
  const jour = useDonnees(ventes && id, 'jour', (e) => resumeJour(e));
  const tendance = useDonnees(ventes && id, 'tendance', tendance7Jours);
  const soldes = useDonnees(finance && id, 'soldes', soldesTresorerie);
  const cockpit = useDonnees(finance && id, 'cockpit', getCockpit);
  const decisions = useDonnees(peut('decision:read') && id, 'decisions', listerDecisions);
  const refusees = useSyncExternalStore(file.suivre, file.lire, file.lire).filter((s) => s.erreur).length;
  const j = jour.data; const mois = cockpit.data?.comparaisonMensuelle;
  const ecart = j?.veille && j.ventes > 0 && j.veille.ventes > 0 ? Math.round(((j.ventes - j.veille.ventes) / j.veille.ventes) * 100) : null;
  return (
    <Page>
      <Tabs.Screen options={{ headerTitle: entreprise.raison_sociale || 'Kombi' }} />
      <T s="titre">{new Date().getHours() < 18 ? 'Bonjour' : 'Bonsoir'} {nom.split(' ')[0]}</T>
      {refusees > 0 && <Pressable accessibilityRole="button" onPress={() => router.push('/attente')}><Info ambre>{pluriel(refusees, 'saisie')} à revoir : touche ici pour voir pourquoi.</Info></Pressable>}
      {ventes && <Vedette nom="Ventes du jour" valeur={j ? fcfa(j.ventes) : ' '} detail={j && [pluriel(j.nbVentes, 'vente') + (j.nbFactures > 0 ? ` et ${pluriel(j.nbFactures, 'facture')}` : ''), ecart !== null && Math.abs(ecart) <= 300 && `${ecart >= 0 ? '+' : ''}${ecart} % par rapport à hier`, j.ventesCredit > 0 && `dont ${fcfa(j.ventesCredit)} à crédit`].filter(Boolean).join(', ')}>
        {peut('vente:create') && <View style={{ flex: 1 }}><Bouton bloc petit Icone={ShoppingCart} onClick={() => router.navigate('/caisse')}>Vendre</Bouton></View>}
        {peut('depense:manage') && <View style={{ flex: 1 }}><Bouton bloc petit ton="clair" onClick={() => router.push('/depenses?nouveau=1')}>Dépense</Bouton></View>}
        {peut('facture:manage') && <View style={{ flex: 1 }}><Bouton bloc petit ton="clair" onClick={() => router.push('/factures?nouveau=facture')}>Facture</Bouton></View>}
      </Vedette>}
      {!ventes && peut('commande:read') && <Carte nue><Ligne avant={<Rond Icone={ScrollText} />} titre="Voir les commandes en cours" onClick={() => router.push('/commandes')} /></Carte>}
      {!ventes && peut('stock:read') && <Carte nue><Ligne avant={<Rond Icone={PackagePlus} />} titre="Voir le stock" onClick={() => router.navigate('/stock')} /></Carte>}
      {peut('entreprise:manage') && <PremiersPas />}
      {finance && <Carte titre="Argent disponible" action={<Lien onPress={() => router.navigate('/argent')}>{soldes.data ? fcfa(Object.values(soldes.data).reduce((s, x) => s + x, 0)) : 'Voir'}</Lien>}>
        <Etat d={soldes} lignes={2}>{(s) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{COMPTES.map((c) => (
          <View key={c.code} style={{ flexGrow: 1, flexBasis: '44%', backgroundColor: C.doux, borderRadius: 16, padding: 13, gap: 4 }}>
            <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center' }}><c.Icone size={17} color={C[c.couleur]} /><T s="petit" numberOfLines={1}>{c.nom}</T></View>
            <T s="montant" c={s[c.code] < 0 ? 'rouge' : 'encre'} numberOfLines={1} adjustsFontSizeToFit>{fcfa(s[c.code])}</T>
          </View>
        ))}</View>}</Etat>
      </Carte>}
      {peut('decision:read') && <Carte nue titre="À décider" action={!!decisions.data?.length && <Lien onPress={() => router.push('/a-decider')}>Tout voir</Lien>}>
        <Etat d={decisions} lignes={3}>{(l) => l.length ? l.slice(0, 3).map((d, i) => <Ligne key={i} avant={<Rond Icone={TriangleAlert} ton={d.urgence === 'haute' ? 'rouge' : d.urgence === 'moyenne' ? 'ambre' : 'gris'} />} titre={d.probleme} detail={d.actionSuggeree} onClick={() => router.push('/a-decider')} />)
          : <Ligne avant={<Rond Icone={CircleCheck} />} titre="Rien d'urgent" detail="Kombi te préviendra ici si quelque chose demande ton attention" />}</Etat>
      </Carte>}
      {ventes && <Carte titre="7 derniers jours" action={<Lien onPress={() => router.push('/ventes')}>Tout voir</Lien>}>
        <Etat d={tendance} lignes={2}>{(t) => t.some((x) => x.total > 0) ? <Semaine jours={t} /> : <Vide Icone={ShoppingCart} titre="Pas encore de vente cette semaine" />}</Etat>
      </Carte>}
      {finance && mois && <Chiffres>
        <Chiffre nom="Ventes du mois" valeur={fcfa(mois.moisCourant.ca)} /><Chiffre nom="Il te reste" valeur={fcfa(mois.moisCourant.resultat)} ton={mois.moisCourant.resultat < 0 ? 'alerte' : 'ok'} detail="après coût des articles et dépenses" />
      </Chiffres>}
    </Page>
  );
}
function Semaine({ jours }: { jours: { jour: string; total: number }[] }) {
  const C = useC(); const haut = Math.max(1, ...jours.map((x) => x.total));
  return <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>{jours.map((x, i) => (
    <View key={x.jour} accessible accessibilityLabel={`${enDate(x.jour).toLocaleDateString('fr-FR', { weekday: 'long' })} : ${fcfa(x.total)}`} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      <T s="petit" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 11.5 }}>{x.total ? abrege(x.total) : ''}</T>
      <View style={{ width: '100%', maxWidth: 44, height: Math.max(4, (x.total / haut) * 110), borderRadius: 8, backgroundColor: C.vert, opacity: i === jours.length - 1 ? 1 : 0.42 }} />
      <T s="petit" style={{ fontSize: 12.5 }}>{enDate(x.jour).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}</T>
    </View>
  ))}</View>;
}
/** Affiché tant qu'il reste une étape ; disparaît tout seul ensuite. */
function PremiersPas() {
  const { id, entreprise } = useEspace();
  const service = entreprise.secteur === 'service';
  const produits = useDonnees(!service && id, 'produits', listerProduits); const ops = useDonnees(id, 'operations-argent', listerOperationsTresorerie); const ventes = useDonnees(id, 'ventes-recentes', listerVentesRecentes);
  if (!ops.data || !ventes.data || (!service && !produits.data)) return null;
  const etapes = [
    !service && !produits.data!.length && { titre: 'Ajouter mes articles', detail: 'Le nom, le prix, le code-barres', Icone: PackagePlus, aller: '/stock?nouveau=1' },
    !ops.data.some((o) => o.type === 'depart') && { titre: "Dire combien d'argent j'ai", detail: 'Caisse, Mobile Money, banque', Icone: Wallet, aller: '/argent?nouveau=depart' },
    !ventes.data.length && { titre: 'Faire ma première vente', detail: 'Le stock et l’argent se mettent à jour', Icone: ShoppingCart, aller: '/caisse' },
  ].filter((x) => !!x);
  if (!etapes.length) return null;
  return <Carte nue titre="Pour bien démarrer">{etapes.map((e) => <Ligne key={e.titre} avant={<Rond Icone={e.Icone} />} titre={e.titre} detail={e.detail} onClick={() => router.navigate(e.aller as '/')} />)}</Carte>;
}

import { router } from 'expo-router';
import { CircleCheck } from 'lucide-react-native';
import { View } from 'react-native';
import { listerDecisions } from '../commun/api';
import { Badge, Bouton, Carte, Etat, Page, T, Vide } from '../composants/kit';
import { useDonnees } from '../lib/donnees';
import { fcfa } from '../lib/format';
import { CHEMIN_DECISION } from '../lib/nav';
import { useEspace } from '../lib/session';

const URGENCE = { haute: ['alerte', 'Urgent'], moyenne: ['attente', 'Cette semaine'], faible: ['neutre', 'Quand tu peux'] } as const;
export default function Decider() {
  const { id } = useEspace(); const d = useDonnees(id, 'decisions', listerDecisions);
  return (
    <Page>
      <T s="doux">Ce qui te coûte de l'argent en ce moment, du plus important au moins important.</T>
      <Etat d={d}>{(l) => !l.length ? <Carte><Vide Icone={CircleCheck} titre="Tout va bien">Kombi surveille les retards, les ruptures, les marges et les dépenses.</Vide></Carte> : l.map((x, i) => { const chemin = CHEMIN_DECISION[x.actionCible.page]; return (
        <Carte key={i}>
          <Badge ton={URGENCE[x.urgence][0]}>{URGENCE[x.urgence][1]}</Badge><T s="h2">{x.probleme}</T><T s="doux">{x.cause}</T><T s="fort">{x.actionSuggeree}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><T s="h2" style={{ flex: 1 }}>{x.impactFinancier > 0 ? fcfa(x.impactFinancier) : ''}</T>{chemin && <Bouton petit ton="doux" onClick={() => router.navigate(chemin as '/')}>Ouvrir</Bouton>}</View>
        </Carte>); })}</Etat>
    </Page>
  );
}

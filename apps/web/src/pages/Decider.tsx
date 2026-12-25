import { Link } from 'react-router-dom';
import { ArrowRight, CircleCheck } from 'lucide-react';
import { listerDecisions } from '../lib/api.js';
import { useDonnees } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { fcfa } from '../lib/format.js';
import { CHEMIN_DECISION } from '../nav.js';
import { Badge, Carte, Etat, Page, Vide } from '../components/kit.js';

const URGENCE = { haute: ['alerte', 'Urgent'], moyenne: ['attente', 'Cette semaine'], faible: ['neutre', 'Quand tu peux'] } as const;
export function Decider() {
  const { id } = useEspace();
  const d = useDonnees(id, 'decisions', listerDecisions);
  return (
    <Page titre="À décider" detail="Ce qui te coûte de l'argent en ce moment, du plus important au moins important">
      <Etat d={d}>{(l) => l.length === 0 ? <Carte><Vide Icone={CircleCheck} titre="Tout va bien">Kombi surveille les retards, les ruptures, les marges et les dépenses.</Vide></Carte> : l.map((x, i) => (
        <Carte key={i} titre={x.probleme} action={<Badge ton={URGENCE[x.urgence][0]}>{URGENCE[x.urgence][1]}</Badge>}>
          <div className="k-prose"><p>{x.cause}</p><p><b>{x.actionSuggeree}</b></p></div>
          <div className="k-rang" style={{ justifyContent: 'space-between', marginTop: 14 }}><span className="k-num" style={{ fontSize: 20, fontWeight: 600 }}>{x.impactFinancier > 0 ? fcfa(x.impactFinancier) : ''}</span>
            <Link className="k-bouton doux petit" to={CHEMIN_DECISION[x.actionCible.page] ?? '/'}>Ouvrir<ArrowRight /></Link></div>
        </Carte>
      ))}</Etat>
    </Page>
  );
}

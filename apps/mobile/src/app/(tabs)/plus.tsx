import { router } from 'expo-router';
import { Building2, ChevronRight, Check, CloudOff, ExternalLink, Plus } from 'lucide-react-native';
import { useState, useSyncExternalStore } from 'react';
import { Bouton, Carte, Feuille, Ligne, Lignes, Page, Pastille, Rond } from '../../composants/kit';
import { file } from '../../lib/file';
import { nomRole, pluriel } from '../../lib/format';
import { BASE } from '../../lib/http';
import { MENU, permis } from '../../lib/nav';
import { ouvrir } from '../../lib/partage';
import { useEspace } from '../../lib/session';
import { useC } from '../../lib/theme';

export default function Menu() {
  const { entreprise, entreprises, changer, peut } = useEspace(); const C = useC();
  const [choix, setChoix] = useState(false);
  const saisies = useSyncExternalStore(file.suivre, file.lire, file.lire);
  return (
    <Page>
      <Carte nue><Ligne avant={<Pastille nom={entreprise.raison_sociale || 'K'} />} titre={entreprise.raison_sociale} detail={nomRole[entreprise.role]} droite="Changer" onClick={() => setChoix(true)} /></Carte>
      {saisies.length > 0 && <Carte nue><Ligne avant={<Rond Icone={CloudOff} ton="ambre" />} titre="Saisies en attente" detail={`${pluriel(saisies.length, 'saisie')} sur ce téléphone`} droite={<ChevronRight size={20} color={C.pale} />} onClick={() => router.push('/attente')} /></Carte>}
      {MENU.map((s) => ({ ...s, ecrans: s.ecrans.filter(permis(entreprise)) })).filter((s) => s.ecrans.length).map((s) => (
        <Carte key={s.titre} nue titre={s.titre}>{s.ecrans.map((e) => <Ligne key={e.chemin} avant={<Rond Icone={e.Icone} ton="gris" />} titre={e.nom} droite={<ChevronRight size={20} color={C.pale} />} onClick={() => router.push(e.chemin as '/')} />)}</Carte>
      ))}
      {peut('compta:read') && <Carte nue><Ligne avant={<Rond Icone={ExternalLink} ton="gris" />} titre="Comptabilité complète" detail="Bilan, budgets, exports et réglages de l'entreprise, sur le site Kombi" onClick={() => void ouvrir(BASE)} /></Carte>}
      {choix && <Feuille titre="Mes entreprises" fermer={() => setChoix(false)} pied={<Bouton bloc ton="doux" Icone={Plus} onClick={() => { setChoix(false); router.push('/nouvelle-entreprise'); }}>Nouvelle entreprise</Bouton>}>
        <Lignes>{entreprises.map((e) => <Ligne key={e.id} avant={<Rond Icone={Building2} ton="gris" />} titre={e.raison_sociale} detail={nomRole[e.role]} droite={e.id === entreprise.id && <Check color={C.vert} />} onClick={() => { changer(e.id); setChoix(false); router.navigate('/'); }} />)}</Lignes>
      </Feuille>}
    </Page>
  );
}

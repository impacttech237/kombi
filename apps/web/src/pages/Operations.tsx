import { useNavigate } from 'react-router-dom';
import type { RoleMembre } from '@kombi/shared';
import { useEspace } from '../lib/espace.js';
import { Commandes } from './Commandes.js';

/** Raccorde l'ancien écran Commandes au nouveau cadre, en attendant sa refonte. */
export function Operations() {
  const { entreprise } = useEspace();
  const aller = useNavigate();
  return <div className="k-page large"><Commandes entreprise={entreprise} role={entreprise.role as RoleMembre} onRetour={() => aller('/')} /></div>;
}

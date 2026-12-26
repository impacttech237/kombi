import { useSyncExternalStore } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import { ecrire, lire } from './disque';

/** Mêmes couleurs que le site (apps/web/src/theme.css). */
const clair = {
  fond: '#eef1ec', surface: '#ffffff', doux: '#f5f7f3', creux: '#e8ece5', ligne: '#dfe5dc', ligneDouce: '#ebefe8',
  encre: '#13201a', gris: '#56635b', pale: '#6d7972', foret: '#0f2a1f', vert: '#10955f', action: '#0b7f51', surAction: '#ffffff', voile: '#e2f4ea',
  ok: '#0c7a4d', okDoux: '#e0f3e8', ambre: '#97590a', ambreDoux: '#fdf0d9', rouge: '#c0302f', rougeDoux: '#fdeaea',
  especes: '#0b7f51', orange: '#d9620f', momo: '#a57800', banque: '#2b66b1',
};
const sombre: typeof clair = {
  fond: '#0d1a14', surface: '#14241c', doux: '#1a2d23', creux: '#22382c', ligne: '#274034', ligneDouce: '#1f3429',
  encre: '#ecf4ee', gris: '#aabbb0', pale: '#8fa196', foret: '#0a1510', vert: '#34d399', action: '#34d399', surAction: '#06261a', voile: '#143a2a',
  ok: '#5fe0a5', okDoux: '#153a29', ambre: '#f4bd62', ambreDoux: '#3c2d12', rouge: '#ff9492', rougeDoux: '#42201f',
  especes: '#34d399', orange: '#ff9a55', momo: '#ffd34d', banque: '#82b5f5',
};
export type Couleurs = typeof clair;
export type Teinte = keyof Couleurs;
export const P = { r: 'DMSans_400Regular', m: 'DMSans_500Medium', s: 'DMSans_600SemiBold', b: 'DMSans_700Bold', t: 'SpaceGrotesk_700Bold', n: 'SpaceGrotesk_600SemiBold' };

export type ChoixTheme = 'auto' | 'clair' | 'sombre';
let choix: ChoixTheme = lire<ChoixTheme>('reglages', 'theme') ?? 'auto';
const abonnes = new Set<() => void>();
export function choisirTheme(t: ChoixTheme) {
  choix = t; ecrire('reglages', 'theme', t);
  Appearance.setColorScheme?.(t === 'auto' ? 'unspecified' : t === 'sombre' ? 'dark' : 'light');
  for (const f of abonnes) f();
}
export const useChoixTheme = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => choix, () => choix);
export function useSombre() { const systeme = useColorScheme(); const c = useChoixTheme(); return c === 'auto' ? systeme === 'dark' : c === 'sombre'; }
export const useC = (): Couleurs => (useSombre() ? sombre : clair);

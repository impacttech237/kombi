export type Theme = 'auto' | 'clair' | 'sombre';
export const themeChoisi = () => (localStorage.getItem('kombi.theme') as Theme | null) ?? 'auto';
const systeme = matchMedia('(prefers-color-scheme: dark)');
export function appliquerTheme(t: Theme = themeChoisi()) {
  localStorage.setItem('kombi.theme', t);
  const sombre = t === 'sombre' || (t === 'auto' && systeme.matches);
  document.documentElement.dataset.theme = sombre ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', sombre ? '#0d1a14' : '#eef1ec');
}
systeme.addEventListener('change', () => appliquerTheme());

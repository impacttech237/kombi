import { useEffect, useState, useSyncExternalStore } from 'react';
import { mutationsDe, onFileChange, type Mutation } from './db.js';

const suivreReseau = (cb: () => void) => {
  window.addEventListener('online', cb); window.addEventListener('offline', cb);
  return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); };
};
/** État de connexion réseau (réactif). */
export const useEnLigne = () => useSyncExternalStore(suivreReseau, () => navigator.onLine);

/** Saisies pas encore envoyées, et saisies refusées par le serveur (réactif). */
export function useFile(): { attente: Mutation[]; refusees: Mutation[] } {
  const [f, setF] = useState<{ attente: Mutation[]; refusees: Mutation[] }>({ attente: [], refusees: [] });
  useEffect(() => {
    const maj = () => { void Promise.all([mutationsDe(0), mutationsDe(2)]).then(([attente, refusees]) => setF({ attente, refusees })).catch(() => {}); };
    maj();
    return onFileChange(maj);
  }, []);
  return f;
}

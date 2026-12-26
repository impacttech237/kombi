import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

/** Fiche ou formulaire ouvert, éventuellement demandé par l'adresse (`/factures?id=…`). */
export function useOuvert(nom: string) {
  const p = useLocalSearchParams<Record<string, string>>()[nom];
  const [x, setX] = useState<string | null>(p ?? null);
  useEffect(() => { if (p) setX(p); }, [p]);
  return [x, setX] as const;
}

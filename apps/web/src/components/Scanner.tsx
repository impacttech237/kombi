/** Lecture d'un code-barres avec l'appareil photo (API BarcodeDetector, présente sur Chrome Android). */
import { useEffect, useRef, useState } from 'react';
import { Erreur, Feuille } from './kit.js';

interface Detecteur { detect(s: HTMLVideoElement): Promise<{ rawValue: string }[]> }
type Classe = new (o?: { formats: string[] }) => Detecteur;
const classe = () => (window as unknown as { BarcodeDetector?: Classe }).BarcodeDetector;
export const scannerDisponible = () => !!classe() && !!navigator.mediaDevices?.getUserMedia;

export function Scanner({ lu, fermer }: { lu: (code: string) => void; fermer: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [erreur, setErreur] = useState('');
  const rappel = useRef(lu); rappel.current = lu;
  useEffect(() => {
    let flux: MediaStream | null = null; let vivant = true;
    void (async () => {
      try {
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        const v = video.current;
        if (!vivant || !v) { flux.getTracks().forEach((t) => t.stop()); return; }
        v.srcObject = flux; await v.play();
        const d = new (classe()!)({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'] });
        while (vivant) {
          const [c] = await d.detect(v).catch(() => []);
          if (c && vivant) { navigator.vibrate?.(60); rappel.current(c.rawValue); return; }
          await new Promise((r) => setTimeout(r, 180));
        }
      } catch { if (vivant) setErreur("L'appareil photo n'est pas accessible. Autorise-le dans les réglages du navigateur."); }
    })();
    return () => { vivant = false; flux?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return (
    <Feuille titre="Scanner un code-barres" fermer={fermer}>
      {erreur ? <Erreur>{erreur}</Erreur> : <video ref={video} className="k-video" muted playsInline />}
      <p className="k-doux">Place le code dans l'image, bien éclairé.</p>
    </Feuille>
  );
}

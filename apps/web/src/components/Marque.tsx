/** Le « K » de Kombi (même dessin que l'icône de l'application). */
export const Marque = ({ taille = 36 }: { taille?: number }) => (
  <img src="/icon-192.png" width={taille} height={taille} alt="Kombi" style={{ borderRadius: taille * 0.26, display: 'block' }} />
);

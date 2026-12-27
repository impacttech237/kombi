/** Page d'accueil publique : ce que voit une personne qui n'est pas connectée. */
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, Bot, FileText, HardDriveDownload, Plus, UsersRound } from 'lucide-react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Duo } from '../components/Duo.js';
import { Mot } from '../components/Marque.js';
import { Essai } from './Essai.js';
import './vitrine.css';

gsap.registerPlugin(ScrollTrigger);

/** La journée : l'heure, le ciel, ce qui se passe, et l'écran réel de Kombi à ce moment-là. */
const JOUR = [
  { h: 6 * 60 + 45, ciel: '#ffd79a', titre: "Tu bois ton café. Il a déjà fait le point.", texte: "Qui te doit de l'argent, ce qui va manquer, ce qu'il faut payer : tu sais par quoi commencer.", image: 'matin' },
  { h: 8 * 60 + 30, ciel: '#c9ecff', titre: 'Premier client. Trois touches.', texte: "L'article, le moyen de paiement, encaisser. Le reçu part sur WhatsApp si le client le veut.", image: 'caisse' },
  { h: 12 * 60 + 10, ciel: '#eef1ec', titre: 'Internet coupe. Toi, non.', texte: "Tu continues à vendre. Tout est gardé sur ton appareil et part au retour du réseau, sans doublon.", image: 'coupure' },
  { h: 15 * 60, ciel: '#ffe9a8', titre: 'La marchandise arrive.', texte: "Tu notes la quantité et le prix payé. Kombi recalcule ton coût d'achat et ta marge.", image: 'stock' },
  { h: 17 * 60 + 40, ciel: '#ff9f6e', titre: 'Quelqu’un te doit ? Relance polie.', texte: 'Un message WhatsApp prêt à partir, avec le bon montant. Tu relis, tu envoies.', image: 'credits' },
  { h: 20 * 60 + 15, ciel: '#0f2a1f', titre: 'Tu fermes. Ta caisse est juste.', texte: "Tu comptes, Kombi compare. S'il manque quelque chose, tu le sais ce soir, pas à la fin du mois.", image: 'journee' },
];
const QUESTIONS: [string, string][] = [
  ['Est-ce que ça marche vraiment sans internet ?', "Oui. Il faut internet pour créer ton compte et te connecter la première fois. Ensuite tu peux vendre, noter une dépense ou retrouver un article sans réseau. Tout part quand il revient."],
  ['Je ne connais rien à la comptabilité.', "C'est prévu. Tu notes tes ventes et tes dépenses avec des mots normaux, et Kombi écrit les comptes selon le plan SYSCOHADA. Ton comptable récupère tout en un fichier."],
  ['Mes employés vont-ils voir ce que je gagne ?', "Non, si tu ne le veux pas. Tu donnes un rôle à chacun. Un caissier vend et compte sa caisse : il ne voit ni les marges ni les soldes."],
  ['Il faut payer pour commencer ?', "Non. Tu crées ton compte sans payer et sans carte bancaire."],
  ['Ça marche dans quels pays ?', "La gestion fonctionne partout où l'on compte en francs CFA. L'estimation d'impôt, elle, suit les règles du Cameroun."],
  ['Et si je veux partir ?', "Tes données t'appartiennent. Tu télécharges tes ventes, dépenses, articles et écritures quand tu veux, dans des fichiers qui s'ouvrent dans Excel."],
];
const heure = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
const Tel = ({ image, alt }: { image: string; alt: string }) => <div className="v-tel"><img src={`/vitrine/${image}.webp`} alt={alt} width={390} height={800} loading="lazy" decoding="async" /></div>;

export function Vitrine() {
  const page = useRef<HTMLDivElement>(null);
  const saute = () => gsap.fromTo('.v-essai-duo [data-pote]', { y: 0 }, { y: -70, duration: 0.28, ease: 'power2.out', yoyo: true, repeat: 1, stagger: 0.09, overwrite: true });

  useEffect(() => {
    document.title = 'Kombi : caisse, stock, factures et comptes de ta boutique';
    const racine = document.documentElement; racine.classList.add('v-html');
    const mm = gsap.matchMedia(page);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // Arrivée : les mots montent, les deux potes sautent en place.
      gsap.from('.v-hero h1 span > span', { yPercent: 112, duration: 0.9, ease: 'power4.out', stagger: 0.09 });
      gsap.from('.v-hero .duo [data-pote]', { y: 620, duration: 1.1, ease: 'back.out(1.25)', stagger: 0.14, delay: 0.15 });
      gsap.to('.v-hero .duo', { yPercent: 16, ease: 'none', scrollTrigger: { trigger: '.v-hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.from('.v-ordi', { rotateX: 24, y: 90, transformOrigin: '50% 100%', ease: 'none', scrollTrigger: { trigger: '.v-ordi', start: 'top 95%', end: 'top 35%', scrub: true } });
      gsap.from('.v-fin .duo [data-pote]', { y: 520, ease: 'back.out(1.4)', duration: 0.9, stagger: 0.12, scrollTrigger: { trigger: '.v-fin', start: 'top 55%' } });
    });
    // La journée : une seule scène fixe, le défilement fait avancer l'horloge.
    mm.add('(min-width: 860px) and (prefers-reduced-motion: no-preference)', () => {
      const scene = page.current!.querySelector<HTMLElement>('.v-scene')!, horloge = scene.querySelector('time')!;
      const pas = [...scene.querySelectorAll<HTMLElement>('.v-pas')], ecrans = [...scene.querySelectorAll<HTMLElement>('.v-pile img')];
      const n = JOUR.length; let ici = -1;
      const montre = (i: number) => {
        if (i === ici) return; ici = i;
        pas.forEach((p, k) => p.toggleAttribute('data-ici', k === i)); ecrans.forEach((e, k) => e.toggleAttribute('data-ici', k <= i));
        scene.toggleAttribute('data-nuit', i === n - 1);
      };
      montre(0);
      const ciel = gsap.timeline({ paused: true });
      JOUR.slice(1).forEach((j) => ciel.to(scene, { backgroundColor: j.ciel, duration: 1, ease: 'none' }));
      const st = ScrollTrigger.create({
        trigger: '.v-jour', start: 'top top', end: 'bottom bottom', scrub: true,
        onUpdate: ({ progress }) => {
          const x = progress * (n - 1), i = Math.min(n - 2, Math.floor(x)), f = x - i;
          montre(Math.round(x)); ciel.progress(progress);
          horloge.textContent = heure(JOUR[i]!.h + (JOUR[i + 1]!.h - JOUR[i]!.h) * f);
          scene.style.setProperty('--p', String(progress));
        },
      });
      page.current!.setAttribute('data-fixe', '');
      ScrollTrigger.refresh();
      return () => { st.kill(); page.current?.removeAttribute('data-fixe'); scene.style.backgroundColor = ''; };
    });
    const recale = () => ScrollTrigger.refresh();
    void document.fonts?.ready.then(recale);
    return () => { mm.revert(); racine.classList.remove('v-html'); };
  }, []);

  return (
    <div className="v" ref={page}>
      <header className="v-nav">
        <a href="#haut" aria-label="Kombi, haut de page"><Duo className="v-nav-duo" /><Mot className="v-mot" /></a>
        <nav aria-label="Dans la page"><a href="#essai">Essayer</a><a href="#journee">Une journée</a><a href="#questions">Questions</a></nav>
        <Link to="/connexion">Se connecter</Link>
        <Link to="/inscription" className="v-b mangue petit">Créer mon compte</Link>
      </header>

      <main>
        <section className="v-hero" id="haut">
          <div className="v-hero-t">
            <h1><span><span>Tu vends.</span></span> <span><span>Ton kombi</span></span> <span><span>compte.</span></span></h1>
            <p>Au quartier, un kombi, c'est un pote. Le tien tient ta caisse, ton stock, tes factures et ta comptabilité pendant que tu t'occupes de tes clients.</p>
            <div className="v-actions">
              <Link to="/inscription" className="v-b mangue">Créer mon compte<ArrowRight /></Link>
              <a href="#essai" className="v-b contour">Essayer la caisse<ArrowDown /></a>
            </div>
          </div>
          <Duo titre="Les deux personnages du logo Kombi, qui se regardent" />
        </section>

        <section className="v-bloc" id="essai">
          <div className="v-tete">
            <h2>Vas-y, vends quelque chose.</h2>
            <p>Une vente, et l'argent, le stock et les comptes bougent ensemble. Coupe même internet pour voir.</p>
            <Duo className="v-essai-duo" />
          </div>
          <Essai content={saute} />
          <p className="v-note">Démonstration dans ton navigateur, avec des articles inventés. Rien n'est enregistré.</p>
        </section>

        <section className="v-jour" id="journee" aria-label="Une journée avec Kombi">
          <div className="v-scene">
            <div className="v-astre" aria-hidden="true"><i /></div>
            <div className="v-scene-g">
              <h2>Une journée avec ton kombi</h2>
              <time aria-hidden="true">{heure(JOUR[0]!.h)}</time>
              <ol>
                {JOUR.map((j) => (
                  <li key={j.h} className="v-pas" style={{ '--ciel': j.ciel } as React.CSSProperties} data-nuit={j.image === 'journee' || undefined}>
                    <span>{heure(j.h)}</span><h3>{j.titre}</h3><p>{j.texte}</p>
                    <Tel image={j.image} alt="" />
                  </li>
                ))}
              </ol>
            </div>
            <div className="v-tel v-pile" aria-hidden="true">{JOUR.map((j) => <img key={j.image} src={`/vitrine/${j.image}.webp`} alt="" width={390} height={800} decoding="async" />)}</div>
          </div>
        </section>

        <section className="v-bloc v-compta">
          <div className="v-tete">
            <h2>Et la comptabilité ? Elle s'est faite toute seule.</h2>
            <p>Chaque vente, achat et dépense écrit sa ligne au bon endroit du plan SYSCOHADA. Résultat, bilan, journal : tu les ouvres, ils sont prêts à montrer à ton comptable.</p>
          </div>
          <div className="v-ordi"><img src="/vitrine/compta.webp" alt="Écran Comptabilité de Kombi : ce qui a été gagné et dépensé, le compte de résultat et le bilan" width={1360} height={850} loading="lazy" decoding="async" /></div>
        </section>

        <section className="v-bloc v-atouts" aria-label="Ce que Kombi sait encore faire">
          <article className="a1"><Bot /><h3>Dis-le, il prépare. Toi, tu valides.</h3><p>« Vends 2 savons en espèces. » L'assistant remplit la fiche avec tes articles et tes prix. Rien n'est enregistré sans ton accord.</p>
            <div className="v-bulles" aria-hidden="true"><q>Vends 2 savons en espèces</q><q>Voilà ce que je propose. Vérifie et valide.</q></div></article>
          <article className="a2"><UsersRound /><h3>Chacun sa place</h3><p>Gérant, caissier, magasinier, comptable : chaque personne voit ce qu'il lui faut, et rien d'autre.</p></article>
          <article className="a3"><FileText /><h3>Des factures qui font sérieux</h3><p>Numérotées, à tes couleurs, en PDF, envoyées sur WhatsApp. Avec devis, avances et paiements en plusieurs fois.</p></article>
          <article className="a4"><HardDriveDownload /><h3>Tes données restent à toi</h3><p>Sauvegardées chaque nuit. À télécharger quand tu veux, dans des fichiers qui s'ouvrent dans Excel.</p></article>
        </section>

        <section className="v-bloc v-questions" id="questions">
          <h2>Tu te demandes sûrement</h2>
          <div>{QUESTIONS.map(([q, r]) => <details key={q} name="v-q"><summary>{q}<Plus /></summary><p>{r}</p></details>)}</div>
        </section>

        <section className="v-fin">
          <div><h2>On commence ?</h2><p>Ton nom, ton email, le nom de ta boutique. Ensuite, tu vends.</p><Link to="/inscription" className="v-b foret">Créer mon compte<ArrowRight /></Link></div>
          <Duo />
        </section>
      </main>
      <footer className="v-pied">
        <Mot className="v-mot" />
        <p>Un produit <a href="https://impacttech237.com" rel="noopener">Impact Tech</a>, fait au Cameroun.</p>
        <Link to="/connexion">Se connecter</Link>
      </footer>
    </div>
  );
}

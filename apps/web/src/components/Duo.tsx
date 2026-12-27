/** Les deux potes du logo, vivants : ils suivent le pointeur, clignent, et se regardent quand rien ne bouge. */
import { useEffect, useRef } from 'react';

const YEUX = [{ x: 128, y: 130, repos: [16, 3] }, { x: 382, y: 124, repos: [-16, 5] }] as const;
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Duo({ className, titre }: { className?: string; titre?: string }) {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = svg.current;
    if (!el || calme()) return;
    const pupilles = [...el.querySelectorAll<SVGCircleElement>('[data-p]')];
    let souris: { x: number; y: number; t: number } | null = null;
    let image = 0, visible = true;
    const pos = YEUX.map((o) => [...o.repos] as [number, number]);
    const suit = (e: PointerEvent) => { souris = { x: e.clientX, y: e.clientY, t: performance.now() }; };
    const boucle = (t: number) => {
      const r = el.getBoundingClientRect(), k = 512 / (r.width || 1);
      YEUX.forEach((o, i) => {
        let [bx, by] = o.repos as readonly number[];
        if (souris && t - souris.t < 3500) {
          const dx = (souris.x - r.left) * k - o.x, dy = (souris.y - r.top) * k - o.y, d = Math.hypot(dx, dy) || 1;
          const m = Math.min(21, d / 6); bx = (dx / d) * m; by = (dy / d) * m;
        }
        pos[i]![0] += (bx! - pos[i]![0]) * 0.14; pos[i]![1] += (by! - pos[i]![1]) * 0.14;
        pupilles[i]?.setAttribute('transform', `translate(${pos[i]![0].toFixed(2)} ${pos[i]![1].toFixed(2)})`);
      });
      image = visible ? requestAnimationFrame(boucle) : 0;
    };
    const vue = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; if (visible && !image) image = requestAnimationFrame(boucle); });
    vue.observe(el);
    window.addEventListener('pointermove', suit, { passive: true });
    window.addEventListener('pointerdown', suit, { passive: true });
    return () => { cancelAnimationFrame(image); visible = false; vue.disconnect(); window.removeEventListener('pointermove', suit); window.removeEventListener('pointerdown', suit); };
  }, []);
  return (
    <svg ref={svg} viewBox="0 0 512 512" className={`duo ${className ?? ''}`} role={titre ? 'img' : undefined} aria-label={titre} aria-hidden={titre ? undefined : true}>
      {[<rect key="c" x="56" y="50" width="144" height="412" rx="72" fill="#10b981" />,
        <path key="c" d="M384 122 292 256l92 134" fill="none" stroke="#ffc53d" strokeWidth="144" strokeLinecap="round" strokeLinejoin="round" />].map((c, i) => (
        <g key={i} data-pote={i}>
          {c}
          <g className="duo-oeil" style={{ transformOrigin: `${YEUX[i]!.x}px ${YEUX[i]!.y}px`, animationDelay: `${i * 1.7}s` }}>
            <circle cx={YEUX[i]!.x} cy={YEUX[i]!.y} r="45" fill="#fff" />
            <circle data-p cx={YEUX[i]!.x} cy={YEUX[i]!.y} r="24" fill="#0f2a1f" transform={`translate(${YEUX[i]!.repos.join(' ')})`} />
          </g>
        </g>
      ))}
    </svg>
  );
}

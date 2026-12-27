/** Toutes les déclinaisons du logo, depuis un seul dessin.  node scripts/logo.mjs  (le mot vient de scripts/logo.py) */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('..', import.meta.url));
const pnpm = `${R}node_modules/.pnpm/`;
const sharp = createRequire(import.meta.url)(`${pnpm}${readdirSync(pnpm).filter((d) => d.startsWith('sharp@')).sort().at(-1)}/node_modules/sharp`);
export const COUL = { foret: '#0f2a1f', vert: '#10b981', mangue: '#ffc53d', blanc: '#ffffff', encre: '#13201a' };

/** Le vert, droit, et son pote qui se penche : ensemble ils font un K, et ils se regardent. Repère 512 × 512. */
const corps = (vert, mangue) => `<rect x="56" y="50" width="144" height="412" rx="72" fill="${vert}"/><path d="M384 122 292 256l92 134" fill="none" stroke="${mangue}" stroke-width="144" stroke-linecap="round" stroke-linejoin="round"/>`;
const yeux = (blanc, pupille) => `<g fill="${blanc}"><circle cx="128" cy="130" r="45"/><circle cx="382" cy="124" r="45"/></g><g fill="${pupille}"><circle cx="144" cy="133" r="24"/><circle cx="366" cy="129" r="24"/></g>`;
const duo = corps(COUL.vert, COUL.mangue) + yeux(COUL.blanc, COUL.foret);
/** Une couleur : les yeux sont des trous, les pupilles restent pleines. */
const mono = (c, id = 'm') => `<mask id="${id}"><rect width="512" height="512" fill="#000"/>${corps('#fff', '#fff')}<g fill="#000"><circle cx="128" cy="130" r="45"/><circle cx="382" cy="124" r="45"/></g><g fill="#fff"><circle cx="144" cy="133" r="24"/><circle cx="366" cy="129" r="24"/></g></mask><rect width="512" height="512" fill="${c}" mask="url(#${id})"/>`;
const svg = (dedans, l = 512, h = 512) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${l} ${h}">${dedans}</svg>\n`;
const place = (dedans, e) => `<g transform="translate(${256 - 256 * e} ${256 - 256 * e}) scale(${e})">${dedans}</g>`;
const tuile = (rayon, e = 0.7) => svg(`<rect width="512" height="512" rx="${rayon}" fill="${COUL.foret}"/>${place(duo, e)}`);

const m = JSON.parse(readFileSync(`${R}scripts/logo-mot.json`, 'utf8'));
const e = 0.4; // hauteur du mot par rapport au symbole
const complet = (encre) => svg(`${duo}<g transform="translate(556 ${256 + (m.haut * e * 1.02) / 2}) scale(${e * 1.02})"><path d="${m.trace}" fill="${encre}"/>${m.point.sans_point ? `<circle cx="${m.point.x}" cy="${-m.haut + 78}" r="82" fill="${COUL.mangue}"/>` : ''}</g>`, Math.ceil(556 + m.largeur * e * 1.02 + 20));

const pub = `${R}apps/web/public/`, mob = `${R}apps/mobile/assets/images/`, doc = `${R}docs/logo/`;
mkdirSync(doc, { recursive: true });
const png = (s, t, f) => sharp(Buffer.from(s), { density: 288 }).resize(t, t).png({ compressionLevel: 9 }).toFile(f);
writeFileSync(`${doc}kombi-symbole.svg`, svg(duo)); writeFileSync(`${doc}kombi-logo.svg`, complet(COUL.encre)); writeFileSync(`${doc}kombi-logo-fond-sombre.svg`, complet('#ffffff'));
writeFileSync(`${doc}kombi-une-couleur-noir.svg`, svg(mono('#000'))); writeFileSync(`${doc}kombi-une-couleur-blanc.svg`, svg(mono('#fff'))); writeFileSync(`${doc}kombi-icone.svg`, tuile(116));
writeFileSync(`${pub}favicon.svg`, svg(duo));
await Promise.all([
  png(tuile(116), 192, `${pub}icon-192.png`), png(tuile(116), 512, `${pub}icon-512.png`),
  png(tuile(0, 0.58), 512, `${pub}icon-pleine-512.png`), png(tuile(0, 0.66), 180, `${pub}apple-touch-icon.png`),
  png(tuile(0, 0.66), 1024, `${mob}icon.png`), png(svg(place(duo, 0.5)), 1024, `${mob}icon-avant.png`),
  png(svg(place(mono('#fff'), 0.5)), 1024, `${mob}icon-mono.png`), png(svg(place(duo, 0.86)), 512, `${mob}logo.png`),
  png(tuile(116), 1024, `${doc}kombi-icone-1024.png`),
]);
console.log('logo : ok');

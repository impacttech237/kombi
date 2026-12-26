import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

export interface LigneDocument { designation: string; quantite: number; prix_unitaire: number; taux_tva: number; montant_ht: number }
export interface DonneesFacture {
  numero: string | null;
  type: string;
  statut?: string;
  date_emission: string | null;
  date_echeance: string | null;
  total_ht: number; total_tva: number; total_ttc: number;
  tiers_nom?: string; tiers_niu?: string; tiers_adresse?: string;
  /** Renseigné sur un avoir : la facture qu'il annule. */
  avoir_de_id?: string | null; avoir_de_numero?: string | null;
  regle?: number;
  lignes: LigneDocument[];
}
export interface DonneesRecu {
  id: string; date: string; created_at?: string; statut: string; mode_paiement: string | null;
  total_ht: number; total_tva: number; total_ttc: number; regle: number; date_echeance?: string | null;
  tiers_nom?: string | null; lignes: LigneDocument[];
}
export interface Emetteur {
  raisonSociale: string; niu?: string | null; noteFacture?: string | null;
  enTeteFacture?: string | null; couleurFacture?: string | null;
}

const nombre = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const fmt = (n: number) => `${nombre(n)} FCFA`;
const dateFr = (d?: string | null) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '-');
function couleurPdf(hex?: string | null) {
  const valide = /^#[0-9a-f]{6}$/i.test(hex ?? '') ? hex! : '#10784F';
  return rgb(parseInt(valide.slice(1, 3), 16) / 255, parseInt(valide.slice(3, 5), 16) / 255, parseInt(valide.slice(5, 7), 16) / 255);
}

/** Caractères hors Latin-1 que la police standard (WinAnsi) sait quand même dessiner. */
const WINANSI = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');

/**
 * pdf-lib plante (throw) sur tout caractère hors du jeu WinAnsi de la police Helvetica standard
 * (emoji, script non-latin) — un utilisateur peut saisir n'importe quoi dans une désignation ou
 * un nom de client. On dégrade proprement (remplace par « ? ») plutôt que de faire échouer toute
 * la génération du PDF.
 */
function safe(s: string | undefined | null): string {
  if (!s) return '';
  return Array.from(s.replace(/[\u202f\u2009]/g, ' ').replace(/[\x00-\x1f\x7f-\x9f]/g, ' '))
    .map((ch) => (ch.codePointAt(0)! > 255 && !WINANSI.has(ch) ? '?' : ch)).join('');
}

/** Découpe un texte en lignes qui tiennent dans `largeur`. */
function replier(texte: string, police: PDFFont, taille: number, largeur: number): string[] {
  const lignes: string[] = [];
  let courante = '';
  for (let mot of safe(texte).split(/\s+/).filter(Boolean)) {
    while (police.widthOfTextAtSize(mot, taille) > largeur) { // mot plus long que la colonne
      let n = mot.length - 1;
      while (n > 1 && police.widthOfTextAtSize(mot.slice(0, n), taille) > largeur) n--;
      if (courante) { lignes.push(courante); courante = ''; }
      lignes.push(mot.slice(0, n)); mot = mot.slice(n);
    }
    const essai = courante ? `${courante} ${mot}` : mot;
    if (police.widthOfTextAtSize(essai, taille) > largeur) { lignes.push(courante); courante = mot; } else courante = essai;
  }
  if (courante) lignes.push(courante);
  return lignes.length ? lignes : [''];
}

/** Génère le PDF d'une facture, d'un devis ou d'un avoir (mentions CGI Art. 150), sur autant de pages qu'il faut. */
export async function genererFacturePDF(f: DonneesFacture, e: Emetteur): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const L = 595, H = 842, M = 48, BAS = 96;
  const accent = couleurPdf(e.couleurFacture);
  const encre = rgb(0, 0.14, 0.01), gris = rgb(0.45, 0.5, 0.47);
  const titre = f.avoir_de_id ? 'AVOIR' : f.type === 'devis' ? 'DEVIS' : 'FACTURE';
  const COL = { qte: 362, pu: 452, total: L - M - 8 };
  let page!: PDFPage;
  let y = 0;

  const txt = (s: string, x: number, yy: number, size = 10, b = false, color = encre) =>
    page.drawText(safe(s), { x, y: yy, size, font: b ? bold : font, color });
  const droite = (s: string, x: number, yy: number, size = 10, b = false, color = encre) =>
    txt(s, x - (b ? bold : font).widthOfTextAtSize(safe(s), size), yy, size, b, color);
  const enTeteTableau = () => {
    page.drawRectangle({ x: M, y: y - 7, width: L - 2 * M, height: 22, color: rgb(0.94, 0.965, 0.95) });
    txt('Désignation', M + 8, y, 9, true);
    droite('Qté', COL.qte, y, 9, true);
    droite('P.U. HT', COL.pu, y, 9, true);
    droite('Montant HT', COL.total, y, 9, true);
    y -= 26;
  };
  const nouvellePage = () => { page = doc.addPage([L, H]); y = 790; };

  nouvellePage();
  const nom = replier(e.raisonSociale, bold, 18, 300).slice(0, 2);
  nom.forEach((l, i) => txt(l, M, y - i * 20, 18, true, accent));
  let g = y - (nom.length - 1) * 20 - 17;
  if (e.enTeteFacture) for (const l of replier(e.enTeteFacture, font, 8.5, 300).slice(0, 3)) { txt(l, M, g, 8.5, false, gris); g -= 12; }
  if (e.niu) { txt(`NIU : ${e.niu}`, M, g, 9); g -= 13; }
  droite(titre, L - M, y, 20, true, accent);
  droite(f.numero ?? '(brouillon)', L - M, y - 20, 11, true);
  if (f.avoir_de_numero) droite(`Annule la facture ${f.avoir_de_numero}`, L - M, y - 35, 9, false, gris);
  y = Math.min(g, y - 48) - 18;

  const hautBloc = y;
  txt(`Date : ${dateFr(f.date_emission)}`, M, y, 9.5);
  if (f.date_echeance) txt(`${f.type === 'devis' ? 'Valable jusqu’au' : 'À payer avant le'} ${dateFr(f.date_echeance)}`, M, y - 14, 9.5);
  let d = hautBloc;
  txt('CLIENT', 340, d, 8.5, true, accent); d -= 14;
  for (const l of replier(f.tiers_nom ?? '-', bold, 10.5, L - M - 340).slice(0, 2)) { txt(l, 340, d, 10.5, true); d -= 13; }
  if (f.tiers_niu) { txt(`NIU : ${f.tiers_niu}`, 340, d, 9); d -= 12; }
  if (f.tiers_adresse) for (const l of replier(f.tiers_adresse, font, 9, L - M - 340).slice(0, 3)) { txt(l, 340, d, 9); d -= 12; }
  y = Math.min(d, hautBloc - 28) - 20;

  enTeteTableau();
  for (const l of f.lignes) {
    const des = replier(l.designation, font, 9.5, 260);
    if (y - des.length * 12 < BAS) { nouvellePage(); enTeteTableau(); }
    droite(nombre(l.quantite), COL.qte, y, 9.5);
    droite(nombre(l.prix_unitaire), COL.pu, y, 9.5);
    droite(nombre(l.montant_ht), COL.total, y, 9.5);
    des.forEach((s, i) => txt(s, M + 8, y - i * 12, 9.5));
    y -= des.length * 12 + 6;
  }

  if (y < BAS + 90) nouvellePage();
  y -= 6;
  page.drawLine({ start: { x: 330, y: y + 8 }, end: { x: L - M, y: y + 8 }, thickness: 0.6, color: rgb(0.8, 0.85, 0.82) });
  const total = (lib: string, v: number, gros = false) => {
    y -= gros ? 20 : 15;
    txt(lib, 340, y, gros ? 12 : 10, gros, gros ? accent : encre);
    droite(fmt(v), COL.total, y, gros ? 12 : 10, gros, gros ? accent : encre);
  };
  if (f.total_tva > 0) { total('Total HT', f.total_ht); total('TVA (19,25 %)', f.total_tva); }
  total(f.total_tva > 0 ? 'Total TTC' : 'Total', f.total_ttc, true);
  if (f.type === 'facture' && !f.avoir_de_id && f.numero && (f.regle ?? 0) > 0) {
    y -= 4;
    total('Déjà réglé', f.regle!);
    if (f.total_ttc > f.regle!) total('Reste à payer', f.total_ttc - f.regle!, true);
  }

  // Pied répété sur chaque page : note de l'entreprise, puis numérotation.
  const pages = doc.getPages();
  const note = e.noteFacture ? replier(e.noteFacture, font, 8, L - 2 * M).slice(0, 3) : [];
  pages.forEach((p, i) => {
    page = p;
    note.forEach((l, k) => txt(l, M, 52 + (note.length - 1 - k) * 11, 8, false, gris));
    txt(f.type === 'devis' ? 'Document établi avec Kombi.' : 'Correction éventuelle par avoir. Document établi avec Kombi.', M, 34, 7.5, false, gris);
    if (pages.length > 1) droite(`${i + 1} / ${pages.length}`, L - M, 34, 7.5, false, gris);
  });
  return doc.save();
}

const MODES: Record<string, string> = {
  especes: 'Espèces', mtn_momo: 'MTN MoMo', orange_money: 'Orange Money', virement: 'Virement', cheque: 'Chèque', autre: 'Autre',
};

/** Reçu de caisse au format ticket 80 mm — hauteur ajustée au contenu. */
export async function genererRecuPDF(v: DonneesRecu, e: Emetteur): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const L = 227, M = 14, utile = L - 2 * M;
  const accent = couleurPdf(e.couleurFacture);
  const encre = rgb(0.05, 0.1, 0.07), gris = rgb(0.45, 0.5, 0.47);

  // On prépare toutes les lignes d'abord : leur nombre donne la hauteur du ticket.
  type L_ = { g?: string; d?: string; c?: string; t: number; b?: boolean; coul?: ReturnType<typeof rgb>; trait?: boolean };
  const l: L_[] = [];
  for (const s of replier(e.raisonSociale, bold, 13, utile)) l.push({ c: s, t: 13, b: true, coul: accent });
  if (e.enTeteFacture) for (const s of replier(e.enTeteFacture, font, 7.5, utile)) l.push({ c: s, t: 7.5, coul: gris });
  if (e.niu) l.push({ c: `NIU : ${e.niu}`, t: 7.5, coul: gris });
  l.push({ t: 4, trait: true });
  l.push({ g: `Reçu ${v.id.slice(0, 8).toUpperCase()}`, d: dateFr(v.date), t: 8 });
  if (v.tiers_nom) for (const s of replier(`Client : ${v.tiers_nom}`, font, 8, utile)) l.push({ g: s, t: 8 });
  if (v.statut === 'annulee') l.push({ c: 'VENTE ANNULÉE', t: 11, b: true, coul: rgb(0.75, 0.15, 0.12) });
  l.push({ t: 4, trait: true });
  for (const x of v.lignes) {
    for (const s of replier(x.designation, bold, 8.5, utile)) l.push({ g: s, t: 8.5, b: true });
    l.push({ g: `${nombre(x.quantite)} x ${nombre(x.prix_unitaire)}`, d: nombre(x.montant_ht), t: 8.5 });
  }
  l.push({ t: 4, trait: true });
  if (v.total_tva > 0) { l.push({ g: 'Total HT', d: fmt(v.total_ht), t: 8.5 }); l.push({ g: 'TVA (19,25 %)', d: fmt(v.total_tva), t: 8.5 }); }
  l.push({ g: 'TOTAL', d: fmt(v.total_ttc), t: 12, b: true });
  if (v.mode_paiement) l.push({ g: 'Payé en', d: MODES[v.mode_paiement] ?? v.mode_paiement, t: 8.5 });
  else {
    l.push({ g: 'Déjà réglé', d: fmt(v.regle), t: 8.5 });
    l.push({ g: 'Reste à payer', d: fmt(Math.max(0, v.total_ttc - v.regle)), t: 9.5, b: true });
    if (v.date_echeance) l.push({ g: 'Avant le', d: dateFr(v.date_echeance), t: 8.5 });
  }
  l.push({ t: 4, trait: true });
  for (const s of replier(e.noteFacture || 'Merci de votre confiance.', font, 7.5, utile)) l.push({ c: s, t: 7.5, coul: gris });

  const pas = (x: L_) => (x.trait ? 12 : x.t * 1.45);
  const H = l.reduce((t, x) => t + pas(x), 0) + 36;
  const page = doc.addPage([L, H]);
  let y = H - 24;
  for (const x of l) {
    const p = x.b ? bold : font;
    const w = (s: string) => p.widthOfTextAtSize(safe(s), x.t);
    if (x.trait) page.drawLine({ start: { x: M, y: y + 3 }, end: { x: L - M, y: y + 3 }, thickness: 0.5, color: rgb(0.8, 0.84, 0.82), dashArray: [2, 2] });
    const ecrire = (s: string, px: number) => page.drawText(safe(s), { x: px, y, size: x.t, font: p, color: x.coul ?? encre });
    if (x.c) ecrire(x.c, (L - w(x.c)) / 2);
    if (x.g) ecrire(x.g, M);
    if (x.d) ecrire(x.d, L - M - w(x.d));
    y -= pas(x);
  }
  return doc.save();
}

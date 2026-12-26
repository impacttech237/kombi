/** CSV lisible par Excel en français : BOM UTF-8, séparateur « ; », fin de ligne CRLF. */
export function csv(lignes: Record<string, unknown>[], colonnes?: string[]): string {
  const cols = colonnes ?? Object.keys(lignes[0] ?? {});
  const champ = (v: unknown) => {
    if (typeof v === 'number') return String(v);
    let s = String(v ?? '');
    // Un libellé commençant par = + - @ serait exécuté comme une formule à l'ouverture dans Excel.
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + [cols.map(champ), ...lignes.map((l) => cols.map((k) => champ(l[k])))].map((l) => l.join(';')).join('\r\n') + '\r\n';
}

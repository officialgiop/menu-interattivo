const DARK = '#17110b';
const LIGHT = '#ffffff';

/** Luminanza relativa (WCAG) di un colore #rgb o #rrggbb; null se non valido. */
function luminance(hex: string): number | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1];
  const [r, g, b] = [0, 2, 4].map(i => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Colore del testo leggibile su uno sfondo pieno del colore dato: scuro o bianco, chi contrasta di più. */
export function readableTextOn(background: string): string {
  const l = luminance(background);
  if (l === null) return DARK;
  const dark = luminance(DARK)!;
  const onDark = (l + 0.05) / (dark + 0.05);
  const onLight = 1.05 / (l + 0.05);
  return onLight > onDark ? LIGHT : DARK;
}

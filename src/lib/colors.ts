/**
 * One colour per graduate. The first six were checked pairwise for normal, protan, deutan and tritan vision
 * (they mix light and dark on purpose), so always use `inkOn` for text on top of them.
 */
export const GROUP_COLORS = [
  '#e0801c', // laranja
  '#2975d9', // azul
  '#1f6b2e', // verde
  '#f2dc6b', // amarelo
  '#fd97d2', // rosa
  '#5a1a94', // roxo
  // reservas
  '#7fd6cf', // turquesa
  '#8a5a3c', // marrom
  '#c8322b', // vermelho
  '#9aa0a6', // cinza
];

export function nextGroupColor(used: string[]): string {
  const free = GROUP_COLORS.find((c) => !used.includes(c));
  return free ?? GROUP_COLORS[used.length % GROUP_COLORS.length];
}

export const NEUTRAL_SEAT = '#EFE9E1';

/** Dark or white text, whichever reads better on a #rrggbb background. */
export function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.22 ? '#ffffff' : '#2a2520';
}

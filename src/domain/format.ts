import type { Dish } from './types';

export function formatPrice(n: number): string {
  const cents = Math.round(n * 100);
  const text = cents % 100 === 0
    ? String(cents / 100)
    : (cents / 100).toFixed(2).replace('.', ',');
  return `${text} €`;
}

/** Prezzo mostrato per un piatto; per i vini: calice, altrimenti bottiglia. */
export function dishPrice(d: Dish): number | null {
  if (d.wine) return d.wine.glassPrice ?? d.wine.bottlePrice;
  return d.price;
}

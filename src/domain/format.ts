import type { Dish } from './types';

/** "17", "17,50": solo la cifra. Il menu del cliente mostra i prezzi così, in oro e senza il simbolo. */
export function formatAmount(n: number): string {
  const cents = Math.round(n * 100);
  return cents % 100 === 0
    ? String(cents / 100)
    : (cents / 100).toFixed(2).replace('.', ',');
}

/** "17 €": per il pannello del ristoratore e per le frasi. */
export function formatPrice(n: number): string {
  return `${formatAmount(n)} €`;
}

/** Etichetta predefinita dei piatti spinti dal ristoratore. */
export const DEFAULT_PUSHED_LABEL = 'Consigliato dallo chef';

/** Prezzo mostrato per un piatto; per i vini: calice, altrimenti bottiglia. */
export function dishPrice(d: Dish): number | null {
  if (d.wine) return d.wine.glassPrice ?? d.wine.bottlePrice;
  return d.price;
}

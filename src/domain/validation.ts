import type { Dish } from './types';

/** Accetta virgola o punto; restituisce null per testo, vuoto o negativi. */
export function parsePrice(input: string): number | null {
  const s = input.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function validateDish(d: Dish): string[] {
  const errors: string[] = [];
  if (d.name.trim() === '') errors.push('Inserisci il nome');
  if (d.wine) {
    if (d.wine.glassPrice === null && d.wine.bottlePrice === null) {
      errors.push('Inserisci il prezzo al calice o alla bottiglia');
    }
  } else if (d.price === null) {
    errors.push('Inserisci il prezzo');
  }
  if (d.allergens === null) errors.push('Dichiara gli allergeni (anche "Nessuno")');
  return errors;
}

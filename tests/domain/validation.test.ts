import { expect, test } from 'vitest';
import { parsePrice, validateDish } from '../../src/domain/validation';
import { ALLERGENS } from '../../src/domain/allergens';
import type { Dish } from '../../src/domain/types';

const baseDish: Dish = {
  id: 'd1', categoryId: 'c1', name: 'Tagliatelle al ragù', shortDescription: 'Fatte a mano', longDescription: '',
  price: 14, media: [], allergens: ['glutine', 'uova'], tags: [],
  available: true, pushed: false, dailySpecial: false, order: 0, pairing: null, wine: null,
};
const baseWine: Dish = {
  ...baseDish, id: 'w1', categoryId: 'cv', name: 'Sangiovese', price: null, allergens: ['solfiti'],
  wine: { type: 'rosso', glassPrice: 6, bottlePrice: 25, winery: 'Cantina', region: 'Toscana', vintage: 2021 },
};

test('parsePrice accetta virgola e punto', () => {
  expect(parsePrice('12,50')).toBe(12.5); expect(parsePrice('12.5')).toBe(12.5); expect(parsePrice(' 18 ')).toBe(18);
});
test('parsePrice rifiuta testo, vuoto e negativi', () => {
  expect(parsePrice('abc')).toBeNull(); expect(parsePrice('')).toBeNull(); expect(parsePrice('-3')).toBeNull();
});
test('piatto valido senza errori', () => { expect(validateDish(baseDish)).toEqual([]); expect(validateDish(baseWine)).toEqual([]); });
test('allergeni non dichiarati bloccano il salvataggio', () => {
  expect(validateDish({ ...baseDish, allergens: null })).toContain('Dichiara gli allergeni (anche "Nessuno")');
});
test('allergeni vuoti = Nessuno, valido', () => { expect(validateDish({ ...baseDish, allergens: [] })).toEqual([]); });
test('nome obbligatorio', () => { expect(validateDish({ ...baseDish, name: ' ' })).toContain('Inserisci il nome'); });
test('prezzo obbligatorio per i non-vini', () => { expect(validateDish({ ...baseDish, price: null })).toContain('Inserisci il prezzo'); });
test('vino senza prezzo calice né bottiglia non valido', () => {
  expect(validateDish({ ...baseWine, wine: { ...baseWine.wine!, glassPrice: null, bottlePrice: null } })).toContain('Inserisci il prezzo al calice o alla bottiglia');
});
test('ALLERGENS ha 14 voci uniche', () => { expect(new Set(ALLERGENS.map(a => a.id)).size).toBe(14); expect(ALLERGENS).toHaveLength(14); });

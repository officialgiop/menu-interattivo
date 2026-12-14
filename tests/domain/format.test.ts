import { expect, test } from 'vitest';
import { dishPrice, formatPrice } from '../../src/domain/format';
import type { Dish } from '../../src/domain/types';

test('formatPrice', () => { expect(formatPrice(18)).toBe('18 €'); expect(formatPrice(12.5)).toBe('12,50 €'); });
test('dishPrice per i vini usa calice poi bottiglia', () => {
  const wine = { glassPrice: null, bottlePrice: 25 } as Dish['wine'];
  expect(dishPrice({ price: null, wine } as Dish)).toBe(25);
  expect(dishPrice({ price: 9, wine: null } as Dish)).toBe(9);
});

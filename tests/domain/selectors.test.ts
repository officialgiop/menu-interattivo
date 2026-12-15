import { describe, expect, test } from 'vitest';
import {
  NO_FILTERS, activeOffers, dailySpecial, dishById, emptyCategoryMessage, matchesFilters,
  isOffered, menuDishes, searchDishes, sideFor, visibleCategories, visibleDishes, wineFor,
} from '../../src/domain/selectors';
import type { Category, Dish, MenuState, Offer } from '../../src/domain/types';

const dish = (id: string, over: Partial<Dish> = {}): Dish => ({
  id, categoryId: 'c1', name: id, shortDescription: '', longDescription: '', price: 10, media: [],
  allergens: [], tags: [], available: true, pushed: false, dailySpecial: false, order: 0,
  pairing: null, wine: null, ...over,
});
const cat = (id: string, name: string, order: number, hidden = false): Category =>
  ({ id, name, course: 'primo', order, hidden });
const state = (dishes: Dish[], categories: Category[] = [cat('c1', 'Primi', 0)], offers: Offer[] = []): MenuState => ({
  schemaVersion: 1, identity: { name: 'T', logo: null, accent: '#fff' }, categories, dishes, offers,
});
const f = (over: Partial<typeof NO_FILTERS>) => ({ ...NO_FILTERS, ...over });

describe('matchesFilters', () => {
  test('senza filtri passa tutto', () => { expect(matchesFilters(dish('a', { allergens: ['glutine'] }), NO_FILTERS)).toBe(true); });
  test('glutenFree esclude glutine', () => {
    expect(matchesFilters(dish('a', { allergens: ['glutine'] }), f({ glutenFree: true }))).toBe(false);
    expect(matchesFilters(dish('a', { allergens: ['latte'] }), f({ glutenFree: true }))).toBe(true);
  });
  test('lactoseFree esclude latte', () => {
    expect(matchesFilters(dish('a', { allergens: ['latte'] }), f({ lactoseFree: true }))).toBe(false);
    expect(matchesFilters(dish('a', { allergens: ['glutine'] }), f({ lactoseFree: true }))).toBe(true);
  });
  test('allergeni non dichiarati non passano i filtri senza glutine/lattosio', () => {
    expect(matchesFilters(dish('a', { allergens: null }), f({ glutenFree: true }))).toBe(false);
    expect(matchesFilters(dish('a', { allergens: null }), f({ lactoseFree: true }))).toBe(false);
  });
  test('vegano implica vegetariano, non viceversa', () => {
    const vegan = dish('v', { tags: ['vegano'] }), veg = dish('t', { tags: ['vegetariano'] });
    expect(matchesFilters(vegan, f({ vegetarian: true }))).toBe(true);
    expect(matchesFilters(veg, f({ vegetarian: true }))).toBe(true);
    expect(matchesFilters(vegan, f({ vegan: true }))).toBe(true);
    expect(matchesFilters(veg, f({ vegan: true }))).toBe(false);
    expect(matchesFilters(dish('x'), f({ vegetarian: true }))).toBe(false);
  });
  test('filtri combinati sono in AND', () => {
    const d = dish('a', { allergens: ['latte'], tags: ['vegetariano'] });
    expect(matchesFilters(d, f({ vegetarian: true, lactoseFree: true }))).toBe(false);
  });
});

describe('visibleCategories', () => {
  test('esclude nascoste e ordina per order', () => {
    const s = state([], [cat('b', 'B', 2), cat('h', 'H', 1, true), cat('a', 'A', 0)]);
    expect(visibleCategories(s).map(c => c.id)).toEqual(['a', 'b']);
  });
});

describe('visibleDishes', () => {
  test('esclude esauriti e altre categorie', () => {
    const s = state([dish('a'), dish('b', { available: false }), dish('c', { categoryId: 'c2' })]);
    expect(visibleDishes(s, 'c1', NO_FILTERS).map(d => d.id)).toEqual(['a']);
  });
  test('ordine: piatto del giorno, spinti, poi order', () => {
    const s = state([
      dish('n2', { order: 2 }), dish('n1', { order: 1 }),
      dish('p', { order: 5, pushed: true }), dish('g', { order: 9, dailySpecial: true }),
    ]);
    expect(visibleDishes(s, 'c1', NO_FILTERS).map(d => d.id)).toEqual(['g', 'p', 'n1', 'n2']);
  });
  test('applica i filtri', () => {
    const s = state([dish('a', { allergens: ['glutine'] }), dish('b')]);
    expect(visibleDishes(s, 'c1', f({ glutenFree: true })).map(d => d.id)).toEqual(['b']);
  });
  test('non muta lo stato', () => {
    const s = state([dish('b', { order: 2 }), dish('a', { order: 1 })]);
    visibleDishes(s, 'c1', NO_FILTERS);
    expect(s.dishes.map(d => d.id)).toEqual(['b', 'a']);
  });
});

describe('emptyCategoryMessage', () => {
  const dolci = cat('c1', 'Dolci', 0);
  test('messaggio con filtro glutine', () => {
    expect(emptyCategoryMessage(dolci, f({ glutenFree: true }))).toBe('Nessun piatto senza glutine tra i dolci, chiedi allo staff');
  });
  test('più filtri uniti da " e "', () => {
    expect(emptyCategoryMessage(dolci, f({ glutenFree: true, vegan: true })))
      .toBe('Nessun piatto senza glutine e vegani tra i dolci, chiedi allo staff');
    expect(emptyCategoryMessage(dolci, f({ lactoseFree: true, vegetarian: true })))
      .toBe('Nessun piatto senza lattosio e vegetariani tra i dolci, chiedi allo staff');
  });
  test('senza filtri', () => {
    expect(emptyCategoryMessage(dolci, NO_FILTERS)).toBe('Al momento non ci sono piatti disponibili in questa categoria');
  });
});

describe('dailySpecial, dishById', () => {
  test('piatto del giorno solo se disponibile', () => {
    expect(dailySpecial(state([dish('g', { dailySpecial: true })]))?.id).toBe('g');
    expect(dailySpecial(state([dish('g', { dailySpecial: true, available: false })]))).toBeNull();
    expect(dailySpecial(state([dish('a')]))).toBeNull();
  });
  test('dishById', () => {
    const s = state([dish('a')]);
    expect(dishById(s, 'a')?.id).toBe('a');
    expect(dishById(s, 'zz')).toBeUndefined();
  });
});

describe('activeOffers', () => {
  const offer = (id: string, active: boolean, dishIds: string[]): Offer => ({ id, title: id, description: '', price: 20, dishIds, active });
  test('esclude non attive e con piatti inesistenti', () => {
    const s = state([dish('a'), dish('b')], [cat('c1', 'P', 0)], [
      offer('ok', true, ['a', 'b']), offer('off', false, ['a']), offer('ghost', true, ['a', 'zz']),
    ]);
    expect(activeOffers(s).map(o => o.id)).toEqual(['ok']);
  });
});

describe('wineFor, sideFor', () => {
  const pairing = (wineId: string | null, sideId: string | null) => ({ wineId, sideId, reason: '' });
  test('wineFor restituisce il vino disponibile', () => {
    const s = state([dish('p', { pairing: pairing('w', null) }), dish('w', { price: null })]);
    expect(wineFor(s, dishById(s, 'p')!)?.id).toBe('w');
  });
  test('wineFor null se esaurito, mancante o senza abbinamento', () => {
    const s = state([dish('p', { pairing: pairing('w', null) }), dish('w', { available: false })]);
    expect(wineFor(s, dishById(s, 'p')!)).toBeNull();
    expect(wineFor(state([dish('p', { pairing: pairing('zz', null) })]), dish('p', { pairing: pairing('zz', null) }))).toBeNull();
    expect(wineFor(s, dish('q'))).toBeNull();
  });
  test('sideFor restituisce il contorno disponibile, altrimenti null', () => {
    const s = state([dish('p', { pairing: pairing(null, 's') }), dish('s')]);
    expect(sideFor(s, dishById(s, 'p')!)?.id).toBe('s');
    const s2 = state([dish('p', { pairing: pairing(null, 's') }), dish('s', { available: false })]);
    expect(sideFor(s2, dishById(s2, 'p')!)).toBeNull();
    expect(sideFor(s2, dish('q'))).toBeNull();
  });
});

describe('categorie nascoste (I1) e offerte vuote (M10)', () => {
  const cats = [cat('c1', 'Primi', 0), cat('cv', 'Vini', 1, true)];
  const pairing = { wineId: 'w', sideId: 'cx', reason: '' };
  test('isOffered: disponibile, categoria esistente e non nascosta', () => {
    const s = state([dish('a'), dish('w', { categoryId: 'cv' }), dish('o', { categoryId: 'sparita' }), dish('x', { available: false })], cats);
    expect(['a', 'w', 'o', 'x'].map(id => isOffered(s, dishById(s, id)!))).toEqual([true, false, false, false]);
  });
  test('wineFor e sideFor ignorano piatti di categorie nascoste', () => {
    const s = state([dish('p', { pairing }), dish('w', { categoryId: 'cv', price: null }), dish('cx', { categoryId: 'cv' })], cats);
    expect(wineFor(s, dishById(s, 'p')!)).toBeNull();
    expect(sideFor(s, dishById(s, 'p')!)).toBeNull();
  });
  test('dailySpecial e visibleDishes ignorano categorie nascoste', () => {
    const s = state([dish('g', { categoryId: 'cv', dailySpecial: true })], cats);
    expect(dailySpecial(s)).toBeNull();
    expect(visibleDishes(s, 'cv', NO_FILTERS)).toEqual([]);
  });
  test('un\'offerta senza piatti non è attiva', () => {
    const s = state([dish('a')], cats, [{ id: 'vuota', title: 'V', description: '', price: 1, dishIds: [], active: true }]);
    expect(activeOffers(s)).toEqual([]);
  });
});

describe('searchDishes', () => {
  const menu = state([
    dish('a', { name: 'Risotto ai funghi', longDescription: 'Porcini e tartufo' }),
    dish('b', { name: 'Tiramisù', shortDescription: 'Caffè e mascarpone', allergens: ['glutine'] }),
  ]);
  test('trova per nome o ingrediente, senza accenti né maiuscole', () => {
    expect(searchDishes(menu, 'TARTUFO', NO_FILTERS).map(d => d.id)).toEqual(['a']);
    expect(searchDishes(menu, 'tiramisu', NO_FILTERS).map(d => d.id)).toEqual(['b']);
    expect(searchDishes(menu, 'caffe masc', NO_FILTERS).map(d => d.id)).toEqual(['b']);
  });
  test('ricerca vuota o senza risultati: lista vuota', () => {
    expect(searchDishes(menu, '  ', NO_FILTERS)).toEqual([]);
    expect(searchDishes(menu, 'pizza', NO_FILTERS)).toEqual([]);
  });
});

describe('filtro per allergene e piatti esauriti', () => {
  const menu = state([
    dish('a', { allergens: ['uova'] }),
    dish('b', { allergens: [] }),
    dish('c', { allergens: null }),
    dish('x', { allergens: [], available: false }),
  ]);
  test('avoid toglie chi contiene l\'allergene e chi non lo dichiara', () => {
    expect(visibleDishes(menu, 'c1', { ...NO_FILTERS, avoid: ['uova'] }).map(d => d.id)).toEqual(['b']);
  });
  test('menuDishes mette in fondo gli esauriti, visibili ma separati', () => {
    expect(menuDishes(menu, 'c1', NO_FILTERS).map(d => d.id)).toEqual(['a', 'b', 'c', 'x']);
    expect(visibleDishes(menu, 'c1', NO_FILTERS).map(d => d.id)).not.toContain('x');
  });
});

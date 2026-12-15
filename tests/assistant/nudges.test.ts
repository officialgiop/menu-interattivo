import { describe, expect, test } from 'vitest';
import { NUDGE_LIMITS, decideNudge, type NudgeContext } from '../../src/assistant/nudges';
import { NO_FILTERS } from '../../src/domain/selectors';
import type { Category, Course, Dish, MenuState, Offer } from '../../src/domain/types';

const courses: Course[] = ['antipasto', 'primo', 'secondo', 'contorno', 'dolce', 'vino'];
const cats: Category[] = courses.map((c, i) => ({ id: `c-${c}`, name: c, course: c, order: i, hidden: false }));
const dish = (id: string, course: Course, over: Partial<Dish> = {}): Dish => ({
  id, categoryId: `c-${course}`, name: id, shortDescription: '', longDescription: '', price: 10,
  media: [], allergens: [], tags: [], available: true, pushed: false, dailySpecial: false, order: 0,
  pairing: null, wine: null, ...over,
});
const st = (dishes: Dish[], offers: Offer[] = [], categories = cats): MenuState => ({
  schemaVersion: 1, identity: { name: 'T', logo: null, accent: '#fff' }, categories, dishes, offers,
});
const ctx = (over: Partial<NudgeContext> = {}): NudgeContext => ({
  now: 1_000_000, lastScrollAt: 0, shownCount: 0, lastShownAt: null, suggestedIds: [], orderDishIds: [],
  filters: NO_FILTERS, ...over,
});

describe('limiti', () => {
  const s = st([dish('sp', 'secondo', { dailySpecial: true })]);
  test('limiti esportati', () => {
    expect(NUDGE_LIMITS).toEqual({ maxPerSession: 3, minGapMs: 60_000, scrollQuietMs: 3_000, visibleMs: 6_000 });
  });
  test('mostra quando tutto è libero', () => {
    expect(decideNudge(s, { type: 'open' }, ctx())).toEqual({
      action: 'show', nudge: { id: 'open:sp', text: 'Stasera lo chef consiglia: sp', dishId: 'sp' },
    });
  });
  test('none dopo 3 suggerimenti', () => {
    expect(decideNudge(s, { type: 'open' }, ctx({ shownCount: 3 }))).toEqual({ action: 'none' });
  });
  test('none se meno di 60 s dall\'ultimo; ok a 60 s esatti', () => {
    const now = 1_000_000;
    expect(decideNudge(s, { type: 'open' }, ctx({ lastShownAt: now - 59_999 }))).toEqual({ action: 'none' });
    expect(decideNudge(s, { type: 'open' }, ctx({ lastShownAt: now - 60_000 })).action).toBe('show');
  });
  test('defer entro 3 s da uno scorrimento; ok a 3 s esatti', () => {
    const now = 1_000_000;
    expect(decideNudge(s, { type: 'open' }, ctx({ lastScrollAt: now - 2_999 }))).toEqual({ action: 'defer' });
    expect(decideNudge(s, { type: 'open' }, ctx({ lastScrollAt: now - 3_000 })).action).toBe('show');
  });
  test('none ha la precedenza su defer', () => {
    expect(decideNudge(s, { type: 'open' }, ctx({ shownCount: 3, lastScrollAt: 999_999 }))).toEqual({ action: 'none' });
  });
  test('nessun candidato: none (anche durante lo scorrimento)', () => {
    expect(decideNudge(st([]), { type: 'open' }, ctx({ lastScrollAt: 999_999 }))).toEqual({ action: 'none' });
  });
});

describe('open', () => {
  test('piatto del giorno non disponibile: usa la prima offerta attiva', () => {
    const offer: Offer = { id: 'o1', title: 'Menu Borgo', description: '', price: 30, dishIds: ['p1', 's1'], active: true };
    const s = st([dish('sp', 'secondo', { dailySpecial: true, available: false }), dish('p1', 'primo'), dish('s1', 'secondo')], [offer]);
    expect(decideNudge(s, { type: 'open' }, ctx())).toEqual({
      action: 'show', nudge: { id: 'open:p1', text: 'Stasera: Menu Borgo', dishId: 'p1' },
    });
  });
  test('offerta inattiva ignorata', () => {
    const offer: Offer = { id: 'o1', title: 'X', description: '', price: 30, dishIds: ['p1'], active: false };
    expect(decideNudge(st([dish('p1', 'primo')], [offer]), { type: 'open' }, ctx())).toEqual({ action: 'none' });
  });
  test('offerta con primo piatto esaurito saltata per la successiva', () => {
    const o1: Offer = { id: 'o1', title: 'A', description: '', price: 1, dishIds: ['p1'], active: true };
    const o2: Offer = { id: 'o2', title: 'B', description: '', price: 1, dishIds: ['s1'], active: true };
    const s = st([dish('p1', 'primo', { available: false }), dish('s1', 'secondo')], [o1, o2]);
    expect(decideNudge(s, { type: 'open' }, ctx())).toMatchObject({ nudge: { dishId: 's1', text: 'Stasera: B' } });
  });
  test('piatto del giorno già suggerito: passa all\'offerta', () => {
    const offer: Offer = { id: 'o1', title: 'A', description: '', price: 1, dishIds: ['p1'], active: true };
    const s = st([dish('sp', 'secondo', { dailySpecial: true }), dish('p1', 'primo')], [offer]);
    expect(decideNudge(s, { type: 'open' }, ctx({ suggestedIds: ['sp'] }))).toMatchObject({ nudge: { dishId: 'p1' } });
    expect(decideNudge(s, { type: 'open' }, ctx({ suggestedIds: ['sp', 'p1'] }))).toEqual({ action: 'none' });
  });
  test('rispetta i filtri', () => {
    const s = st([dish('sp', 'secondo', { dailySpecial: true, allergens: ['glutine'] })]);
    expect(decideNudge(s, { type: 'open' }, ctx({ filters: { ...NO_FILTERS, glutenFree: true } }))).toEqual({ action: 'none' });
  });
});

describe('favorite', () => {
  const pair = (wineId: string | null, sideId: string | null) => ({ wineId, sideId, reason: '' });
  const ev = { type: 'favorite' as const, dishId: 's1' };
  test('vino abbinato', () => {
    const s = st([dish('s1', 'secondo', { pairing: pair('w1', 'c1') }), dish('w1', 'vino'), dish('c1', 'contorno')]);
    expect(decideNudge(s, ev, ctx())).toEqual({
      action: 'show', nudge: { id: 'favorite:w1', text: 'Con questo, un calice di w1?', dishId: 'w1' }, direct: true,
      then: { id: 'next:c1', text: 'Con questo, un contorno: c1?', dishId: 'c1' },
    });
  });
  test('primo o secondo: il vino si propone sempre, anche oltre il tetto, la pausa e lo scorrimento', () => {
    for (const course of ['primo', 'secondo'] as const) {
      const s = st([dish('m1', course, { pairing: pair('w1', null) }), dish('w1', 'vino')]);
      const busy = ctx({ shownCount: 3, lastShownAt: 999_999, lastScrollAt: 999_999, suggestedIds: ['w1'] });
      expect(decideNudge(s, { type: 'favorite', dishId: 'm1' }, busy)).toMatchObject({ action: 'show', direct: true, nudge: { dishId: 'w1' } });
    }
  });
  test('primo o secondo: il vino già in lista, esaurito o fuori filtro non si propone', () => {
    const s = st([dish('m1', 'primo', { pairing: pair('w1', null) }), dish('w1', 'vino')]);
    expect(decideNudge(s, { type: 'favorite', dishId: 'm1' }, ctx({ orderDishIds: ['w1'] }))).toEqual({ action: 'none' });
    const sold = st([dish('m1', 'primo', { pairing: pair('w1', null) }), dish('w1', 'vino', { available: false })]);
    expect(decideNudge(sold, { type: 'favorite', dishId: 'm1' }, ctx())).toEqual({ action: 'none' });
  });
  test('altre portate (antipasto, dolce…): il vino segue il tetto e la pausa', () => {
    const s = st([dish('a1', 'antipasto', { pairing: pair('w1', null) }), dish('w1', 'vino')]);
    const evA = { type: 'favorite' as const, dishId: 'a1' };
    expect(decideNudge(s, evA, ctx({ shownCount: 3 }))).toEqual({ action: 'none' });
    expect(decideNudge(s, evA, ctx({ lastShownAt: 999_999 }))).toEqual({ action: 'none' });
    expect(decideNudge(s, evA, ctx({ lastScrollAt: 999_999 }))).toEqual({ action: 'defer' });
    expect(decideNudge(s, evA, ctx())).toMatchObject({ action: 'show' });
  });
  test('vino esaurito: ripiega sul contorno', () => {
    const s = st([dish('s1', 'secondo', { pairing: pair('w1', 'c1') }), dish('w1', 'vino', { available: false }), dish('c1', 'contorno')]);
    expect(decideNudge(s, ev, ctx())).toMatchObject({ nudge: { text: 'Con questo, un contorno: c1?', dishId: 'c1' }, direct: true });
  });
  test('vino già in ordine: contorno; entrambi in ordine: none', () => {
    const s = st([dish('s1', 'secondo', { pairing: pair('w1', 'c1') }), dish('w1', 'vino'), dish('c1', 'contorno')]);
    expect(decideNudge(s, ev, ctx({ orderDishIds: ['w1'] }))).toMatchObject({ nudge: { dishId: 'c1' } });
    expect(decideNudge(s, ev, ctx({ orderDishIds: ['w1', 'c1'] }))).toEqual({ action: 'none' });
  });
  test('già suggerito: non ripetuto (per le portate diverse da primo e secondo)', () => {
    const s = st([dish('s1', 'antipasto', { pairing: pair('w1', null) }), dish('w1', 'vino')]);
    expect(decideNudge(s, ev, ctx({ suggestedIds: ['w1'] }))).toEqual({ action: 'none' });
  });
  test('senza abbinamento o piatto sconosciuto: none', () => {
    expect(decideNudge(st([dish('s1', 'secondo')]), ev, ctx())).toEqual({ action: 'none' });
    expect(decideNudge(st([]), ev, ctx())).toEqual({ action: 'none' });
  });
  test('contorno non conforme ai filtri escluso', () => {
    const s = st([dish('s1', 'secondo', { pairing: pair(null, 'c1') }), dish('c1', 'contorno', { allergens: ['latte'] })]);
    expect(decideNudge(s, ev, ctx({ filters: { ...NO_FILTERS, lactoseFree: true } }))).toEqual({ action: 'none' });
  });
});

describe('orderChanged', () => {
  const ev = { type: 'orderChanged' as const };
  test('con un primo e nessun dolce: dolce spinto', () => {
    const s = st([dish('p1', 'primo'), dish('d1', 'dolce'), dish('d2', 'dolce', { pushed: true, order: 5 })]);
    expect(decideNudge(s, ev, ctx({ orderDishIds: ['p1'] }))).toEqual({
      action: 'show', nudge: { id: 'orderChanged:d2', text: 'Ti lascio spazio per d2?', dishId: 'd2' },
    });
  });
  test('nessun dolce spinto: primo dolce abbinato disponibile per ordine', () => {
    const paired = { pairing: { wineId: null, sideId: null, reason: 'x' } };
    const s = st([dish('s1', 'secondo'), dish('d1', 'dolce', { order: 2, ...paired }), dish('d2', 'dolce', { order: 1, ...paired }), dish('d0', 'dolce', { order: 0, available: false, pushed: true })]);
    expect(decideNudge(s, ev, ctx({ orderDishIds: ['s1'] }))).toMatchObject({ nudge: { dishId: 'd2' } });
  });
  test('solo dolci né spinti né abbinati né in offerta: nessun suggerimento (M6)', () => {
    const s = st([dish('s1', 'secondo'), dish('d1', 'dolce')]);
    expect(decideNudge(s, ev, ctx({ orderDishIds: ['s1'] }))).toEqual({ action: 'none' });
    const offer: Offer = { id: 'o', title: 'O', description: '', price: 1, dishIds: ['d1'], active: true };
    expect(decideNudge(st(s.dishes, [offer]), ev, ctx({ orderDishIds: ['s1'] }))).toMatchObject({ nudge: { dishId: 'd1' } });
  });
  test('parità di punteggio: vince order più basso', () => {
    const s = st([dish('s1', 'secondo'), dish('d1', 'dolce', { pushed: true, order: 3 }), dish('d2', 'dolce', { pushed: true, order: 1 })]);
    expect(decideNudge(s, ev, ctx({ orderDishIds: ['s1'] }))).toMatchObject({ nudge: { dishId: 'd2' } });
  });
  test('già un dolce in ordine: none', () => {
    const s = st([dish('p1', 'primo'), dish('d1', 'dolce')]);
    expect(decideNudge(s, ev, ctx({ orderDishIds: ['p1', 'd1'] }))).toEqual({ action: 'none' });
  });
  test('né primo né secondo in ordine: none', () => {
    const s = st([dish('a1', 'antipasto'), dish('d1', 'dolce')]);
    expect(decideNudge(s, ev, ctx({ orderDishIds: ['a1'] }))).toEqual({ action: 'none' });
  });
  test('rispetta filtri, categorie nascoste e già suggeriti', () => {
    const s = st([dish('p1', 'primo'), dish('d1', 'dolce', { allergens: ['glutine'], pushed: true }), dish('d2', 'dolce', { order: 1, pushed: true })]);
    const gf = { ...NO_FILTERS, glutenFree: true };
    expect(decideNudge(s, ev, ctx({ orderDishIds: ['p1'], filters: gf }))).toMatchObject({ nudge: { dishId: 'd2' } });
    const allGluten = st([dish('p1', 'primo'), dish('d1', 'dolce', { allergens: ['glutine'], pushed: true })]);
    expect(decideNudge(allGluten, ev, ctx({ orderDishIds: ['p1'], filters: gf }))).toEqual({ action: 'none' });
    expect(decideNudge(s, ev, ctx({ orderDishIds: ['p1'], suggestedIds: ['d1'] }))).toMatchObject({ nudge: { dishId: 'd2' } });
    const hidden = cats.map(c => (c.course === 'dolce' ? { ...c, hidden: true } : c));
    expect(decideNudge(st(s.dishes, [], hidden), ev, ctx({ orderDishIds: ['p1'] }))).toEqual({ action: 'none' });
  });
});

describe('categorie nascoste (I1)', () => {
  const hide = (course: Course) => cats.map(c => (c.course === course ? { ...c, hidden: true } : c));
  test('open: piatto del giorno in categoria nascosta ignorato, anche come piatto di un\'offerta', () => {
    const offer: Offer = { id: 'o1', title: 'A', description: '', price: 1, dishIds: ['sp'], active: true };
    const s = st([dish('sp', 'secondo', { dailySpecial: true })], [offer], hide('secondo'));
    expect(decideNudge(s, { type: 'open' }, ctx())).toEqual({ action: 'none' });
  });
  test('favorite: vino in categoria nascosta saltato, ripiega sul contorno', () => {
    const s = st([dish('s1', 'secondo', { pairing: { wineId: 'w1', sideId: 'c1', reason: '' } }), dish('w1', 'vino'), dish('c1', 'contorno')], [], hide('vino'));
    expect(decideNudge(s, { type: 'favorite', dishId: 's1' }, ctx())).toMatchObject({ nudge: { dishId: 'c1' } });
  });
});

describe('portata successiva dopo il ♡', () => {
  const pair = (wineId: string | null, sideId: string | null) => ({ wineId, sideId, reason: '' });
  const fav = (dishId: string) => ({ type: 'favorite' as const, dishId });

  test('♡ su un primo: dopo il vino si propone un secondo', () => {
    const s = st([dish('p1', 'primo', { pairing: pair('w1', null) }), dish('w1', 'vino'), dish('s1', 'secondo'), dish('s2', 'secondo', { pushed: true })]);
    const d = decideNudge(s, fav('p1'), ctx());
    expect(d).toMatchObject({ action: 'show', direct: true, nudge: { dishId: 'w1' }, then: { dishId: 's2', text: 'Per proseguire, un secondo: s2?' } });
  });

  test('♡ su un secondo: dopo il vino si propone un contorno (quello abbinato, altrimenti il più in evidenza)', () => {
    const s = st([dish('s1', 'secondo', { pairing: pair('w1', 'c2') }), dish('w1', 'vino'), dish('c1', 'contorno', { pushed: true }), dish('c2', 'contorno')]);
    expect(decideNudge(s, fav('s1'), ctx())).toMatchObject({ then: { dishId: 'c2' } });
    const free = st([dish('s1', 'secondo', { pairing: pair('w1', null) }), dish('w1', 'vino'), dish('c1', 'contorno'), dish('c2', 'contorno', { pushed: true })]);
    expect(decideNudge(free, fav('s1'), ctx())).toMatchObject({ then: { dishId: 'c2' } });
  });

  test('senza vino abbinato la portata successiva compare da sola, subito', () => {
    const s = st([dish('p1', 'primo'), dish('s1', 'secondo')]);
    const busy = ctx({ shownCount: 3, lastShownAt: 999_999, lastScrollAt: 999_999 });
    expect(decideNudge(s, fav('p1'), busy)).toEqual({
      action: 'show', direct: true, nudge: { id: 'next:s1', text: 'Per proseguire, un secondo: s1?', dishId: 's1' },
    });
  });

  test('già un secondo (o un contorno) in ordine: non si ripropone', () => {
    const s = st([dish('p1', 'primo'), dish('s1', 'secondo'), dish('s2', 'secondo')]);
    expect(decideNudge(s, fav('p1'), ctx({ orderDishIds: ['s1'] }))).toEqual({ action: 'none' });
    const t = st([dish('s1', 'secondo'), dish('c1', 'contorno')]);
    expect(decideNudge(t, fav('s1'), ctx({ orderDishIds: ['c1'] }))).toEqual({ action: 'none' });
  });

  test('esaurito o fuori filtro: non si propone; antipasti e dolci non lo attivano', () => {
    const s = st([dish('p1', 'primo'), dish('s1', 'secondo', { available: false })]);
    expect(decideNudge(s, fav('p1'), ctx())).toEqual({ action: 'none' });
    const a = st([dish('a1', 'antipasto'), dish('s1', 'secondo')]);
    expect(decideNudge(a, fav('a1'), ctx())).toEqual({ action: 'none' });
  });
});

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
  // Un dolce con vino abbinato: il suggerimento "spontaneo" per eccellenza (antipasti, primi e secondi propongono la portata dopo).
  const s = st([dish('a1', 'dolce', { pairing: { wineId: 'w1', sideId: null, reason: '' } }), dish('w1', 'vino')]);
  const ev = { type: 'favorite' as const, dishId: 'a1' };
  test('limiti esportati', () => {
    expect(NUDGE_LIMITS).toEqual({ maxPerSession: 3, minGapMs: 60_000, scrollQuietMs: 3_000 });
  });
  test('mostra quando tutto è libero', () => {
    expect(decideNudge(s, ev, ctx())).toEqual({
      action: 'show', nudge: { id: 'favorite:w1', text: 'Con questo, un calice di w1?', dishId: 'w1' },
    });
  });
  test('none dopo 3 suggerimenti', () => {
    expect(decideNudge(s, ev, ctx({ shownCount: 3 }))).toEqual({ action: 'none' });
  });
  test('none se meno di 60 s dall\'ultimo; ok a 60 s esatti', () => {
    const now = 1_000_000;
    expect(decideNudge(s, ev, ctx({ lastShownAt: now - 59_999 }))).toEqual({ action: 'none' });
    expect(decideNudge(s, ev, ctx({ lastShownAt: now - 60_000 })).action).toBe('show');
  });
  test('defer entro 3 s da uno scorrimento; ok a 3 s esatti', () => {
    const now = 1_000_000;
    expect(decideNudge(s, ev, ctx({ lastScrollAt: now - 2_999 }))).toEqual({ action: 'defer' });
    expect(decideNudge(s, ev, ctx({ lastScrollAt: now - 3_000 })).action).toBe('show');
  });
  test('none ha la precedenza su defer', () => {
    expect(decideNudge(s, ev, ctx({ shownCount: 3, lastScrollAt: 999_999 }))).toEqual({ action: 'none' });
  });
  test('nessun candidato: none (anche durante lo scorrimento)', () => {
    expect(decideNudge(st([]), ev, ctx({ lastScrollAt: 999_999 }))).toEqual({ action: 'none' });
  });
  test('all\'apertura del menu non c\'è nessun suggerimento (il piatto del giorno è già in evidenza)', () => {
    expect(decideNudge(st([dish('sp', 'secondo', { dailySpecial: true })]), { type: 'orderChanged' }, ctx())).toEqual({ action: 'none' });
  });
});

describe('catena del pasto', () => {
  test('♡ su un antipasto: si propone un primo (quello abbinato dal ristoratore); i dolci restano a sé', () => {
    const s = st([
      dish('a1', 'antipasto', { pairing: { wineId: null, sideId: 'p2', reason: '' } }),
      dish('p1', 'primo'), dish('p2', 'primo'), dish('d1', 'dolce'),
    ]);
    expect(decideNudge(s, { type: 'favorite', dishId: 'a1' }, ctx())).toEqual({
      action: 'show', direct: true, nudge: { id: 'next:p2', text: 'Per proseguire, un primo: p2?', dishId: 'p2' },
    });
    expect(decideNudge(s, { type: 'favorite', dishId: 'd1' }, ctx())).toEqual({ action: 'none' });
  });
});

describe('categorie nascoste (I1)', () => {
  const hide = (course: Course) => cats.map(c => (c.course === course ? { ...c, hidden: true } : c));
  test('favorite: vino in categoria nascosta saltato, ripiega sul contorno', () => {
    const s = st([dish('s1', 'secondo', { pairing: { wineId: 'w1', sideId: 'c1', reason: '' } }), dish('w1', 'vino'), dish('c1', 'contorno')], [], hide('vino'));
    expect(decideNudge(s, { type: 'favorite', dishId: 's1' }, ctx())).toMatchObject({ nudge: { dishId: 'c1' } });
  });
});

describe('portata successiva dopo il ♡', () => {
  const pair = (wineId: string | null, sideId: string | null) => ({ wineId, sideId, reason: '' });
  const fav = (dishId: string) => ({ type: 'favorite' as const, dishId });

  test('♡ su un primo: si propone un secondo (dello stesso mondo, in evidenza)', () => {
    const s = st([dish('p1', 'primo', { pairing: pair('w1', null) }), dish('w1', 'vino'), dish('s1', 'secondo'), dish('s2', 'secondo', { pushed: true })]);
    const d = decideNudge(s, fav('p1'), ctx());
    expect(d).toMatchObject({ action: 'show', direct: true, nudge: { dishId: 's2', text: 'Per proseguire, un secondo: s2?' } });
  });

  test('♡ su un secondo: si propone un contorno (quello abbinato, altrimenti il più in evidenza)', () => {
    const s = st([dish('s1', 'secondo', { pairing: pair('w1', 'c2') }), dish('w1', 'vino'), dish('c1', 'contorno', { pushed: true }), dish('c2', 'contorno')]);
    expect(decideNudge(s, fav('s1'), ctx())).toMatchObject({ direct: true, nudge: { dishId: 'c2' } });
    const free = st([dish('s1', 'secondo', { pairing: pair('w1', null) }), dish('w1', 'vino'), dish('c1', 'contorno'), dish('c2', 'contorno', { pushed: true })]);
    expect(decideNudge(free, fav('s1'), ctx())).toMatchObject({ direct: true, nudge: { dishId: 'c2' } });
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

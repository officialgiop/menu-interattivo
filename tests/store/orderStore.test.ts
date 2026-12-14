import { beforeEach, describe, expect, test, vi } from 'vitest';
import { clearOrder, getOrder, orderView, setQty, subscribeOrder, toggleFavorite } from '../../src/store/orderStore';
import type { Category, Course, Dish, MenuState, WineInfo } from '../../src/domain/types';

const courses: Course[] = ['antipasto', 'primo', 'secondo', 'contorno', 'dolce', 'bibita', 'vino'];
const cats: Category[] = courses.map((c, i) => ({ id: `c-${c}`, name: c, course: c, order: i, hidden: false }));
const dish = (id: string, course: Course, price: number | null, over: Partial<Dish> = {}): Dish => ({
  id, categoryId: `c-${course}`, name: id, shortDescription: '', longDescription: '', price,
  media: [], allergens: [], tags: [], available: true, pushed: false, dailySpecial: false, order: 0,
  pairing: null, wine: null, ...over,
});
const wineInfo: WineInfo = { type: 'rosso', glassPrice: 7, bottlePrice: 30, winery: '', region: '', vintage: null };
const st = (dishes: Dish[]): MenuState => ({
  schemaVersion: 1, identity: { name: 'T', logo: null, accent: '#fff' }, categories: cats, dishes, offers: [],
});

beforeEach(() => localStorage.clear());

describe('orderStore', () => {
  test('vuoto all\'inizio', () => expect(getOrder()).toEqual([]));
  test('toggleFavorite aggiunge con qty 1 e poi rimuove', () => {
    toggleFavorite('a');
    expect(getOrder()).toEqual([{ dishId: 'a', qty: 1 }]);
    toggleFavorite('b');
    toggleFavorite('a');
    expect(getOrder()).toEqual([{ dishId: 'b', qty: 1 }]);
  });
  test('setQty modifica, 0 o negativo rimuove, ignora quelli assenti', () => {
    toggleFavorite('a');
    setQty('a', 3);
    expect(getOrder()).toEqual([{ dishId: 'a', qty: 3 }]);
    setQty('a', 0);
    expect(getOrder()).toEqual([]);
    toggleFavorite('a');
    setQty('a', -2);
    expect(getOrder()).toEqual([]);
    setQty('zz', 2);
    expect(getOrder()).toEqual([{ dishId: 'zz', qty: 2 }]);
  });
  test('persiste in localStorage', () => {
    toggleFavorite('a');
    expect(JSON.parse(localStorage.getItem('menu-demo:order')!)).toEqual([{ dishId: 'a', qty: 1 }]);
  });
  test('getOrder mantiene la stessa referenza se nulla cambia', () => {
    toggleFavorite('a');
    expect(getOrder()).toBe(getOrder());
  });
  test('JSON corrotto: lista vuota', () => {
    localStorage.setItem('menu-demo:order', '{rotto');
    expect(getOrder()).toEqual([]);
  });
  test('clearOrder svuota', () => {
    toggleFavorite('a');
    clearOrder();
    expect(getOrder()).toEqual([]);
  });
  test('subscribeOrder notifica e si annulla', () => {
    const l = vi.fn();
    const off = subscribeOrder(l);
    toggleFavorite('a');
    expect(l).toHaveBeenLastCalledWith([{ dishId: 'a', qty: 1 }]);
    off();
    toggleFavorite('b');
    expect(l).toHaveBeenCalledTimes(1);
  });
});

describe('orderView', () => {
  test('raggruppa per portata nell\'ordine e calcola il totale con le quantità', () => {
    const s = st([dish('d1', 'dolce', 6), dish('p1', 'primo', 10), dish('w1', 'vino', null, { wine: wineInfo })]);
    const v = orderView(s, [{ dishId: 'd1', qty: 1 }, { dishId: 'w1', qty: 2 }, { dishId: 'p1', qty: 2 }]);
    expect(v.groups.map(g => g.course)).toEqual(['primo', 'dolce', 'vino']);
    expect(v.groups[0].lines).toEqual([{ dish: s.dishes[1], dishId: 'p1', qty: 2, unavailable: false }]);
    expect(v.total).toBe(20 + 6 + 14);
  });
  test('piatto esaurito: unavailable ed escluso dal totale', () => {
    const s = st([dish('p1', 'primo', 10, { available: false }), dish('s1', 'secondo', 15)]);
    const v = orderView(s, [{ dishId: 'p1', qty: 1 }, { dishId: 's1', qty: 1 }]);
    expect(v.groups[0].lines[0]).toMatchObject({ dishId: 'p1', unavailable: true });
    expect(v.groups[1].lines[0].unavailable).toBe(false);
    expect(v.total).toBe(15);
  });
  test('piatto eliminato: dish null, unavailable, in coda all\'ultimo gruppo, fuori dal totale', () => {
    const s = st([dish('p1', 'primo', 10), dish('d1', 'dolce', 6)]);
    const v = orderView(s, [{ dishId: 'gone', qty: 1 }, { dishId: 'p1', qty: 1 }, { dishId: 'd1', qty: 1 }]);
    expect(v.groups.map(g => g.course)).toEqual(['primo', 'dolce']);
    expect(v.groups[1].lines.map(l => l.dishId)).toEqual(['d1', 'gone']);
    expect(v.groups[1].lines[1]).toEqual({ dish: null, dishId: 'gone', qty: 1, unavailable: true });
    expect(v.total).toBe(16);
  });
  test('solo piatti eliminati: un gruppo antipasto', () => {
    const v = orderView(st([]), [{ dishId: 'gone', qty: 2 }]);
    expect(v.groups).toEqual([{ course: 'antipasto', lines: [{ dish: null, dishId: 'gone', qty: 2, unavailable: true }] }]);
    expect(v.total).toBe(0);
  });
  test('ordine vuoto', () => {
    expect(orderView(st([]), [])).toEqual({ groups: [], total: 0 });
  });
});

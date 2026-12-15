import { describe, expect, test } from 'vitest';
import { buildPath, dishScore, pathSignature, swapItem, type PathAnswers } from '../../src/assistant/path';
import type { Category, Course, Dish, MenuState, WineInfo } from '../../src/domain/types';

const courses: Course[] = ['antipasto', 'primo', 'secondo', 'dolce', 'vino'];
const cats: Category[] = courses.map((c, i) => ({ id: `c-${c}`, name: c, course: c, order: i, hidden: false }));
const dish = (id: string, course: Course, price: number, over: Partial<Dish> = {}): Dish => ({
  id, categoryId: `c-${course}`, name: id, shortDescription: `desc ${id}`, longDescription: '', price,
  media: [], allergens: [], tags: [], available: true, pushed: false, dailySpecial: false, order: 0,
  pairing: null, wine: null, ...over,
});
const wine = (id: string, type: WineInfo['type'], glass: number | null, over: Partial<Dish> = {}): Dish =>
  dish(id, 'vino', 0, { price: null, wine: { type, glassPrice: glass, bottlePrice: 30, winery: '', region: '', vintage: null }, ...over });
const st = (dishes: Dish[]): MenuState => ({
  schemaVersion: 1, identity: { name: 'T', logo: null, accent: '#fff' }, categories: cats, dishes, offers: [],
});
const ans = (over: Partial<PathAnswers> = {}): PathAnswers =>
  ({ hunger: 'tanta', allergens: [], diet: null, wine: 'niente', budget: null, ...over });

const base = (): Dish[] => [
  dish('a1', 'antipasto', 8), dish('p1', 'primo', 10), dish('s1', 'secondo', 15), dish('d1', 'dolce', 6),
];

describe('dishScore', () => {
  test('somma dei punti', () => {
    expect(dishScore(dish('x', 'primo', 1, { dailySpecial: true, pushed: true, pairing: { wineId: null, sideId: null, reason: '' } }))).toBe(6);
    expect(dishScore(dish('x', 'primo', 1))).toBe(0);
  });
});

describe('buildPath', () => {
  test('tanta: 4 portate in ordine', () => {
    const r = buildPath(st(base()), ans())!;
    expect(r.items.map(i => i.course)).toEqual(['antipasto', 'primo', 'secondo', 'dolce']);
    expect(r.total).toBe(39);
  });
  test('normale: antipasto, secondo, dolce; senza secondo usa il primo', () => {
    expect(buildPath(st(base()), ans({ hunger: 'normale' }))!.items.map(i => i.course)).toEqual(['antipasto', 'secondo', 'dolce']);
    const noSecondo = base().filter(d => d.id !== 's1');
    expect(buildPath(st(noSecondo), ans({ hunger: 'normale' }))!.items.map(i => i.course)).toEqual(['antipasto', 'primo', 'dolce']);
  });
  test('spuntino: un solo piatto tra primi e secondi, il migliore', () => {
    const d = [...base(), dish('s2', 'secondo', 20, { pushed: true })];
    const r = buildPath(st(d), ans({ hunger: 'spuntino' }))!;
    expect(r.items).toHaveLength(1);
    expect(r.items[0].dishId).toBe('s2');
  });
  test('esclude allergeni anche se piatto del giorno; null escluso', () => {
    const d = [...base(), dish('s2', 'secondo', 15, { dailySpecial: true, allergens: ['glutine'] }), dish('s3', 'secondo', 15, { allergens: null, pushed: true })];
    const r = buildPath(st(d), ans({ allergens: ['glutine'] }))!;
    expect(r.items.find(i => i.course === 'secondo')!.dishId).toBe('s1');
  });
  test('vegano esclude i solo vegetariani; vegetariano accetta vegani', () => {
    const d = [dish('s1', 'secondo', 10, { tags: ['vegetariano'] }), dish('s2', 'secondo', 12, { tags: ['vegano'] })];
    expect(buildPath(st(d), ans({ hunger: 'spuntino', diet: 'vegano' }))!.items[0].dishId).toBe('s2');
    expect(buildPath(st(d), ans({ hunger: 'spuntino', diet: 'vegetariano' }))!.items[0].dishId).toBe('s1');
  });
  test('piatto del giorno scelto a parità di condizioni', () => {
    const d = [...base(), dish('s0', 'secondo', 15, { dailySpecial: true })];
    const r = buildPath(st(d), ans())!;
    expect(r.items.find(i => i.course === 'secondo')!.dishId).toBe('s0');
    expect(r.items.find(i => i.course === 'secondo')!.reason).toBe('Piatto del giorno');
  });
  test('budget 30 rispettato quando possibile', () => {
    const d = [...base(), dish('s2', 'secondo', 40, { dailySpecial: true })];
    const r = buildPath(st(d), ans({ budget: 30, hunger: 'normale' }))!;
    expect(r.total).toBeLessThanOrEqual(30);
    expect(r.overBudget).toBe(false);
    expect(r.items.find(i => i.course === 'secondo')!.dishId).toBe('s1');
  });
  test('budget impossibile: più economica con overBudget', () => {
    const d = [...base(), dish('s2', 'secondo', 40)];
    const r = buildPath(st(d), ans({ budget: 30 }))!;
    expect(r.overBudget).toBe(true);
    expect(r.total).toBe(39);
  });
  test('vini: abbinato del tipo giusto, altrimenti del tipo scelto, niente', () => {
    const d = [...base().map(x => x.id === 's1' ? { ...x, pairing: { wineId: 'wr', sideId: null, reason: 'perfetto col rosso' } } : x),
      wine('wr', 'rosso', 7), wine('wb', 'bianco', 6), wine('wb2', 'bianco', 5, { pushed: true })];
    const s = st(d);
    expect(buildPath(s, ans({ wine: 'rosso' }))!.wineId).toBe('wr');
    expect(buildPath(s, ans({ wine: 'fai_tu' }))!.wineId).toBe('wr');
    expect(buildPath(s, ans({ wine: 'bianco' }))!.wineId).toBe('wb2');
    expect(buildPath(s, ans({ wine: 'niente' }))!.wineId).toBeNull();
    expect(buildPath(s, ans({ wine: 'bollicine' }))!.wineId).toBeNull();
    expect(buildPath(s, ans({ wine: 'rosso' }))!.total).toBe(39 + 7);
  });
  test('motivazione: il testo dell\'abbinamento solo se parla del vino scelto (o solo del contorno)', () => {
    const d = [
      ...base().map(x =>
        x.id === 's1' ? { ...x, pairing: { wineId: 'wr', sideId: null, reason: 'perfetto col rosso' } }
          : x.id === 'a1' ? { ...x, pairing: { wineId: 'wb', sideId: null, reason: 'un bianco sapido' } }
            : x.id === 'p1' ? { ...x, pairing: { wineId: null, sideId: 'c1', reason: 'con le patate' } }
              : x),
      wine('wr', 'rosso', 7), wine('wb', 'bianco', 6),
    ];
    const reasons = (wineChoice: PathAnswers['wine']) =>
      Object.fromEntries(buildPath(st(d), ans({ wine: wineChoice }))!.items.map(i => [i.dishId, i.reason]));
    const rosso = reasons('rosso');
    expect(rosso.s1).toBe('perfetto col rosso');
    expect(rosso.a1).toBe('desc a1');            // il Gavi non è nel percorso: niente testo sul bianco
    expect(rosso.p1).toBe('con le patate');      // abbinamento solo di contorno
    const niente = reasons('niente');
    expect(niente.s1).toBe('desc s1');
    expect(niente.a1).toBe('desc a1');
  });
  test('esauriti mai scelti; nessun candidato -> null', () => {
    const d = base().map(x => x.id === 's1' ? { ...x, available: false } : x);
    expect(buildPath(st(d), ans())!.items.map(i => i.dishId)).not.toContain('s1');
    expect(buildPath(st(d.map(x => ({ ...x, available: false }))), ans())).toBeNull();
  });
  test('avoid produce un percorso diverso', () => {
    const d = [...base(), dish('s2', 'secondo', 16)];
    const first = buildPath(st(d), ans())!;
    const second = buildPath(st(d), ans(), [pathSignature(first)])!;
    expect(pathSignature(second)).not.toBe(pathSignature(first));
  });
  test('se avoid copre tutte le combinazioni, lo ignora e restituisce il migliore', () => {
    const s = st(base());
    const first = buildPath(s, ans())!;
    const again = buildPath(s, ans(), [pathSignature(first)]);
    expect(again).not.toBeNull();
    expect(pathSignature(again!)).toBe(pathSignature(first));
  });
});

describe('swapItem', () => {
  test('cambia solo la portata indicata e ricalcola il totale', () => {
    const d = [...base(), dish('s2', 'secondo', 20)];
    const s = st(d);
    const a = ans();
    const p = buildPath(s, a)!;
    const q = swapItem(s, a, p, 'secondo');
    expect(q.items.map(i => i.dishId)).toEqual(['a1', 'p1', p.items[2].dishId === 's1' ? 's2' : 's1', 'd1']);
    expect(q.total).not.toBe(p.total);
    const back = swapItem(s, a, q, 'secondo');
    expect(pathSignature(back)).toBe(pathSignature(p));
  });
  test('un solo candidato: invariato', () => {
    const s = st(base());
    const p = buildPath(s, ans())!;
    expect(swapItem(s, ans(), p, 'primo')).toBe(p);
  });
});

describe('vino e allergeni esclusi (C1)', () => {
  const withWine = () => [
    ...base().map(d => (d.id === 's1' ? { ...d, pairing: { wineId: 'w1', sideId: null, reason: 'abbinato' } } : d)),
    wine('w1', 'rosso', 8, { allergens: ['solfiti'], pushed: true }),
    wine('w2', 'bianco', 7, { allergens: ['solfiti'] }),
  ];
  test('allergene solfiti escluso: nessun calice (né abbinato né di ripiego)', () => {
    const s = st(withWine());
    expect(buildPath(s, ans({ wine: 'fai_tu', allergens: ['solfiti'] }))!.wineId).toBeNull();
    expect(buildPath(s, ans({ wine: 'bianco', allergens: ['solfiti'] }))!.wineId).toBeNull();
  });
  test('allergene glutine: il calice resta', () => {
    expect(buildPath(st(withWine()), ans({ wine: 'fai_tu', allergens: ['glutine'] }))!.wineId).toBe('w1');
  });
  test('vino con allergeni non dichiarati escluso a chi esclude qualcosa', () => {
    const d = [...base(), wine('w3', 'rosso', 8, { allergens: null })];
    expect(buildPath(st(d), ans({ wine: 'rosso', allergens: ['uova'] }))!.wineId).toBeNull();
    expect(buildPath(st(d), ans({ wine: 'rosso' }))!.wineId).toBe('w3');
  });
  test('la dieta (vegano) non si applica ai vini', () => {
    const d = [dish('s1', 'secondo', 10, { tags: ['vegano'] }), wine('w1', 'rosso', 8, { allergens: ['solfiti'] })];
    expect(buildPath(st(d), ans({ hunger: 'spuntino', wine: 'rosso', diet: 'vegano' }))!.wineId).toBe('w1');
  });
  test('swapItem ricalcola il vino rispettando gli allergeni', () => {
    const d = [...withWine(), dish('s2', 'secondo', 15)];
    const s = st(d);
    const a = ans({ wine: 'fai_tu', allergens: ['solfiti'] });
    const p = buildPath(s, a)!;
    expect(swapItem(s, a, p, 'secondo').wineId).toBeNull();
  });
});

describe('swapItem con un piatto eliminato (C3)', () => {
  test('restituisce il percorso invariato invece di lanciare', () => {
    const d = [...base(), dish('s2', 'secondo', 20)];
    const s = st(d);
    const a = ans();
    const p = buildPath(s, a)!;
    const withoutAntipasto = st(d.filter(x => x.id !== 'a1').concat(dish('a2', 'antipasto', 9), dish('a3', 'antipasto', 9)));
    expect(() => swapItem(withoutAntipasto, a, p, 'secondo')).not.toThrow();
    expect(swapItem(withoutAntipasto, a, p, 'secondo')).toBe(p);
  });
});

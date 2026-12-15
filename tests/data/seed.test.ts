import { describe, expect, test } from 'vitest';
import { SEED, SEED_VERSION } from '../../src/data/seed';
import { NEXT_COURSE } from '../../src/domain/selectors';
import { validateDish } from '../../src/domain/validation';
import type { Dish } from '../../src/domain/types';

const courseOf = (d: Dish) => SEED.categories.find((c) => c.id === d.categoryId)!.course;
const inCourse = (course: string) => SEED.dishes.filter((d) => courseOf(d) === course);
const FOOD = ['antipasto', 'primo', 'secondo', 'contorno', 'dolce'];

describe('SEED Osteria del Borgo', () => {
  test('identità e categorie nell\'ordine previsto', () => {
    expect(SEED.schemaVersion).toBe(1);
    expect(SEED.identity).toMatchObject({ name: 'Osteria del Borgo', logo: null, accent: '#e3b873' });
    expect(SEED.identity.info?.phone).toBeTruthy();
    expect([...SEED.categories].sort((a, b) => a.order - b.order).map((c) => [c.name, c.course])).toEqual([
      ['Antipasti', 'antipasto'], ['Primi', 'primo'], ['Secondi', 'secondo'], ['Contorni', 'contorno'],
      ['Dolci', 'dolce'], ['Bibite', 'bibita'], ['Vini', 'vino'],
    ]);
    expect(SEED.categories.every((c) => !c.hidden)).toBe(true);
  });

  test('id univoci e categorie esistenti', () => {
    const ids = SEED.dishes.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of SEED.dishes) expect(SEED.categories.some((c) => c.id === d.categoryId), d.id).toBe(true);
  });

  test('ogni piatto è valido', () => {
    for (const d of SEED.dishes) expect(validateDish(d), d.name).toEqual([]);
  });

  test('5-7 piatti per ogni categoria di cibo', () => {
    for (const c of FOOD) {
      const n = inCourse(c).length;
      expect(n, c).toBeGreaterThanOrEqual(5);
      expect(n, c).toBeLessThanOrEqual(7);
    }
  });

  test('10-12 vini con tutti e tre i tipi rosso, bianco, bollicine', () => {
    const wines = inCourse('vino');
    expect(wines.length).toBeGreaterThanOrEqual(10);
    expect(wines.length).toBeLessThanOrEqual(12);
    const types = new Set(wines.map((w) => w.wine!.type));
    for (const t of ['rosso', 'bianco', 'bollicine']) expect(types.has(t as never), t).toBe(true);
    for (const w of wines) {
      expect(w.price).toBeNull();
      expect(w.wine!.glassPrice !== null || w.wine!.bottlePrice !== null, w.name).toBe(true);
      expect(w.wine!.winery && w.wine!.region, w.name).toBeTruthy();
      expect(w.allergens, w.name).toContain('solfiti');
    }
  });

  test('i non-vini non hanno WineInfo e hanno un prezzo', () => {
    for (const d of SEED.dishes.filter((x) => courseOf(x) !== 'vino')) {
      expect(d.wine, d.name).toBeNull();
      expect(typeof d.price, d.name).toBe('number');
    }
  });

  test('4-5 bibite e 1-2 offerte attive', () => {
    const n = inCourse('bibita').length;
    expect(n).toBeGreaterThanOrEqual(4);
    expect(n).toBeLessThanOrEqual(5);
    const active = SEED.offers.filter((o) => o.active).length;
    expect(active).toBeGreaterThanOrEqual(1);
    expect(active).toBeLessThanOrEqual(2);
    expect(SEED.offers.some((o) => o.title.includes('degustazione') && o.price === 55)).toBe(true);
  });

  test('ogni antipasto, primo e secondo ha il piatto successivo abbinato; i dolci restano a sé', () => {
    for (const d of SEED.dishes) {
      const c = courseOf(d);
      if (NEXT_COURSE[c]) expect(d.pairing?.sideId, d.id).toBeTruthy();
      if (c === 'dolce' || c === 'contorno') expect(d.pairing?.sideId ?? null, d.id).toBeNull();
    }
  });

  test('ogni piatto (bibite escluse), dolci e contorni compresi, ha un vino abbinato', () => {
    for (const d of SEED.dishes) {
      const c = courseOf(d);
      if (c === 'vino' || c === 'bibita') continue;
      expect(d.pairing?.wineId, d.id).toBeTruthy();
    }
  });

  test('i vini alternativi sono vini esistenti e diversi dal principale', () => {
    for (const d of SEED.dishes) {
      for (const id of d.pairing?.altWineIds ?? []) {
        expect(SEED.dishes.find((x) => x.id === id)?.wine, `${d.id} -> ${id}`).toBeTruthy();
        expect(id, d.id).not.toBe(d.pairing!.wineId);
        expect(d.pairing!.winesReason?.length ?? 0, `${d.id} winesReason`).toBeGreaterThan(10);
      }
    }
  });

  test('abbinamenti puntano a piatti esistenti del tipo giusto', () => {
    let count = 0;
    for (const d of SEED.dishes) {
      if (!d.pairing) continue;
      count++;
      expect(d.pairing.reason.length, d.name).toBeGreaterThan(10);
      if (d.pairing.wineId) {
        const w = SEED.dishes.find((x) => x.id === d.pairing!.wineId);
        expect(w?.wine, `${d.id} -> ${d.pairing.wineId}`).toBeTruthy();
      }
      if (d.pairing.sideId) {
        const s = SEED.dishes.find((x) => x.id === d.pairing!.sideId);
        // La catena del pasto: antipasto→primo, primo→secondo, secondo→contorno.
        expect(s && courseOf(s), `${d.id} -> ${d.pairing.sideId}`).toBe(NEXT_COURSE[courseOf(d)!]);
      }
    }
    expect(count).toBeGreaterThanOrEqual(10);
  });

  test('almeno 3 piatti con video e ogni piatto con almeno una immagine', () => {
    expect(SEED.dishes.filter((d) => d.media.some((m) => m.kind === 'video')).length).toBeGreaterThanOrEqual(3);
    for (const d of SEED.dishes) {
      expect(d.media.some((m) => m.kind === 'image'), d.name).toBe(true);
      const v = d.media.findIndex((m) => m.kind === 'video');
      if (v !== -1) expect(v, `${d.name}: il video va per primo`).toBe(0);
      for (const m of d.media) expect(m.src, d.name).toMatch(/^https:\/\//);
    }
  });

  test('esattamente un piatto del giorno e almeno 4 piatti spinti, tutti disponibili', () => {
    const daily = SEED.dishes.filter((d) => d.dailySpecial);
    expect(daily).toHaveLength(1);
    expect(daily[0].available).toBe(true);
    const pushed = SEED.dishes.filter((d) => d.pushed);
    expect(pushed.length).toBeGreaterThanOrEqual(4);
    expect(pushed.every((d) => d.available)).toBe(true);
  });

  test('materiale per il percorso guidato: senza glutine e vegetariani', () => {
    for (const c of FOOD) {
      const gf = inCourse(c).filter((d) => !d.allergens!.includes('glutine'));
      expect(gf.length, `senza glutine in ${c}`).toBeGreaterThanOrEqual(2);
    }
    const veg = SEED.dishes.filter(
      (d) => ['antipasto', 'primo', 'secondo'].includes(courseOf(d)) && d.tags.includes('vegetariano'),
    );
    expect(veg.length).toBeGreaterThanOrEqual(2);
  });

  test('allergeni coerenti: tiramisù, pasta fresca e tag vegani', () => {
    const tiramisu = SEED.dishes.find((d) => d.id === 'd-tiramisu')!;
    expect(tiramisu.allergens).toEqual(expect.arrayContaining(['glutine', 'uova', 'latte']));
    for (const d of SEED.dishes.filter((x) => x.tags.includes('vegano'))) {
      expect(d.tags, d.name).toContain('vegetariano');
      expect(d.allergens, d.name).not.toContain('latte');
      expect(d.allergens, d.name).not.toContain('uova');
    }
  });

  test('offerte puntano a piatti esistenti', () => {
    for (const o of SEED.offers) {
      expect(o.dishIds.length, o.title).toBeGreaterThan(0);
      for (const id of o.dishIds) expect(SEED.dishes.some((d) => d.id === id), `${o.id} -> ${id}`).toBe(true);
    }
  });

  test('versione dei dati di esempio dichiarata nel SEED', () => {
    expect(SEED.seedVersion).toBe(SEED_VERSION);
    expect(SEED_VERSION).toBeGreaterThanOrEqual(2);
  });

  test('allergeni credibili rispetto al testo (nome e descrizioni, vini esclusi: lì sono profumi)', () => {
    const rules: [RegExp, string][] = [
      [/\bburr|\bpanna\b|\blatte\b/, 'latte'],
      [/\buov[ao]\b|\btuorl/, 'uova'],
      [/nocciol|mandorl|pistacch/, 'frutta_guscio'],
      [/\baceto\b/, 'solfiti'],
    ];
    for (const d of SEED.dishes.filter((x) => courseOf(x) !== 'vino')) {
      const text = `${d.name} ${d.shortDescription} ${d.longDescription}`.toLowerCase();
      for (const [re, allergen] of rules) {
        if (re.test(text)) expect(d.allergens, `${d.name}: ${re} → ${allergen}`).toContain(allergen);
      }
    }
  });

  test('testi coerenti: niente "Piatto del giorno" nelle descrizioni, breve e lunga concordi', () => {
    for (const d of SEED.dishes) expect(d.longDescription, d.name).not.toMatch(/piatto del giorno/i);
    const byId = (id: string) => SEED.dishes.find((d) => d.id === id)!;
    expect(byId('d-brasato').shortDescription).toMatch(/Guancia/);
    expect(byId('d-brasato').longDescription).toMatch(/Guancia/);
    expect(byId('d-insalata-ceci').longDescription).toMatch(/germogli/);
  });

  test('il tiramisù è abbinato a un vino dolce', () => {
    const t = SEED.dishes.find((d) => d.id === 'd-tiramisu')!;
    const w = SEED.dishes.find((d) => d.id === t.pairing!.wineId)!;
    expect(w.wine!.type).toBe('dolce');
    expect(w.wine!.glassPrice).not.toBeNull();
    expect(w.wine!.bottlePrice).not.toBeNull();
  });

  test('il testo delle offerte nomina i loro piatti', () => {
    const pranzo = SEED.offers.find((o) => o.id === 'o-pranzo')!;
    expect(pranzo.description).not.toMatch(/a scelta/);
    expect(pranzo.description.toLowerCase()).toContain('carbonara');
  });
});

import { describe, expect, test, vi } from 'vitest';
import { FALLBACK_TEXT, answerQuestion } from '../../src/assistant/freeQuestion';
import { ALLERGEN_DISCLAIMER } from '../../src/domain/allergens';
import { dishPrice } from '../../src/domain/format';
import type { Category, Course, Dish, MenuState, WineInfo } from '../../src/domain/types';

// Questi test verificano l'avvertenza sugli allergeni: la accendono, perché nell'app è spenta (SHOW_ALLERGEN_DISCLAIMER).
vi.mock('../../src/domain/allergens', async (importOriginal) => {
  const m = await importOriginal<typeof import('../../src/domain/allergens')>();
  return { ...m, SHOW_ALLERGEN_DISCLAIMER: true, disclaimerTail: () => ` ${m.ALLERGEN_DISCLAIMER}.` };
});


const courses: Course[] = ['antipasto', 'primo', 'secondo', 'dolce', 'vino'];
const cats: Category[] = [
  ...courses.map((c, i) => ({ id: `c-${c}`, name: c, course: c, order: i, hidden: false })),
  { id: 'c-nascosta', name: 'nascosta', course: 'secondo' as Course, order: 9, hidden: true },
];
const dish = (id: string, name: string, course: string, price: number, over: Partial<Dish> = {}): Dish => ({
  id, categoryId: `c-${course}`, name, shortDescription: '', longDescription: '', price,
  media: [], allergens: [], tags: [], available: true, pushed: false, dailySpecial: false, order: 0,
  pairing: null, wine: null, ...over,
});
const wine = (id: string, name: string, type: WineInfo['type'], glass: number | null, bottle: number | null): Dish =>
  dish(id, name, 'vino', 0, { price: null, wine: { type, glassPrice: glass, bottlePrice: bottle, winery: '', region: '', vintage: null } });

const dishes: Dish[] = [
  dish('tagliolini', 'Tagliolini al tartufo nero', 'primo', 18, { allergens: ['glutine', 'uova'], longDescription: 'Pasta fresca con tartufo nero', pushed: true }),
  dish('risotto', 'Risotto ai funghi', 'primo', 14, { allergens: ['latte'] }),
  dish('scoglio', 'Pasta allo scoglio', 'primo', 21, { allergens: ['glutine', 'uova'] }),
  dish('riso', 'Riso allo zafferano', 'primo', 12, { allergens: [] }),
  dish('insalata', 'Insalata di mare', 'antipasto', 13, { allergens: ['molluschi', 'crostacei'] }),
  dish('caprese', 'Caprese', 'antipasto', 9, { allergens: ['latte'] }),
  dish('branzino', 'Branzino al forno', 'secondo', 22, { allergens: ['pesce'] }),
  dish('tagliata', 'Tagliata di manzo', 'secondo', 20, { allergens: [], tags: ['piccante'] }),
  dish('fritto', 'Fritto misto', 'secondo', 19, { allergens: ['glutine', 'pesce'], dailySpecial: true }),
  dish('panna', 'Panna cotta', 'dolce', 6, { allergens: ['latte'] }),
  dish('sorbetto', 'Sorbetto al limone', 'dolce', 5, { allergens: [], tags: ['vegetariano'] }),
  dish('tiramisu', 'Tiramisù', 'dolce', 6, { allergens: ['glutine', 'uova', 'latte'], available: false, longDescription: 'Con crema al tartufo' }),
  dish('nascosto', 'Piatto nascosto', 'nascosta', 10, { allergens: [] }),
  dish('ignoto', 'Crema segreta', 'primo', 11, { allergens: null }),
  wine('chianti', 'Chianti', 'rosso', 7, 30),
  wine('barolo', 'Barolo', 'rosso', null, 60),
  wine('nero', "Nero d'Avola", 'rosso', null, 38),
  wine('verm', 'Vermentino', 'bianco', 6, 25),
];
const state: MenuState = { schemaVersion: 1, identity: { name: 'T', logo: null, accent: '#fff' }, categories: cats, dishes, offers: [] };
const byId = (id: string) => dishes.find(d => d.id === id)!;

describe('answerQuestion', () => {
  test('senza glutine: solo piatti senza glutine, al massimo 3', () => {
    const a = answerQuestion(state, 'cosa avete senza glutine?');
    expect(a.kind).toBe('answer');
    expect(a.text).toBe(`Senza glutine ti consiglio questi: ${ALLERGEN_DISCLAIMER}.`);
    expect(a.dishIds.length).toBeGreaterThan(0);
    expect(a.dishIds.length).toBeLessThanOrEqual(3);
    for (const id of a.dishIds) {
      const d = byId(id);
      expect(d.allergens).not.toBeNull();
      expect(d.allergens).not.toContain('glutine');
      expect(d.available).toBe(true);
      expect(d.categoryId).not.toBe('c-nascosta');
    }
  });

  test('un rosso sotto i 40 euro: solo vini rossi con prezzo <= 40', () => {
    const a = answerQuestion(state, 'un rosso sotto i 40 euro');
    expect(a.dishIds.sort()).toEqual(['chianti', 'nero']);
    for (const id of a.dishIds) {
      expect(byId(id).wine?.type).toBe('rosso');
      expect(dishPrice(byId(id))!).toBeLessThanOrEqual(40);
    }
    expect(a.text).toContain('rosso');
    expect(a.text.endsWith(':')).toBe(true);
  });

  test('solo prezzo: frase con importo formattato', () => {
    const a = answerQuestion(state, 'qualcosa sotto i 5 euro');
    expect(a.text).toBe('Sotto i 5 €:');
    expect(a.dishIds).toEqual(['sorbetto']);
    expect(answerQuestion(state, 'massimo 12,50').text).toBe('Sotto i 12,50 €:');
  });

  test('allergeni di un piatto: elenco e disclaimer', () => {
    const a = answerQuestion(state, "c'è glutine nei tagliolini?");
    expect(a.kind).toBe('answer');
    expect(a.dishIds).toEqual(['tagliolini']);
    expect(a.text).toContain('contiene');
    expect(a.text).toContain('Glutine');
    expect(a.text).toContain('Uova');
    expect(a.text.endsWith(`${ALLERGEN_DISCLAIMER}.`)).toBe(true);
  });

  test('piatto senza allergeni dichiarati', () => {
    const a = answerQuestion(state, 'il sorbetto ha lattosio?');
    expect(a.text).toBe(`Sorbetto al limone non contiene allergeni dichiarati. ${ALLERGEN_DISCLAIMER}.`);
  });

  test('allergeni non dichiarati: nessuna deduzione', () => {
    const a = answerQuestion(state, 'la crema segreta ha glutine?');
    expect(a.dishIds).toEqual(['ignoto']);
    expect(a.text).not.toContain('non contiene');
    expect(a.text).toContain(ALLERGEN_DISCLAIMER);
  });

  test('piatto esaurito o nascosto: mai citato', () => {
    const a = answerQuestion(state, 'il tiramisu ha uova?');
    expect(a.dishIds).not.toContain('tiramisu');
    for (const q of ['qualcosa di dolce', 'cosa avete senza glutine', 'consigliami qualcosa', 'qualcosa al tartufo', 'un secondo']) {
      const ids = answerQuestion(state, q).dishIds;
      expect(ids).not.toContain('tiramisu');
      expect(ids).not.toContain('nascosto');
    }
  });

  test('ingredienti: trova il tartufo nella descrizione', () => {
    const a = answerQuestion(state, 'qualcosa al tartufo');
    expect(a.dishIds).toEqual(['tagliolini']);
  });

  test('consiglio generico include il piatto del giorno', () => {
    const a = answerQuestion(state, 'consigliami qualcosa');
    expect(a.kind).toBe('answer');
    expect(a.dishIds[0]).toBe('fritto');
    expect(a.dishIds).toContain('tagliolini');
  });

  test('portata e tag si combinano', () => {
    expect(answerQuestion(state, 'un secondo piccante').dishIds).toEqual(['tagliata']);
    const fish = answerQuestion(state, 'del pesce').dishIds;
    expect(fish).toHaveLength(3);
    expect(fish.every(id => ['branzino', 'fritto', 'insalata', 'scoglio'].includes(id))).toBe(true);
  });

  test('nessun risultato: messaggio gentile', () => {
    const a = answerQuestion(state, 'avete qualcosa di vegano?');
    expect(a).toEqual({ kind: 'answer', text: 'Al momento non ho nulla che corrisponda, ma chiedi pure allo staff.', dishIds: [] });
  });

  test('ingrediente presente solo in un piatto esaurito: nessun risultato', () => {
    const a = answerQuestion(state, 'qualcosa con la crema');
    expect(a.dishIds).not.toContain('tiramisu');
  });

  test('fuori tema: fallback', () => {
    expect(answerQuestion(state, 'ciao come va')).toEqual({ kind: 'fallback', text: FALLBACK_TEXT, dishIds: [] });
    expect(answerQuestion(state, '   ').kind).toBe('fallback');
  });

  test('preposizioni condivise nel nome non bastano per nominare un piatto', () => {
    const a = answerQuestion(state, "c'è glutine nella pasta allo scoglio?");
    expect(a.dishIds).toEqual(['scoglio']);
    expect(a.text).toContain('Pasta allo scoglio contiene');
  });

  test('un dolce senza uova: esclusione, non ingrediente', () => {
    const a = answerQuestion(state, 'un dolce senza uova');
    expect(a.text).toBe(`Senza uova ti consiglio questi: ${ALLERGEN_DISCLAIMER}.`);
    expect(a.dishIds.sort()).toEqual(['panna', 'sorbetto']);
  });

  test('senza frutta a guscio: esclude anche gli allergeni non dichiarati', () => {
    const a = answerQuestion(state, 'cosa avete senza frutta a guscio');
    expect(a.text).toBe(`Senza frutta a guscio ti consiglio questi: ${ALLERGEN_DISCLAIMER}.`);
    expect(a.dishIds).not.toContain('ignoto');
    for (const id of a.dishIds) expect(byId(id).allergens).not.toBeNull();
  });

  test('allergia dichiarata senza piatto: risposta prudente, nessun consiglio', () => {
    for (const q of ['sono allergico alle noci', 'ho allergia al pesce', 'senza dubbio uova']) {
      const a = answerQuestion(state, q);
      expect(a.kind).toBe('answer');
      expect(a.dishIds).toEqual([]);
      expect(a.text).toContain('personale');
      expect(a.text.endsWith(`${ALLERGEN_DISCLAIMER}.`)).toBe(true);
    }
  });

  test('senza A e B: esclude tutti gli allergeni elencati', () => {
    const a = answerQuestion(state, 'senza latte e uova');
    expect(a.dishIds.length).toBeGreaterThan(0);
    for (const id of a.dishIds) {
      expect(byId(id).allergens).not.toBeNull();
      expect(byId(id).allergens).not.toContain('latte');
      expect(byId(id).allergens).not.toContain('uova');
    }
    const b = answerQuestion(state, 'senza glutine e uova');
    expect(b.dishIds.length).toBeGreaterThan(0);
    for (const id of b.dishIds) {
      expect(byId(id).allergens).not.toContain('glutine');
      expect(byId(id).allergens).not.toContain('uova');
    }
  });

  test('allergene non gestito insieme ad altri vincoli: risposta prudente', () => {
    const a = answerQuestion(state, 'sono celiaco e allergico alle noci');
    expect(a.dishIds).toEqual([]);
    expect(a.text).toContain('personale');
    expect(a.text.endsWith(`${ALLERGEN_DISCLAIMER}.`)).toBe(true);
  });

  test('pesce come allergene: risposta prudente; nelle liste "senza" è esclusione', () => {
    const a = answerQuestion(state, 'sono celiaco e allergico al pesce');
    expect(a.dishIds).toEqual([]);
    expect(a.text.endsWith(`${ALLERGEN_DISCLAIMER}.`)).toBe(true);
    const b = answerQuestion(state, 'senza glutine e pesce');
    expect(b.dishIds.length).toBeGreaterThan(0);
    for (const id of b.dishIds) {
      expect(byId(id).allergens).not.toBeNull();
      expect(byId(id).allergens).not.toContain('glutine');
      expect(byId(id).allergens).not.toContain('pesce');
    }
    expect(answerQuestion(state, 'avete qualcosa di pesce?').dishIds.length).toBeGreaterThan(0);
    expect(answerQuestion(state, 'un secondo di pesce').dishIds).toContain('branzino');
  });
});

describe('vino con una portata come contesto', () => {
  // Abbinamenti: la tagliata (secondo di carne) con il Nero d'Avola, il branzino con il Vermentino.
  const paired: MenuState = {
    ...state,
    dishes: dishes.map(d =>
      d.id === 'tagliata' ? { ...d, pairing: { wineId: 'nero', sideId: null, reason: '' } }
        : d.id === 'branzino' ? { ...d, pairing: { wineId: 'verm', sideId: null, reason: '' } }
          : d),
  };

  test('"un rosso per la carne": vini rossi, prima quello abbinato ai secondi', () => {
    const a = answerQuestion(paired, 'un rosso per la carne');
    expect(a.kind).toBe('answer');
    expect(a.text).toBe('Per la carne, un rosso:');
    expect(a.dishIds.length).toBeGreaterThan(0);
    expect(a.dishIds[0]).toBe('nero');
    for (const id of a.dishIds) expect(byId(id).wine?.type).toBe('rosso');
  });

  test('"che vino con il pesce?": il vino abbinato al pesce', () => {
    const a = answerQuestion(paired, 'che vino con il pesce?');
    expect(a.text).toBe('Per il pesce, un buon calice:');
    // Nessun colore chiesto: solo i vini abbinati dal ristoratore, non i rossi a caso.
    expect(a.dishIds).toEqual(['verm']);
  });

  test('"un rosso con i primi" e prezzo: la portata non filtra i vini', () => {
    const a = answerQuestion(paired, 'un rosso con i primi sotto i 40 euro');
    expect(a.text).toBe('Con i primi, un rosso sotto i 40 €:');
    expect(a.dishIds.sort()).toEqual(['chianti', 'nero']);
  });

  test('con discorso di allergia il pesce resta allergene: risposta prudente', () => {
    const a = answerQuestion(paired, 'ho allergia al pesce, che vino rosso mi consigli?');
    expect(a.dishIds).toEqual([]);
    expect(a.text).toContain(ALLERGEN_DISCLAIMER);
  });
});

describe('avvertenza allergeni sulle esigenze (C2)', () => {
  const tail = ` ${ALLERGEN_DISCLAIMER}.`;
  test.each([
    'cosa avete senza glutine?',
    'sono celiaco',
    'qualcosa senza lattosio',
    'un primo senza uova',
    'senza frutta a guscio',
  ])('«%s» porta l\'avvertenza', q => {
    expect(answerQuestion(state, q).text.endsWith(tail)).toBe(true);
  });
  test('anche il testo "nessuna corrispondenza" porta l\'avvertenza', () => {
    const a = answerQuestion(state, 'un dolce senza latte sotto i 2 euro');
    expect(a.dishIds).toEqual([]);
    expect(a.text.endsWith(tail)).toBe(true);
  });
  test('senza esigenze nessuna avvertenza', () => {
    expect(answerQuestion(state, 'un rosso sotto i 40 euro').text).not.toContain(ALLERGEN_DISCLAIMER);
  });
});

describe('terra e mare, più portate insieme', () => {
  const sea = new Set(['scoglio', 'insalata', 'branzino', 'fritto']);
  const ids = (q: string) => answerQuestion(state, q).dishIds;
  const courseOf = (id: string) => cats.find(c => c.id === dishes.find(d => d.id === id)!.categoryId)!.course;

  test('"un primo e un secondo di terra": un piatto per portata, in ordine di pasto, nessuno di mare', () => {
    const a = answerQuestion(state, 'vorrei un primo e un secondo di terra');
    expect(a.text).toBe('Ecco un primo e un secondo di terra:');
    expect(a.dishIds.map(courseOf)).toEqual(['primo', 'secondo']);
    expect(a.dishIds.some(id => sea.has(id))).toBe(false);
    expect(a.dishIds).toEqual(['tagliolini', 'tagliata']);
  });

  test('e viceversa: di mare e di pesce', () => {
    for (const q of ['vorrei un primo e un secondo di mare', 'un primo ed un secondo di pesce']) {
      const a = answerQuestion(state, q);
      expect(a.dishIds.map(courseOf)).toEqual(['primo', 'secondo']);
      expect(a.dishIds.every(id => sea.has(id))).toBe(true);
    }
    expect(answerQuestion(state, 'un primo ed un secondo di pesce').text).toBe('Ecco un primo e un secondo di pesce:');
  });

  test('antipasto, primo e secondo insieme', () => {
    const a = answerQuestion(state, 'un antipasto, un primo e un secondo di terra');
    expect(a.dishIds.map(courseOf)).toEqual(['antipasto', 'primo', 'secondo']);
    expect(a.dishIds.some(id => sea.has(id))).toBe(false);
  });

  test('una sola portata: più scelte, sempre dell\'origine chiesta', () => {
    expect(ids('un primo di mare')).toEqual(['scoglio']);
    expect(ids('un secondo di terra')).toEqual(['tagliata']);
    expect(ids('un secondo di carne')).toEqual(['tagliata']);
  });

  test('solo "di terra" / "di mare": solo antipasti, primi e secondi (niente dolci né vini)', () => {
    for (const q of ['qualcosa di terra', 'qualcosa di mare']) {
      const a = answerQuestion(state, q);
      expect(a.dishIds.length).toBeGreaterThan(0);
      expect(a.dishIds.every(id => ['antipasto', 'primo', 'secondo'].includes(courseOf(id)))).toBe(true);
      expect(a.dishIds.every(id => sea.has(id) === q.endsWith('mare'))).toBe(true);
    }
  });

  test('"di terra e di mare" non filtra', () => {
    const got = ids('un secondo di terra e di mare');
    expect(got).toContain('fritto');
    expect(got).toContain('tagliata');
    expect(ids('un secondo di terra')).not.toContain('fritto');
  });

  test('terra e mare non riguardano il dolce: "un secondo di mare e un dolce"', () => {
    const a = answerQuestion(state, 'un dolce e un secondo di mare');
    expect(a.text).toBe('Ecco un secondo di mare e un dolce:');
    expect(a.dishIds.map(courseOf)).toEqual(['secondo', 'dolce']);
    expect(sea.has(a.dishIds[0])).toBe(true);
  });

  test('se una portata non ha nulla, lo dice e propone le altre; allergeni sempre rispettati', () => {
    const a = answerQuestion(state, 'un primo e un secondo di mare senza uova');
    expect(a.text).toContain('Per i primi non ho nulla che corrisponda.');
    expect(a.dishIds.map(courseOf)).toEqual(['secondo']);
    expect(a.text.endsWith(`${ALLERGEN_DISCLAIMER}.`)).toBe(true);
    const none = answerQuestion(state, 'un primo e un secondo di mare senza pesce e senza uova');
    expect(none.dishIds).toEqual([]);
  });

  test('esigenze insieme: senza glutine e di terra', () => {
    const a = answerQuestion(state, 'un primo e un secondo di terra senza glutine');
    expect(a.dishIds.map(courseOf)).toEqual(['primo', 'secondo']);
    expect(a.dishIds.every(id => !(dishes.find(d => d.id === id)!.allergens ?? []).includes('glutine'))).toBe(true);
    expect(a.dishIds.some(id => sea.has(id))).toBe(false);
    expect(a.text.startsWith('Ecco un primo e un secondo di terra, senza glutine:')).toBe(true);
  });

  test('vino per il mare o per la terra: solo vini abbinati a quel tipo di piatto', () => {
    expect(answerQuestion(state, 'un bianco per il mare').text).toContain('Per il pesce');
    expect(answerQuestion(state, 'un rosso per i piatti di terra').text).toContain('Per i piatti di terra');
  });

  test('un piatto esaurito o nascosto non viene mai proposto', () => {
    const got = ids('un primo e un secondo di terra');
    expect(got).not.toContain('tiramisu');
    expect(got).not.toContain('nascosto');
  });
});

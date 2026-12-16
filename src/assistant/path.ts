import { DEFAULT_PUSHED_LABEL, dishPrice } from '../domain/format';
import { courseOf as dishCourse, dishById, isOffered, isSeafood, NEXT_COURSE, recommendable, sideFor, wineFor } from '../domain/selectors';
import type { AllergenId, Course, Dish, MenuState, WineType, Filters } from '../domain/types';

export interface PathAnswers {
  hunger: 'spuntino' | 'normale' | 'tanta';
  allergens: AllergenId[];                 // esclusione rigida
  diet: 'vegetariano' | 'vegano' | null;
  wine: 'rosso' | 'bianco' | 'bollicine' | 'fai_tu' | 'niente';
  budget: 30 | 50 | null;                  // a persona
}
export interface PathItem { course: Course; dishId: string; reason: string }
export interface PathResult { items: PathItem[]; wineId: string | null; total: number; overBudget: boolean }

export function dishScore(d: Dish): number {
  return (d.dailySpecial ? 3 : 0) + (d.pushed ? 2 : 0) + (d.pairing ? 1 : 0);
}

const price = (d: Dish) => dishPrice(d) ?? 0;
const byScoreThenId = (a: Dish, b: Dish) => dishScore(b) - dishScore(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function courseOf(s: MenuState, d: Dish): Course {
  return s.categories.find(c => c.id === d.categoryId)?.course ?? 'primo';
}

/**
 * Il piatto (o il vino) rispetta allergie ed esigenze del cliente? Esclusione rigida degli
 * allergeni anche per i vini; allergeni non dichiarati: per prudenza mai proposti a chi ne esclude.
 * La dieta (vegetariano/vegano) non si applica ai vini, che non hanno tag di dieta.
 */
export function respectsNeeds(d: Dish, a: Pick<PathAnswers, 'allergens' | 'diet'>): boolean {
  if (a.allergens.length > 0 && (d.allergens === null || a.allergens.some(x => d.allergens!.includes(x)))) return false;
  if (d.wine !== null) return true;
  if (a.diet === 'vegano') return d.tags.includes('vegano');
  if (a.diet === 'vegetariano') return d.tags.includes('vegetariano') || d.tags.includes('vegano');
  return true;
}

/**
 * Il piatto da proporre dopo `d` con i filtri accesi: quello abbinato se va bene; se i filtri lo escludono,
 * un altro della stessa portata che li rispetta (stesso "mondo", mare con mare, quando c'è).
 */
export function safeSideFor(s: MenuState, d: Dish, f: Filters): Dish | null {
  const safe = recommendable(s, f);
  const paired = sideFor(safe, d);
  if (paired) return paired;
  const excluded = sideFor(s, d);
  if (!excluded) return null;
  const course = dishCourse(s, excluded) ?? NEXT_COURSE[dishCourse(s, d)!];
  const ranked = safe.dishes
    .filter(x => x.id !== d.id && isOffered(safe, x) && dishCourse(safe, x) === course)
    .sort(byScoreThenId);
  return ranked.find(x => isSeafood(x) === isSeafood(d)) ?? ranked[0] ?? null;
}

function eligible(s: MenuState, a: PathAnswers, courses: Course[]): Dish[] {
  return s.dishes
    .filter(d => isOffered(s, d) && courses.includes(courseOf(s, d)) && respectsNeeds(d, a))
    .sort(byScoreThenId);
}

/** Slot del percorso (solo quelli con candidati), nell'ordine delle portate. */
function buildSlots(s: MenuState, a: PathAnswers): Dish[][] {
  let slots: Dish[][];
  if (a.hunger === 'spuntino') {
    slots = [eligible(s, a, ['primo', 'secondo'])];
  } else if (a.hunger === 'normale') {
    const secondo = eligible(s, a, ['secondo']);
    slots = [eligible(s, a, ['antipasto']), secondo.length ? secondo : eligible(s, a, ['primo']), eligible(s, a, ['dolce'])];
  } else {
    slots = (['antipasto', 'primo', 'secondo', 'dolce'] as Course[]).map(c => eligible(s, a, [c]));
  }
  return slots.filter(c => c.length > 0);
}

function mainDish(s: MenuState, dishes: Dish[]): Dish {
  return dishes.find(d => courseOf(s, d) === 'secondo') ?? dishes.find(d => courseOf(s, d) === 'primo') ?? dishes[0];
}

function pickWine(s: MenuState, a: PathAnswers, main: Dish): Dish | null {
  if (a.wine === 'niente') return null;
  const ofType = (w: Dish) => a.wine === 'fai_tu' || w.wine?.type === (a.wine as WineType);
  const wines = s.dishes
    .filter(w => w.wine !== null && isOffered(s, w) && courseOf(s, w) === 'vino' && ofType(w) && respectsNeeds(w, a))
    .sort((x, y) => x.order - y.order);
  const paired = wineFor(s, main);
  if (paired && paired.wine && ofType(paired) && respectsNeeds(paired, a)) return paired;
  return wines.find(w => w.pushed) ?? wines[0] ?? null;
}

/**
 * Motivazione della riga. Il testo dell'abbinamento parla del suo vino: lo si usa solo se quel
 * vino è proprio il calice del percorso, o se l'abbinamento riguarda solo il contorno.
 */
function reasonFor(s: MenuState, d: Dish, wineId: string | null): string {
  if (d.dailySpecial) return 'Piatto del giorno';
  if (d.pushed) return s.identity.pushedLabel?.trim() || DEFAULT_PUSHED_LABEL;
  const p = d.pairing;
  if (p && p.reason.trim() !== '' && (p.wineId === null || p.wineId === wineId)) return p.reason;
  return d.shortDescription;
}

function compose(s: MenuState, a: PathAnswers, dishes: Dish[]): PathResult {
  const wine = pickWine(s, a, mainDish(s, dishes));
  const total = dishes.reduce((t, d) => t + price(d), 0) + (wine ? price(wine) : 0);
  return {
    items: dishes.map(d => ({ course: courseOf(s, d), dishId: d.id, reason: reasonFor(s, d, wine ? wine.id : null) })),
    wineId: wine ? wine.id : null,
    total,
    overBudget: a.budget !== null && total > a.budget,
  };
}

export function pathSignature(p: PathResult): string {
  return p.items.map(i => i.dishId).join('|') + '+' + (p.wineId ?? '');
}

export function buildPath(s: MenuState, a: PathAnswers, avoid: string[] = []): PathResult | null {
  const slots = buildSlots(s, a);
  if (slots.length === 0) return null;
  // Se ogni combinazione valida è già stata mostrata, si ricomincia ignorando `avoid`.
  return search(s, a, slots, avoid) ?? search(s, a, slots, []);
}

function search(s: MenuState, a: PathAnswers, slots: Dish[][], avoid: string[]): PathResult | null {

  interface Combo { dishes: Dish[]; result: PathResult; score: number; ids: string }
  let best: Combo | null = null;
  let cheapest: Combo | null = null;
  // Confronto: punteggio alto, poi totale basso, poi id (stabile).
  const better = (x: Combo, y: Combo) =>
    x.score !== y.score ? x.score > y.score
      : x.result.total !== y.result.total ? x.result.total < y.result.total
        : x.ids < y.ids;
  const cheaper = (x: Combo, y: Combo) =>
    x.result.total !== y.result.total ? x.result.total < y.result.total
      : x.score !== y.score ? x.score > y.score
        : x.ids < y.ids;

  const walk = (i: number, chosen: Dish[]) => {
    if (i === slots.length) {
      const result = compose(s, a, chosen);
      if (avoid.includes(pathSignature(result))) return;
      const combo: Combo = { dishes: chosen, result, score: chosen.reduce((t, d) => t + dishScore(d), 0), ids: chosen.map(d => d.id).join('|') };
      if (!cheapest || cheaper(combo, cheapest)) cheapest = combo;
      if (!result.overBudget && (!best || better(combo, best))) best = combo;
      return;
    }
    for (const d of slots[i]) walk(i + 1, [...chosen, d]);
  };
  walk(0, []);

  const pick = (best ?? cheapest) as Combo | null;
  return pick ? pick.result : null;
}

export function swapItem(s: MenuState, a: PathAnswers, current: PathResult, course: Course): PathResult {
  const index = current.items.findIndex(i => i.course === course);
  const slots = buildSlots(s, a);
  if (index < 0 || index >= slots.length) return current;
  const candidates = slots[index];
  if (candidates.length < 2) return current;
  const currentId = current.items[index].dishId;
  const pos = candidates.findIndex(d => d.id === currentId);
  const next = candidates[(pos + 1) % candidates.length];
  if (next.id === currentId) return current;
  const dishes = current.items.map((it, i) => (i === index ? next : dishById(s, it.dishId)));
  // Un piatto del percorso è stato eliminato: il percorso va ricomposto, non scambiato.
  if (dishes.some(d => d === undefined)) return current;
  return compose(s, a, dishes as Dish[]);
}

import { ALLERGENS } from './allergens';
import type { Category, Course, Dish, Filters, MenuState, Offer } from './types';

export const NO_FILTERS: Filters = { glutenFree: false, lactoseFree: false, vegetarian: false, vegan: false };

export function matchesFilters(d: Dish, f: Filters): boolean {
  // Allergeni non dichiarati (null): per prudenza non passano i filtri "senza".
  if (f.glutenFree && (d.allergens === null || d.allergens.includes('glutine'))) return false;
  if (f.lactoseFree && (d.allergens === null || d.allergens.includes('latte'))) return false;
  if (f.avoid?.length && (d.allergens === null || d.allergens.some(a => f.avoid!.includes(a)))) return false;
  if (f.vegan && !d.tags.includes('vegano')) return false;
  if (f.vegetarian && !(d.tags.includes('vegetariano') || d.tags.includes('vegano'))) return false;
  return true;
}

/**
 * Il menu che il Maître può consigliare con i filtri accesi. Vale per ogni consiglio (abbinamenti, vini,
 * percorso, domande, suggerimenti). Sui vini contano gli allergeni, non la dieta: nessun vino ha il tag "vegano".
 */
export function recommendable(s: MenuState, f: Filters): MenuState {
  const wineF: Filters = { ...f, vegetarian: false, vegan: false };
  return { ...s, dishes: s.dishes.filter(d => matchesFilters(d, d.wine ? wineF : f)) };
}

/** I piatti di un'offerta che i filtri escludono: l'offerta resta visibile, con un avviso. */
export function offerConflicts(s: MenuState, o: Offer, f: Filters): Dish[] {
  const allowed = new Set(recommendable(s, f).dishes.map(d => d.id));
  return o.dishIds.map(id => dishById(s, id)).filter((d): d is Dish => d !== undefined && !allowed.has(d.id));
}

/** "senza glutine", "sul vegano e senza latte…": come il Maître dice di aver tenuto conto dei filtri ('' se spenti). */
export function needsPhrase(f: Filters): string {
  const without = [f.glutenFree ? 'glutine' : '', f.lactoseFree ? 'lattosio' : '',
    ...(f.avoid ?? []).map(id => ALLERGENS.find(a => a.id === id)?.label.toLowerCase() ?? id)].filter(Boolean);
  const diet = f.vegan ? 'sul vegano' : f.vegetarian ? 'sul vegetariano' : '';
  return [diet, without.length ? `senza ${without.join(' e ')}` : ''].filter(Boolean).join(' e ');
}

/** In carta per il cliente: disponibile e in una categoria esistente e non nascosta. */
export function isOffered(s: MenuState, d: Dish): boolean {
  if (!d.available) return false;
  const c = s.categories.find(x => x.id === d.categoryId);
  return c !== undefined && !c.hidden;
}

export function visibleCategories(s: MenuState): Category[] {
  return s.categories.filter(c => !c.hidden).sort((a, b) => a.order - b.order);
}

export function visibleDishes(s: MenuState, categoryId: string, f: Filters): Dish[] {
  const rank = (d: Dish) => (d.dailySpecial ? 0 : d.pushed ? 1 : 2);
  return s.dishes
    .filter(d => d.categoryId === categoryId && isOffered(s, d) && matchesFilters(d, f))
    .sort((a, b) => rank(a) - rank(b) || a.order - b.order);
}

/**
 * Piatti da mostrare nelle liste e nelle slide: quelli in carta, poi in fondo quelli finiti per oggi
 * (visibili ma non salvabili). Restano fuori solo le categorie nascoste e ciò che i filtri escludono.
 */
export function menuDishes(s: MenuState, categoryId: string, f: Filters): Dish[] {
  const soldOut = s.dishes
    .filter(d => d.categoryId === categoryId && !d.available && matchesFilters(d, f) && s.categories.some(c => c.id === categoryId && !c.hidden))
    .sort((a, b) => a.order - b.order);
  return [...visibleDishes(s, categoryId, f), ...soldOut];
}

export function emptyCategoryMessage(c: Category, f: Filters): string {
  const labels: string[] = [];
  if (f.glutenFree) labels.push('senza glutine');
  if (f.lactoseFree) labels.push('senza lattosio');
  if (f.vegetarian) labels.push('vegetariani');
  if (f.vegan) labels.push('vegani');
  for (const id of f.avoid ?? []) labels.push(`senza ${ALLERGENS.find(a => a.id === id)?.label.toLowerCase() ?? id}`);
  if (labels.length === 0) return 'Al momento non ci sono piatti disponibili in questa categoria';
  return `Nessun piatto ${labels.join(' e ')} tra i ${c.name.toLowerCase()}, chiedi allo staff`;
}

export function dishById(s: MenuState, id: string): Dish | undefined {
  return s.dishes.find(d => d.id === id);
}

export function dailySpecial(s: MenuState): Dish | null {
  return s.dishes.find(d => d.dailySpecial && isOffered(s, d)) ?? null;
}

export function activeOffers(s: MenuState): Offer[] {
  // Un'offerta senza piatti esistenti non è attiva (M10).
  return s.offers.filter(o => o.active && o.dishIds.length > 0 && o.dishIds.every(id => dishById(s, id) !== undefined));
}

function availableDish(s: MenuState, id: string | null | undefined): Dish | null {
  if (!id) return null;
  const d = dishById(s, id);
  return d && isOffered(s, d) ? d : null;
}

export function wineFor(s: MenuState, d: Dish): Dish | null {
  return availableDish(s, d.pairing?.wineId);
}

/** Tutti i vini consigliati per il piatto (il principale per primo), solo quelli in carta. */
export function winesFor(s: MenuState, d: Dish): Dish[] {
  const ids = [d.pairing?.wineId, ...(d.pairing?.altWineIds ?? [])];
  const out: Dish[] = [];
  for (const id of ids) {
    const w = availableDish(s, id);
    if (w && w.wine && !out.some(x => x.id === w.id)) out.push(w);
  }
  return out;
}

/** Portata del piatto (dalla sua categoria). */
export function courseOf(s: MenuState, d: Dish): Course | undefined {
  return s.categories.find(c => c.id === d.categoryId)?.course;
}

/** La catena del pasto: dopo l'antipasto il primo, poi il secondo, poi il contorno. I dolci restano a sé. */
export const NEXT_COURSE: Partial<Record<Course, Course>> = { antipasto: 'primo', primo: 'secondo', secondo: 'contorno' };

/** Il piatto della portata successiva abbinato dal ristoratore (se disponibile). */
export function sideFor(s: MenuState, d: Dish): Dish | null {
  return availableDish(s, d.pairing?.sideId);
}

const SEA_WORDS = /\b(pesce|pesci|salmone|tonno|branzino|orata|merluzzo|baccal[aà]|spigola|trota|gamber\w*|scamp\w*|aragost\w*|granchio|vongol\w*|cozz\w*|calamar\w*|seppi\w*|polpo|totan\w*|frutti di mare|scoglio|mare|marinar\w*|mazara)\b/i;

/**
 * Piatto "di mare": lo dicono gli allergeni dichiarati (pesce, crostacei, molluschi) o, in mancanza,
 * il nome e la descrizione breve. Tutto il resto è "di terra". Serve a "un primo di terra / di mare",
 * non a dedurre allergeni: per quelli vale solo ciò che dichiara il ristoratore.
 */
export function isSeafood(d: Dish): boolean {
  if ((d.allergens ?? []).some(a => a === 'pesce' || a === 'crostacei' || a === 'molluschi')) return true;
  return SEA_WORDS.test(`${d.name} ${d.shortDescription}`);
}

const fold = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Piatti che contengono ogni parola cercata nel nome o nelle descrizioni (senza accenti né maiuscole), nel rispetto dei filtri. */
export function searchDishes(menu: MenuState, query: string, filters: Filters): Dish[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return visibleCategories(menu).flatMap(c => visibleDishes(menu, c.id, filters)).filter(d => {
    const text = fold(`${d.name} ${d.shortDescription} ${d.longDescription}`);
    return words.every(w => text.includes(w));
  });
}

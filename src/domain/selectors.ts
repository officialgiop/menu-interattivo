import type { Category, Dish, Filters, MenuState, Offer } from './types';

export const NO_FILTERS: Filters = { glutenFree: false, lactoseFree: false, vegetarian: false, vegan: false };

export function matchesFilters(d: Dish, f: Filters): boolean {
  // Allergeni non dichiarati (null): per prudenza non passano i filtri "senza".
  if (f.glutenFree && (d.allergens === null || d.allergens.includes('glutine'))) return false;
  if (f.lactoseFree && (d.allergens === null || d.allergens.includes('latte'))) return false;
  if (f.vegan && !d.tags.includes('vegano')) return false;
  if (f.vegetarian && !(d.tags.includes('vegetariano') || d.tags.includes('vegano'))) return false;
  return true;
}

export function visibleCategories(s: MenuState): Category[] {
  return s.categories.filter(c => !c.hidden).sort((a, b) => a.order - b.order);
}

export function visibleDishes(s: MenuState, categoryId: string, f: Filters): Dish[] {
  const rank = (d: Dish) => (d.dailySpecial ? 0 : d.pushed ? 1 : 2);
  return s.dishes
    .filter(d => d.categoryId === categoryId && d.available && matchesFilters(d, f))
    .sort((a, b) => rank(a) - rank(b) || a.order - b.order);
}

export function emptyCategoryMessage(c: Category, f: Filters): string {
  const labels: string[] = [];
  if (f.glutenFree) labels.push('senza glutine');
  if (f.lactoseFree) labels.push('senza lattosio');
  if (f.vegetarian) labels.push('vegetariani');
  if (f.vegan) labels.push('vegani');
  if (labels.length === 0) return 'Al momento non ci sono piatti disponibili in questa categoria';
  return `Nessun piatto ${labels.join(' e ')} tra i ${c.name.toLowerCase()}, chiedi allo staff`;
}

export function dishById(s: MenuState, id: string): Dish | undefined {
  return s.dishes.find(d => d.id === id);
}

export function dailySpecial(s: MenuState): Dish | null {
  return s.dishes.find(d => d.dailySpecial && d.available) ?? null;
}

export function activeOffers(s: MenuState): Offer[] {
  return s.offers.filter(o => o.active && o.dishIds.every(id => dishById(s, id) !== undefined));
}

function availableDish(s: MenuState, id: string | null | undefined): Dish | null {
  if (!id) return null;
  const d = dishById(s, id);
  return d && d.available ? d : null;
}

export function wineFor(s: MenuState, d: Dish): Dish | null {
  return availableDish(s, d.pairing?.wineId);
}

export function sideFor(s: MenuState, d: Dish): Dish | null {
  return availableDish(s, d.pairing?.sideId);
}

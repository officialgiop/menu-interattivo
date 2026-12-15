import { activeOffers, dailySpecial, dishById, isOffered, isSeafood, matchesFilters, sideFor, visibleCategories, wineFor } from '../domain/selectors';
import type { Dish, Filters, MenuState } from '../domain/types';
import { dishScore } from './path';

export type NudgeEvent = { type: 'open' } | { type: 'favorite'; dishId: string } | { type: 'orderChanged' };
export interface NudgeContext {
  now: number; lastScrollAt: number; shownCount: number; lastShownAt: number | null;
  suggestedIds: string[]; orderDishIds: string[]; filters: Filters;
}
export interface Nudge { id: string; text: string; dishId: string }
/** `direct`: risposta a un gesto del cliente (♡ su un primo o un secondo), non un suggerimento spontaneo. */
export type NudgeDecision = { action: 'show'; nudge: Nudge; direct?: boolean; then?: Nudge } | { action: 'defer' } | { action: 'none' };

export const NUDGE_LIMITS = { maxPerSession: 3, minGapMs: 60_000, scrollQuietMs: 3_000, visibleMs: 6_000 };

const NONE: NudgeDecision = { action: 'none' };

function courseOf(s: MenuState, d: Dish) {
  return s.categories.find(c => c.id === d.categoryId)?.course;
}

function candidate(s: MenuState, e: NudgeEvent, ctx: NudgeContext): Nudge | null {
  const ok = (d: Dish | null | undefined): d is Dish =>
    !!d && isOffered(s, d) && !ctx.suggestedIds.includes(d.id) && matchesFilters(d, ctx.filters);
  const inOrder = (d: Dish) => ctx.orderDishIds.includes(d.id);
  const make = (d: Dish, text: string): Nudge => ({ id: `${e.type}:${d.id}`, text, dishId: d.id });

  if (e.type === 'open') {
    const special = dailySpecial(s);
    if (ok(special)) return make(special, `Stasera lo chef consiglia: ${special.name}`);
    for (const offer of activeOffers(s)) {
      const first = dishById(s, offer.dishIds[0]);
      if (ok(first)) return make(first, `Stasera: ${offer.title}`);
    }
    return null;
  }

  if (e.type === 'favorite') {
    const fav = dishById(s, e.dishId);
    if (!fav) return null;
    const wine = wineFor(s, fav);
    if (ok(wine) && !inOrder(wine)) return make(wine, `Con questo, un calice di ${wine.name}?`);
    const side = sideFor(s, fav);
    if (ok(side) && !inOrder(side)) return make(side, `Con questo, un contorno di ${side.name}?`);
    return null;
  }

  const ordered = ctx.orderDishIds.map(id => dishById(s, id)).filter((d): d is Dish => !!d);
  const courses = ordered.map(d => courseOf(s, d));
  if (courses.includes('dolce')) return null;
  if (!courses.includes('primo') && !courses.includes('secondo')) return null;
  const dessertCats = new Set(visibleCategories(s).filter(c => c.course === 'dolce').map(c => c.id));
  // Solo dolci che il ristoratore mette in evidenza (spec §6.3): mai un dolce qualsiasi.
  const inOffer = new Set(activeOffers(s).flatMap(o => o.dishIds));
  const featured = (d: Dish) => d.pushed || d.pairing !== null || d.dailySpecial || inOffer.has(d.id);
  const best = s.dishes
    .filter(d => dessertCats.has(d.categoryId) && ok(d) && featured(d))
    .sort((a, b) => dishScore(b) - dishScore(a) || a.order - b.order)[0];
  return best ? make(best, `Ti lascio spazio per ${best.name}?`) : null;
}

/**
 * ♡ su un primo o un secondo: il vino abbinato si propone sempre, subito. Lo ha chiesto il cliente
 * con un tocco, quindi non vale il tetto di suggerimenti, né la pausa, né l'attesa dopo lo scorrimento.
 */
function wineForSavedMain(s: MenuState, e: NudgeEvent, ctx: NudgeContext): Nudge | null {
  if (e.type !== 'favorite') return null;
  const fav = dishById(s, e.dishId);
  if (!fav) return null;
  const course = courseOf(s, fav);
  if (course !== 'primo' && course !== 'secondo') return null;
  const wine = wineFor(s, fav);
  if (!wine || !isOffered(s, wine) || !matchesFilters(wine, ctx.filters) || ctx.orderDishIds.includes(wine.id)) return null;
  return { id: `favorite:${wine.id}`, text: `Con questo, un calice di ${wine.name}?`, dishId: wine.id };
}

/**
 * ♡ su un primo: si propone un secondo; ♡ su un secondo: un contorno. Come il vino, risponde a un gesto
 * del cliente. Il secondo è dello stesso "mondo" del primo (mare con mare, terra con terra) quando c'è;
 * il contorno è quello abbinato dal ristoratore, altrimenti il più in evidenza. Mai un secondo se ce n'è
 * già uno in ordine, mai un contorno se ce n'è già uno.
 */
function nextCourseForSaved(s: MenuState, e: NudgeEvent, ctx: NudgeContext): Nudge | null {
  if (e.type !== 'favorite') return null;
  const fav = dishById(s, e.dishId);
  if (!fav) return null;
  const course = courseOf(s, fav);
  if (course !== 'primo' && course !== 'secondo') return null;
  const next = course === 'primo' ? 'secondo' : 'contorno';
  if (ctx.orderDishIds.some(id => { const d = dishById(s, id); return d && courseOf(s, d) === next; })) return null;
  const usable = (d: Dish) => isOffered(s, d) && courseOf(s, d) === next && matchesFilters(d, ctx.filters) && !ctx.orderDishIds.includes(d.id);
  const ranked = s.dishes.filter(usable).sort((a, b) => dishScore(b) - dishScore(a) || a.order - b.order);
  let pick: Dish | undefined;
  if (course === 'secondo') {
    const paired = sideFor(s, fav);
    pick = paired && usable(paired) ? paired : ranked[0];
  } else {
    pick = ranked.find(d => isSeafood(d) === isSeafood(fav)) ?? ranked[0];
  }
  if (!pick) return null;
  const text = course === 'primo' ? `Per proseguire, un secondo: ${pick.name}?` : `Con questo, un contorno: ${pick.name}?`;
  return { id: `next:${pick.id}`, text, dishId: pick.id };
}

export function decideNudge(s: MenuState, e: NudgeEvent, ctx: NudgeContext): NudgeDecision {
  const wine = wineForSavedMain(s, e, ctx);
  const next = nextCourseForSaved(s, e, ctx);
  if (wine) return { action: 'show', nudge: wine, direct: true, ...(next ? { then: next } : {}) };
  if (next) return { action: 'show', nudge: next, direct: true };
  if (ctx.shownCount >= NUDGE_LIMITS.maxPerSession) return NONE;
  if (ctx.lastShownAt !== null && ctx.now - ctx.lastShownAt < NUDGE_LIMITS.minGapMs) return NONE;
  const nudge = candidate(s, e, ctx);
  if (!nudge) return NONE;
  if (ctx.now - ctx.lastScrollAt < NUDGE_LIMITS.scrollQuietMs) return { action: 'defer' };
  return { action: 'show', nudge };
}

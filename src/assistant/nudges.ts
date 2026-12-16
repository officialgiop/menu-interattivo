import { activeOffers, dishById, isOffered, isSeafood, matchesFilters, needsPhrase, NEXT_COURSE, sideFor, visibleCategories, wineFor } from '../domain/selectors';
import type { Dish, Filters, MenuState } from '../domain/types';
import { dishScore } from './path';

export type NudgeEvent = { type: 'favorite'; dishId: string } | { type: 'orderChanged' };
export interface NudgeContext {
  now: number; lastScrollAt: number; shownCount: number; lastShownAt: number | null;
  suggestedIds: string[]; orderDishIds: string[]; filters: Filters;
}
export interface Nudge { id: string; text: string; dishId: string }
/** `direct`: risposta a un gesto del cliente (♡ su un primo o un secondo), non un suggerimento spontaneo. */
export type NudgeDecision = { action: 'show'; nudge: Nudge; direct?: boolean } | { action: 'defer' } | { action: 'none' };

export const NUDGE_LIMITS = { maxPerSession: 3, minGapMs: 60_000, scrollQuietMs: 3_000 };

const NONE: NudgeDecision = { action: 'none' };

function courseOf(s: MenuState, d: Dish) {
  return s.categories.find(c => c.id === d.categoryId)?.course;
}

function candidate(s: MenuState, e: NudgeEvent, ctx: NudgeContext): Nudge | null {
  const ok = (d: Dish | null | undefined): d is Dish =>
    !!d && isOffered(s, d) && !ctx.suggestedIds.includes(d.id) && matchesFilters(d, ctx.filters);
  const inOrder = (d: Dish) => ctx.orderDishIds.includes(d.id);
  const make = (d: Dish, text: string): Nudge => ({ id: `${e.type}:${d.id}`, text, dishId: d.id });

  if (e.type === 'favorite') {
    const fav = dishById(s, e.dishId);
    if (!fav) return null;
    // Antipasti, primi e secondi hanno il loro consiglio (la portata successiva); il vino lo suggerisce l'icona 🍷 sulla slide.
    const favCourse = courseOf(s, fav);
    if (favCourse && NEXT_COURSE[favCourse]) return null;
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
  const next = course && NEXT_COURSE[course];
  if (!next) return null;
  if (ctx.orderDishIds.some(id => { const d = dishById(s, id); return d && courseOf(s, d) === next; })) return null;
  const usable = (d: Dish) => isOffered(s, d) && courseOf(s, d) === next && matchesFilters(d, ctx.filters) && !ctx.orderDishIds.includes(d.id);
  const ranked = s.dishes.filter(usable).sort((a, b) => dishScore(b) - dishScore(a) || a.order - b.order);
  // Prima il piatto abbinato dal ristoratore; poi, tra antipasti/primi/secondi, uno dello stesso "mondo" (mare con mare).
  const paired = sideFor(s, fav);
  const pick = paired && usable(paired)
    ? paired
    : (next === 'contorno' ? ranked[0] : ranked.find(d => isSeafood(d) === isSeafood(fav)) ?? ranked[0]);
  if (!pick) return null;
  const text = next === 'contorno' ? `Con questo, un contorno: ${pick.name}?` : `Per proseguire, un ${next}: ${pick.name}?`;
  return { id: `next:${pick.id}`, text, dishId: pick.id };
}

/** Con i filtri accesi il Maître lo dice. */
function said(n: Nudge, f: Filters): Nudge {
  const needs = needsPhrase(f);
  return needs ? { ...n, text: `Restando ${needs}: ${n.text.charAt(0).toLowerCase()}${n.text.slice(1)}` } : n;
}

export function decideNudge(s: MenuState, e: NudgeEvent, ctx: NudgeContext): NudgeDecision {
  const next = nextCourseForSaved(s, e, ctx);
  if (next) return { action: 'show', nudge: said(next, ctx.filters), direct: true };
  if (ctx.shownCount >= NUDGE_LIMITS.maxPerSession) return NONE;
  if (ctx.lastShownAt !== null && ctx.now - ctx.lastShownAt < NUDGE_LIMITS.minGapMs) return NONE;
  const nudge = candidate(s, e, ctx);
  if (!nudge) return NONE;
  if (ctx.now - ctx.lastScrollAt < NUDGE_LIMITS.scrollQuietMs) return { action: 'defer' };
  return { action: 'show', nudge: said(nudge, ctx.filters) };
}

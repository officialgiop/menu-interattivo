import { useSyncExternalStore } from 'react';
import { dishPrice } from '../domain/format';
import type { Course, Dish, MenuState } from '../domain/types';

export interface OrderLine { dishId: string; qty: number }
export interface OrderView {
  groups: { course: Course; lines: { dish: Dish | null; dishId: string; qty: number; unavailable: boolean }[] }[];
  total: number;
}

export const ORDER_KEY = 'menu-demo:order';
const COURSE_ORDER: Course[] = ['antipasto', 'primo', 'secondo', 'contorno', 'dolce', 'bibita', 'vino'];

type Listener = (o: OrderLine[]) => void;
const listeners = new Set<Listener>();

// Cache: stessa referenza finché il testo salvato non cambia (per useSyncExternalStore).
let cache: { raw: string | null; order: OrderLine[] } | null = null;

function parse(raw: string | null): OrderLine[] {
  if (raw === null) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter((l): l is OrderLine =>
      !!l && typeof l.dishId === 'string' && Number.isFinite(l.qty) && l.qty > 0);
  } catch {
    return [];
  }
}

export function getOrder(): OrderLine[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(ORDER_KEY); } catch { /* storage non disponibile */ }
  if (!cache || cache.raw !== raw) cache = { raw, order: parse(raw) };
  return cache.order;
}

function write(next: OrderLine[]): void {
  try { localStorage.setItem(ORDER_KEY, JSON.stringify(next)); } catch { /* quota: la lista resta com'era */ }
  const o = getOrder();
  listeners.forEach(l => l(o));
}

export function toggleFavorite(dishId: string): void {
  const o = getOrder();
  write(o.some(l => l.dishId === dishId) ? o.filter(l => l.dishId !== dishId) : [...o, { dishId, qty: 1 }]);
}

export function setQty(dishId: string, qty: number): void {
  const o = getOrder();
  if (qty <= 0) return write(o.filter(l => l.dishId !== dishId));
  write(o.some(l => l.dishId === dishId)
    ? o.map(l => (l.dishId === dishId ? { ...l, qty } : l))
    : [...o, { dishId, qty }]);
}

export function clearOrder(): void {
  write([]);
}

export function subscribeOrder(l: Listener): () => void {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

export function orderView(s: MenuState, o: OrderLine[]): OrderView {
  const groups: OrderView['groups'] = [];
  const deleted: OrderView['groups'][number]['lines'] = [];
  let total = 0;
  for (const line of o) {
    const dish = s.dishes.find(d => d.id === line.dishId) ?? null;
    if (!dish) {
      deleted.push({ dish: null, dishId: line.dishId, qty: line.qty, unavailable: true });
      continue;
    }
    const course = s.categories.find(c => c.id === dish.categoryId)?.course ?? 'antipasto';
    let group = groups.find(g => g.course === course);
    if (!group) { group = { course, lines: [] }; groups.push(group); }
    group.lines.push({ dish, dishId: dish.id, qty: line.qty, unavailable: !dish.available });
    if (dish.available) total += (dishPrice(dish) ?? 0) * line.qty;
  }
  groups.sort((a, b) => COURSE_ORDER.indexOf(a.course) - COURSE_ORDER.indexOf(b.course));
  if (deleted.length) {
    if (!groups.length) groups.push({ course: 'antipasto', lines: [] });
    groups[groups.length - 1].lines.push(...deleted);
  }
  return { groups, total };
}

export function useOrder(): OrderLine[] {
  return useSyncExternalStore(subscribeOrder, getOrder, getOrder);
}

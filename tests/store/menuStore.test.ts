import { beforeEach, expect, test } from 'vitest';
import { getState, update, subscribe, resetDemo, STORAGE_KEY } from '../../src/store/menuStore';
import { SEED } from '../../src/data/seed';
import type { MenuState } from '../../src/domain/types';

beforeEach(() => { localStorage.clear(); });

test('stato iniziale = SEED', () => {
  expect(getState().identity.name).toBe('Osteria del Borgo');
});

test('getState ritorna lo stesso riferimento finché non cambia nulla', () => {
  expect(getState()).toBe(getState());
  const before = getState();
  update(s => { s.dishes[0].available = !s.dishes[0].available; });
  expect(getState()).not.toBe(before);
  expect(getState()).toBe(getState());
});

test('update salva e notifica', () => {
  const seen: MenuState[] = [];
  const off = subscribe(s => seen.push(s));
  const was = getState().dishes[0].available;
  update(s => { s.dishes[0].available = !was; });
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).dishes[0].available).toBe(!was);
  expect(seen.at(-1)!.dishes[0].available).toBe(!was);
  off();
});

test('update non muta lo stato precedente né il SEED', () => {
  const before = getState();
  const was = SEED.dishes[0].available;
  update(s => { s.dishes[0].available = !was; });
  expect(before.dishes[0].available).toBe(was);
  expect(SEED.dishes[0].available).toBe(was);
});

test('json corrotto o schemaVersion diverso → SEED', () => {
  localStorage.setItem(STORAGE_KEY, '{oops');
  expect(getState().dishes.length).toBe(SEED.dishes.length);
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...SEED, schemaVersion: 99, dishes: [] }));
  expect(getState().dishes.length).toBe(SEED.dishes.length);
});

test('messaggio da altra scheda aggiorna i listener', async () => {
  const seen: MenuState[] = [];
  const off = subscribe(s => seen.push(s));
  const next = structuredClone(SEED);
  next.identity.name = 'Altra scheda';
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  const other = new BroadcastChannel('menu-demo');
  other.postMessage('changed');
  await new Promise(r => setTimeout(r, 50));
  other.close();
  expect(seen.at(-1)?.identity.name).toBe('Altra scheda');
  off();
});

test('evento storage aggiorna i listener', () => {
  const seen: MenuState[] = [];
  const off = subscribe(s => seen.push(s));
  const next = structuredClone(SEED);
  next.identity.name = 'Da storage';
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
  expect(seen.at(-1)?.identity.name).toBe('Da storage');
  off();
});

test('resetDemo ripristina SEED', () => {
  update(s => { s.dishes = []; });
  resetDemo();
  expect(getState().dishes.length).toBe(SEED.dishes.length);
});

import { SEED, SEED_VERSION } from '../data/seed';
import type { MenuState } from '../domain/types';

export const STORAGE_KEY = 'menu-demo:state';
const CHANNEL_NAME = 'menu-demo';

type Listener = (s: MenuState) => void;
const listeners = new Set<Listener>();

// Cache: stessa referenza finché il testo salvato non cambia (per useSyncExternalStore).
let cache: { raw: string | null; state: MenuState } | null = null;

/** Controllo di forma minimo: dati salvati rovinati o di un'altra versione → SEED. */
function looksValid(data: unknown): data is MenuState {
  const d = data as Partial<MenuState> | null;
  return !!d && typeof d === 'object'
    && d.schemaVersion === SEED.schemaVersion && d.seedVersion === SEED_VERSION
    && !!d.identity && typeof d.identity === 'object' && typeof d.identity.name === 'string'
    && Array.isArray(d.categories) && Array.isArray(d.dishes) && Array.isArray(d.offers);
}

function parse(raw: string | null): MenuState {
  if (raw === null) return SEED;
  try {
    const data: unknown = JSON.parse(raw);
    return looksValid(data) ? data : SEED;
  } catch {
    return SEED;
  }
}

function readRaw(): string | null {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

export function getState(): MenuState {
  const raw = readRaw();
  if (!cache || cache.raw !== raw) cache = { raw, state: parse(raw) };
  return cache.state;
}

function notify(): void {
  const s = getState();
  listeners.forEach(l => l(s));
}

let channel: BroadcastChannel | null | undefined;
function getChannel(): BroadcastChannel | null {
  if (channel === undefined) {
    channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL_NAME);
    if (channel) channel.onmessage = notify;
  }
  return channel;
}

let storageBound = false;
function bindStorage(): void {
  if (storageBound || typeof window === 'undefined') return;
  storageBound = true;
  window.addEventListener('storage', e => {
    if (e.key === STORAGE_KEY || e.key === null) notify();
  });
}

function write(next: MenuState): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* quota: lo stato resta com'era */ }
  notify();
  getChannel()?.postMessage('changed');
}

export function update(mutator: (draft: MenuState) => void): void {
  const draft = structuredClone(getState());
  mutator(draft);
  write(draft);
}

export function subscribe(listener: Listener): () => void {
  getChannel();
  bindStorage();
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function resetDemo(): void {
  write(structuredClone(SEED));
}

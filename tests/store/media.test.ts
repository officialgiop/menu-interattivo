import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';
import { saveMedia, resolveMedia } from '../../src/store/media';

test('saveMedia + resolveMedia ritorna un URL', async () => {
  const ref = await saveMedia(new Blob(['x'], { type: 'video/mp4' }));
  expect(ref.kind).toBe('video');
  expect(ref.src).toMatch(/^idb:/);
  expect(await resolveMedia(ref)).toMatch(/^blob:/);
});

test('immagine senza canvas: salvata così com\'è', async () => {
  const ref = await saveMedia(new Blob(['x'], { type: 'image/png' }));
  expect(ref.kind).toBe('image');
  expect(await resolveMedia(ref)).toMatch(/^blob:/);
});

test('resolveMedia è in cache per id', async () => {
  const ref = await saveMedia(new Blob(['x'], { type: 'video/mp4' }));
  expect(await resolveMedia(ref)).toBe(await resolveMedia(ref));
});

test('resolveMedia lascia invariati gli URL http', async () => {
  expect(await resolveMedia({ kind: 'image', src: 'https://a/b.jpg' })).toBe('https://a/b.jpg');
});

test('saveMedia funziona anche senza crypto.randomUUID (http in rete locale)', async () => {
  const real = globalThis.crypto;
  Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true });
  try {
    const a = await saveMedia(new Blob(['x'], { type: 'video/mp4' }));
    const b = await saveMedia(new Blob(['y'], { type: 'video/mp4' }));
    expect(a.src).toMatch(/^idb:.+/);
    expect(a.src).not.toBe(b.src);
  } finally {
    Object.defineProperty(globalThis, 'crypto', { value: real, configurable: true });
  }
});

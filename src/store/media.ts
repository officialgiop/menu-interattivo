import { get, set } from 'idb-keyval';
import type { MediaRef } from '../domain/types';
import { randomId } from './ids';

const MAX_SIDE = 1600;
const urlCache = new Map<string, string>();

async function resizeImage(file: Blob): Promise<Blob> {
  if (typeof createImageBitmap === 'undefined' || typeof document === 'undefined') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const out = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', 0.82));
    return out ?? file;
  } catch {
    return file;
  }
}

export async function saveMedia(file: Blob): Promise<MediaRef> {
  const kind = file.type.startsWith('video/') ? 'video' : 'image';
  const blob = kind === 'image' ? await resizeImage(file) : file;
  const id = randomId();
  await set(`media:${id}`, blob);
  return { kind, src: `idb:${id}` };
}

export async function resolveMedia(ref: MediaRef): Promise<string> {
  if (!ref.src.startsWith('idb:')) return ref.src;
  const id = ref.src.slice(4);
  const cached = urlCache.get(id);
  if (cached) return cached;
  const blob = await get<Blob>(`media:${id}`);
  if (!blob) throw new Error(`Media non trovato: ${id}`);
  const url = URL.createObjectURL(blob);
  urlCache.set(id, url);
  return url;
}

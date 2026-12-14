import { useEffect, useState, useSyncExternalStore } from 'react';
import type { MediaRef, MenuState } from '../domain/types';
import { getState, subscribe } from './menuStore';
import { resolveMedia } from './media';

export function useMenu(): MenuState {
  return useSyncExternalStore(subscribe, getState, getState);
}

export function useMediaUrl(ref: MediaRef | null): string | null {
  const src = ref?.src ?? null;
  const [resolved, setResolved] = useState<{ src: string; url: string } | null>(null);
  useEffect(() => {
    if (!ref) return;
    let live = true;
    resolveMedia(ref).then(url => { if (live) setResolved({ src: ref.src, url }); }, () => {});
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);
  return resolved && resolved.src === src ? resolved.url : null;
}

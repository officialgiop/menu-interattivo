import { useEffect, useState, type SyntheticEvent } from 'react';
import type { MediaRef } from '../domain/types';
import { resolveMedia } from '../store/media';

type Resolved = { url: string | null; failed: boolean };

/**
 * URL pronto per un media: gli indirizzi http(s) si usano subito, quelli "idb:" si risolvono da
 * IndexedDB. A differenza di `useMediaUrl` segnala anche il fallimento (blob mancante), così chi
 * mostra il media può passare al successivo invece di restare su un riquadro vuoto.
 */
function useMediaSrc(ref: MediaRef | null): Resolved {
  const src = ref?.src ?? null;
  const direct = src !== null && !src.startsWith('idb:');
  const [state, setState] = useState<{ src: string; url: string | null; failed: boolean } | null>(null);
  useEffect(() => {
    if (!ref || direct) return;
    let live = true;
    resolveMedia(ref).then(
      url => { if (live) setState({ src: ref.src, url, failed: false }); },
      () => { if (live) setState({ src: ref.src, url: null, failed: true }); },
    );
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);
  if (src === null) return { url: null, failed: false };
  if (direct) return { url: src, failed: false };
  return state && state.src === src ? state : { url: null, failed: false };
}

function srcKey(media: MediaRef[]): string {
  return media.map(m => `${m.kind}:${m.src}`).join('|');
}

/** Prima immagine dopo la posizione `from` (esclusa), o -1. */
function nextImage(media: MediaRef[], from: number): number {
  return media.findIndex((m, i) => i > from && m.kind === 'image');
}

interface MediaViewProps {
  media: MediaRef[];
  title: string;
  /** Solo la slide in vista riproduce il video; le altre mostrano la locandina. */
  active?: boolean;
}

/**
 * Foto o video a tutto riquadro. Se il video non si carica passa alla prima foto; se nessun media
 * funziona (o non ce ne sono) mostra uno sfondo sfumato con il nome: mai un'immagine rotta.
 */
export function MediaView({ media, title, active = true }: MediaViewProps) {
  // Posizione del media che si sta provando; si azzera quando cambia l'elenco dei media.
  const key = srcKey(media);
  const [attempt, setAttempt] = useState({ key, pos: 0 });
  const pos = attempt.key === key ? attempt.pos : 0;

  const current = media[pos] ?? null;
  const posterPos = current?.kind === 'video' ? nextImage(media, pos) : -1;
  const poster = posterPos === -1 ? null : media[posterPos];

  const cur = useMediaSrc(current);
  const post = useMediaSrc(poster);

  const fail = () => {
    const next = nextImage(media, pos);
    setAttempt({ key, pos: next === -1 ? media.length : next });
  };

  useEffect(() => {
    if (cur.failed) fail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur.failed]);

  let content = null;
  if (!current) {
    content = (
      <div className="media-fallback" data-testid="media-fallback">
        <span className="media-fallback__title">{title}</span>
      </div>
    );
  } else if (current.kind === 'video' && !active) {
    // Locandina al posto del video per le slide vicine ma non in vista.
    content = post.url
      ? <img className="media-el" data-testid="media-image" src={post.url} alt="" onLoad={markLoaded} />
      : null;
  } else if (cur.url && current.kind === 'video') {
    content = (
      <video
        className="media-el is-loaded"
        data-testid="media-video"
        src={cur.url}
        poster={post.url ?? undefined}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        ref={forceMuted}
        onError={fail}
        aria-label={title}
      />
    );
  } else if (cur.url) {
    content = (
      <img
        className="media-el"
        data-testid="media-image"
        src={cur.url}
        alt={title}
        decoding="async"
        onLoad={markLoaded}
        onError={fail}
      />
    );
  }

  return <div className="media">{content}</div>;
}

function markLoaded(e: SyntheticEvent<HTMLImageElement>) {
  e.currentTarget.classList.add('is-loaded');
}

/** iOS avvia da solo solo i video muti: React imposta `muted` come proprietà, non come attributo. */
function forceMuted(el: HTMLVideoElement | null) {
  if (!el) return;
  el.muted = true;
  el.defaultMuted = true;
}

/** Miniatura quadrata: prima foto del piatto, altrimenti l'iniziale su fondo sfumato. */
export function MediaThumb({ media, title }: { media: MediaRef[]; title: string }) {
  const image = media.find(m => m.kind === 'image') ?? null;
  const { url } = useMediaSrc(image);
  const [broken, setBroken] = useState<string | null>(null);
  const show = url && broken !== url;
  return (
    <span className="thumb" aria-hidden="true">
      {show
        ? <img src={url} alt="" loading="lazy" decoding="async" onError={() => setBroken(url)} onLoad={markLoaded} />
        : <span className="thumb__initial">{title.trim().charAt(0)}</span>}
    </span>
  );
}

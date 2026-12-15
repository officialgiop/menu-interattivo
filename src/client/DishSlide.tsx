import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { ALLERGEN_DISCLAIMER, ALLERGENS, SHOW_ALLERGEN_DISCLAIMER } from '../domain/allergens';
import { DEFAULT_PUSHED_LABEL, formatAmount } from '../domain/format';
import { useMenu } from '../store/useMenu';
import type { AllergenId, Dish, Tag, WineInfo, WineType } from '../domain/types';
import { MediaView } from './MediaView';

// ───────── Testi condivisi dalle schermate cliente ─────────

const TAG_LABELS: Record<Tag, string> = {
  vegetariano: 'Vegetariano', vegano: 'Vegano', leggero: 'Leggero', piccante: 'Piccante', bambini: 'Per bambini',
};

export const WINE_TYPE_LABELS: Record<WineType, string> = {
  rosso: 'Rosso', bianco: 'Bianco', bollicine: 'Bollicine', rosato: 'Rosato', dolce: 'Vino dolce',
};

/** Etichette delle esigenze; "Vegano" assorbe "Vegetariano". */
export function needLabels(d: Dish): string[] {
  const tags = d.tags.includes('vegano') ? d.tags.filter(t => t !== 'vegetariano') : d.tags;
  return tags.map(t => TAG_LABELS[t]);
}

export function dishLabel(d: Dish, pushedLabel?: string): string | null {
  if (d.dailySpecial) return '★ Piatto del giorno';
  if (d.pushed) return pushedLabel?.trim() || DEFAULT_PUSHED_LABEL;
  return null;
}

/** "18", oppure per i vini "Calice 9 · Bottiglia 40" (in oro, senza il simbolo dell'euro). */
export function priceText(d: Dish): string {
  if (d.wine) {
    const parts: string[] = [];
    if (d.wine.glassPrice !== null) parts.push(`Calice ${formatAmount(d.wine.glassPrice)}`);
    if (d.wine.bottlePrice !== null) parts.push(`Bottiglia ${formatAmount(d.wine.bottlePrice)}`);
    return parts.join(' · ');
  }
  return d.price === null ? '' : formatAmount(d.price);
}

/** "Ca' del Bosco · Lombardia · 2019" */
export function wineMeta(w: WineInfo): string {
  return [w.winery, w.region, w.vintage === null ? null : String(w.vintage)].filter(Boolean).join(' · ');
}

const ALLERGEN_BY_ID = new Map(ALLERGENS.map(a => [a.id, a]));

/** Icone degli allergeni (con nome per screen reader e al passaggio del mouse). */
export function AllergenIcons({ allergens }: { allergens: AllergenId[] | null }) {
  if (allergens === null) return <span className="allergens__none">Allergeni da confermare</span>;
  if (allergens.length === 0) return <span className="allergens__none">Nessun allergene</span>;
  return (
    <span className="allergens__icons">
      {allergens.map(id => {
        const a = ALLERGEN_BY_ID.get(id);
        return a ? <span key={id} role="img" aria-label={a.label} title={a.label}>{a.icon}</span> : null;
      })}
    </span>
  );
}

// ───────── Icone a tratto sottile ─────────

const svg = (path: ReactNode, filled = false) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={filled ? 'is-filled' : undefined}>{path}</svg>
);

export const Icons = {
  heart: (filled: boolean) => svg(
    <path d="M12 20.3l-1.2-1.1C6.2 15.1 3.3 12.4 3.3 9.1A4.6 4.6 0 0 1 7.9 4.5c1.6 0 3.1.7 4.1 1.9a5.4 5.4 0 0 1 4.1-1.9 4.6 4.6 0 0 1 4.6 4.6c0 3.3-2.9 6-7.5 10.1L12 20.3z" />,
    filled,
  ),
  wine: () => svg(<path d="M8 3h8l-.3 4.6A3.7 3.7 0 0 1 12 11a3.7 3.7 0 0 1-3.7-3.4L8 3zM12 11v9M8.5 20.5h7M8.3 7h7.4" />),
  info: () => svg(<><circle cx="12" cy="12" r="8.6" /><path d="M12 11v5.2M12 7.6v.2" /></>),
  list: () => svg(<path d="M4.5 7h15M4.5 12h15M4.5 17h9" />),
  photo: () => svg(<><rect x="4" y="5" width="16" height="14" rx="2.5" /><circle cx="9" cy="10" r="1.4" /><path d="M4.5 17l4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5" /></>),
  search: () => svg(<><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>),
  touch: () => svg(<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a5 5 0 0 1-4-2L4.7 15.3a1.4 1.4 0 0 1 2.1-1.8L9 15.5V11" />),
  chevron: () => svg(<path d="M9.5 5.5L16 12l-6.5 6.5" />),
  swipe: () => svg(<path d="M12 4.5v15M7.5 9L12 4.5 16.5 9M7.5 15l4.5 4.5 4.5-4.5" />),
  home: () => svg(<path d="M4 11.2L12 4.5l8 6.7M6 9.8V19a.8.8 0 0 0 .8.8h3.4v-5.2h3.6v5.2h3.4a.8.8 0 0 0 .8-.8V9.8" />),
  order: () => svg(<path d="M7 4.5h10a1 1 0 0 1 1 1V20l-2.5-1.6L13 20l-2.5-1.6L8 20 6 18.7V5.5a1 1 0 0 1 1-1zM9.5 9h5M9.5 12.5h5" />),
};

// ───────── Slide ─────────

interface DishSlideProps {
  dish: Dish;
  /** Vino abbinato disponibile, se c'è: decide se mostrare 🍷. */
  wine: Dish | null;
  /** In vista: solo questa riproduce il video. */
  active: boolean;
  /** Vicina a quella in vista: carica i media (le lontane restano leggere). */
  near: boolean;
  inOrder: boolean;
  /** Piatto salvato con un vino consigliato: il pulsante 🍷 lampeggia finché non lo si apre. */
  wineHint?: boolean;
  showHint: boolean;
  onToggleOrder: () => void;
  onOpenWine: () => void;
  onOpenDetails: () => void;
}

export function DishSlide({
  dish, wine, active, near, inOrder, wineHint = false, showHint, onToggleOrder, onOpenWine, onOpenDetails,
}: DishSlideProps) {
  const soldOut = !dish.available;
  const pushedLabel = useMenu().identity.pushedLabel;
  const label = soldOut ? 'Finito per oggi' : dishLabel(dish, pushedLabel);
  const needs = needLabels(dish);
  const price = priceText(dish);

  // Doppio tocco sulla foto: salva il piatto, come il «mi piace» di Instagram (se è già salvato resta salvato).
  const down = useRef<{ x: number; y: number } | null>(null);
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);
  const [burst, setBurst] = useState<{ id: number; x: number; y: number } | null>(null);
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    down.current = (e.target as HTMLElement).closest('button') ? null : { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    const d = down.current;
    down.current = null;
    if (!d || soldOut) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) { lastTap.current = null; return; } // era uno scorrimento
    const now = Date.now();
    const prev = lastTap.current;
    if (prev && now - prev.t < 320 && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 48) {
      lastTap.current = null;
      if (!inOrder) onToggleOrder();
      const r = e.currentTarget.getBoundingClientRect();
      setBurst({ id: now, x: e.clientX - r.left, y: e.clientY - r.top });
    } else {
      lastTap.current = { t: now, x: e.clientX, y: e.clientY };
    }
  };

  return (
    <section className={`slide${soldOut ? ' is-soldout' : ''}`} data-testid="dish-slide" aria-label={dish.name} onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
      {near ? <MediaView media={dish.media} title={dish.name} active={active} /> : <div className="media" />}
      <div className="slide__shade" aria-hidden="true" />
      {burst && (
        <span key={burst.id} className="like-burst" style={{ left: burst.x, top: burst.y }} aria-hidden="true" onAnimationEnd={() => setBurst(null)}>
          {Icons.heart(true)}
        </span>
      )}

      <div className="slide__bottom">
        <div className="slide__info">
          {label && <p className={`eyebrow${dish.dailySpecial ? ' eyebrow--accent' : ''}`}>{label}</p>}
          <h2 className="slide__name">{dish.name}</h2>
          {dish.wine && <p className="slide__sub">{wineMeta(dish.wine)}</p>}
          {price && <p className="slide__price">{price}</p>}
          {dish.shortDescription && <p className="slide__desc">{dish.shortDescription}</p>}
          {needs.length > 0 && (
            <ul className="tags" aria-label="Esigenze">
              {needs.map(n => <li key={n} className="tag">{n}</li>)}
            </ul>
          )}
          {/* Le icone degli allergeni non stanno sulla slide: si leggono in «Dettagli» (e nell'indice). */}
          {SHOW_ALLERGEN_DISCLAIMER && (
            <div className="slide__allergens"><p className="disclaimer">{ALLERGEN_DISCLAIMER}</p></div>
          )}
          {showHint && <p className="slide__hint" aria-hidden="true">Scorri · doppio tocco per salvare</p>}
        </div>

        <div className="slide__actions">
          {!soldOut && <button
            type="button"
            className={`action${inOrder ? ' is-on' : ''}`}
            aria-label={inOrder ? 'Togli dalla mia selezione' : 'Salva nella mia selezione'}
            aria-pressed={inOrder}
            onClick={onToggleOrder}
          >
            <span className="action__icon">{Icons.heart(inOrder)}</span>
            <span className="action__label" aria-hidden="true">{inOrder ? 'Salvato' : 'Salva'}</span>
          </button>}
          {wine && !soldOut && (
            <button type="button" className={`action${wineHint ? ' action--hint' : ''}`} aria-label="Vino abbinato" onClick={onOpenWine}>
              <span className="action__icon">{Icons.wine()}</span>
              <span className="action__label" aria-hidden="true">Vino</span>
            </button>
          )}
          <button type="button" className="action" aria-label="Dettagli" onClick={onOpenDetails}>
            <span className="action__icon">{Icons.info()}</span>
            <span className="action__label" aria-hidden="true">Dettagli</span>
          </button>
        </div>
      </div>
    </section>
  );
}

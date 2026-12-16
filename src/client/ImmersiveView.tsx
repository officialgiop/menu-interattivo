import { ViewSwitch, type MenuView } from './ViewSwitch';
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type TouchEvent, type WheelEvent } from 'react';
import { dishById, emptyCategoryMessage, menuDishes, visibleCategories, wineFor } from '../domain/selectors';
import type { Dish, Filters } from '../domain/types';
import { useMediaUrl, useMenu } from '../store/useMenu';
import { toggleFavorite, useOrder } from '../store/orderStore';
import { DishSlide, Icons } from './DishSlide';
import { filtersText, hasFilters } from './FilterChips';

/** Soglie dello swipe orizzontale per cambiare categoria. */
export const SWIPE = { minPx: 60, ratio: 1.5 };
/** Rotella verticale: spostamento minimo e pausa che chiude un gesto. */
const WHEEL = { minPx: 24, quietMs: 160 };
/** Tempo massimo di uno scorrimento animato, se `scrollend` non arriva. */
const SCROLL_SETTLE_MS = 900;

/** Piatti salvati ancora disponibili: quelli esauriti o tolti dal menu restano in lista ma non nel numero. */
export function useOrderCount(): number {
  const menu = useMenu();
  return useOrder().reduce((n, l) => (dishById(menu, l.dishId)?.available ? n + l.qty : n), 0);
}

/** Pulsante "La mia selezione" in alto a destra, con il numero di piatti salvati. */
export function OrderButton({ onOpen }: { onOpen: () => void }) {
  const count = useOrderCount();
  return (
    <button type="button" className="icon-btn glass order-btn" aria-label={`La mia selezione (${count})`} onClick={onOpen}>
      {Icons.order()}
      {count > 0 && <span className="order-btn__count">{count}</span>}
    </button>
  );
}

interface ImmersiveViewProps {
  categoryId: string;
  dishIndex: number;
  filters: Filters;
  /** Frecce, swipe e tocchi sono attivi solo senza pannelli aperti. */
  keyboard: boolean;
  onCategory: (categoryId: string) => void;
  onDishIndex: (index: number) => void;
  onClearFilters: () => void;
  /** Passa dalle foto alla lista e viceversa. */
  onView: (view: MenuView) => void;
  /** Apre il pannello dei filtri. */
  onOpenFilters: () => void;
  onHome: () => void;
  /** Passa alla vista a lista. */
  onOpenOrder: () => void;
  onOpenDetails: (dishId: string) => void;
  onOpenWine: (dishId: string) => void;
  /** Piatti salvati con un vino consigliato ancora da scoprire: il loro 🍷 lampeggia. */
  wineHintIds?: ReadonlySet<string>;
  /** Apre "La mia selezione". */
  /** Ogni scorrimento o swipe: i suggerimenti spontanei aspettano una pausa. */
  onScrollActivity?: () => void;
}

/**
 * Una slide per piatto a tutto schermo con scroll-snap verticale; le categorie si cambiano
 * con swipe orizzontale, toccandone il nome in alto o con ← →.
 */
export function ImmersiveView(props: ImmersiveViewProps) {
  const { categoryId, dishIndex, filters, keyboard, onCategory, onDishIndex } = props;
  const menu = useMenu();
  const logoUrl = useMediaUrl(menu.identity.logo);
  const order = useOrder();
  const categories = visibleCategories(menu);
  const catPos = Math.max(0, categories.findIndex(c => c.id === categoryId));
  const category = categories[catPos];
  const dishes = category ? menuDishes(menu, category.id, filters) : [];
  const index = Math.min(dishIndex, Math.max(0, dishes.length - 1));

  // Direzione dell'ultimo cambio di categoria, per l'entrata della nuova.
  const [enter, setEnter] = useState<'next' | 'prev' | null>(null);
  const goCategory = (pos: number) => {
    const target = categories[pos];
    if (!target || pos === catPos) return;
    setEnter(pos > catPos ? 'next' : 'prev');
    onCategory(target.id);
  };
  const step = (delta: number) => goCategory(catPos + delta);

  // ── Tastiera ──
  const keyState = useRef({ step, index, count: dishes.length, onDishIndex });
  keyState.current = { step, index, count: dishes.length, onDishIndex };
  useEffect(() => {
    if (!keyboard) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const k = keyState.current;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = k.index + (e.key === 'ArrowDown' ? 1 : -1);
        if (next >= 0 && next < k.count) k.onDishIndex(next);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        k.step(e.key === 'ArrowRight' ? 1 : -1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keyboard]);

  // ── Swipe orizzontale (dito, mouse trascinato, trackpad) ──
  const start = useRef<{ x: number; y: number } | null>(null);
  // Gesti che partono dalla barra in alto (fila delle categorie, che scorre di lato): non sono swipe.
  const fromTop = (t: EventTarget) => t instanceof Element && t.closest('.cat-strip, .immersive__top') !== null;
  const swipeEnd = (x: number, y: number) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dx = x - s.x;
    const dy = y - s.y;
    if (Math.abs(dx) >= SWIPE.minPx && Math.abs(dx) > SWIPE.ratio * Math.abs(dy)) {
      props.onScrollActivity?.();
      step(dx < 0 ? 1 : -1);
    }
  };
  const onTouchStart = (e: TouchEvent) => {
    if (fromTop(e.target)) { start.current = null; return; }
    const t = e.touches[0];
    start.current = t ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const t = e.changedTouches[0];
    if (t) swipeEnd(t.clientX, t.clientY); else start.current = null;
  };
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button === 0) start.current = fromTop(e.target) ? null : { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') swipeEnd(e.clientX, e.clientY);
  };
  const wheel = useRef({ acc: 0, lockUntil: 0 });
  const onWheel = (e: WheelEvent) => {
    if (fromTop(e.target)) return;
    if (Math.abs(e.deltaX) <= SWIPE.ratio * Math.abs(e.deltaY)) { wheel.current.acc = 0; return; }
    const now = Date.now();
    if (now < wheel.current.lockUntil) return;
    wheel.current.acc += e.deltaX;
    if (Math.abs(wheel.current.acc) >= SWIPE.minPx) {
      step(wheel.current.acc > 0 ? 1 : -1);
      wheel.current = { acc: 0, lockUntil: now + 700 };
    }
  };

  const active = hasFilters(filters);
  const filterCount = active ? filtersText(filters).split(', ').length : 0;
  const swipeHandlers = keyboard ? { onTouchStart, onTouchEnd, onPointerDown, onPointerUp, onWheel } : {};

  return (
    <div className="immersive" data-testid="immersive" {...swipeHandlers}>
      {category && (
        <DishFeed
          key={category.id}
          enter={enter}
          dishes={dishes}
          index={index}
          inOrder={id => order.some(l => l.dishId === id)}
          wineOf={d => wineFor(menu, d)}
          emptyMessage={emptyCategoryMessage(category, filters)}
          filtered={active}
          onIndex={onDishIndex}
          onClearFilters={props.onClearFilters}
          onOpenDetails={props.onOpenDetails}
          onOpenWine={props.onOpenWine}
          wineHintIds={props.wineHintIds}
          onScrollActivity={props.onScrollActivity}
        />
      )}

      {dishes.length > 1 && (
        <ol className="progress" aria-hidden="true">
          {dishes.map((d, i) => <li key={d.id} className={`progress__dot${i === index ? ' is-current' : ''}`} />)}
        </ol>
      )}

      <header className="immersive__top">
        <div className="topbar">
          <div className="topbar__left">
            <button type="button" className="icon-btn glass" aria-label="Home" onClick={props.onHome}>
              {Icons.home()}
            </button>
            <button type="button" className="icon-btn glass order-btn" aria-label={`Filtri (${filterCount})`} onClick={props.onOpenFilters}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h3M13 17h7" /><circle cx="16" cy="7" r="2.6" /><circle cx="10" cy="17" r="2.6" /></svg>
              {filterCount > 0 && <span className="order-btn__count">{filterCount}</span>}
            </button>
          </div>
          <button type="button" className="topbar__brand" onClick={props.onHome} aria-label={`${menu.identity.name}, torna al benvenuto`}>
            {logoUrl ? <img className="topbar__logo" src={logoUrl} alt={menu.identity.name} /> : menu.identity.name}
          </button>
          <OrderButton onOpen={props.onOpenOrder} />
        </div>
        <ViewSwitch current="scroll" onView={props.onView} />
        <CategoryStrip
          categories={categories.map(c => ({ id: c.id, name: c.name }))}
          currentId={category?.id ?? null}
          counter={dishes.length > 0 ? `${index + 1}/${dishes.length}` : null}
          onPick={pos => goCategory(pos)}
        />
        {active && (
          <div className="filter-bar glass">
            <span>Filtro: {filtersText(filters)}</span>
            <button type="button" className="filter-bar__clear" aria-label="Togli i filtri" onClick={props.onClearFilters}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>
            </button>
          </div>
        )}
      </header>
    </div>
  );
}

// ───────── Nomi delle categorie in alto ─────────

/**
 * Centra un elemento nella sua fila orizzontale scorrevole. Niente `scrollIntoView`: dentro
 * l'iframe della demo farebbe scorrere anche la pagina che lo contiene.
 */
export function centerInStrip(el: HTMLElement | null, behavior: ScrollBehavior = 'instant') {
  const strip = el?.parentElement;
  if (!el || !strip || typeof strip.scrollBy !== 'function') return;
  const a = el.getBoundingClientRect();
  const b = strip.getBoundingClientRect();
  strip.scrollBy({ left: a.left + a.width / 2 - (b.left + b.width / 2), behavior });
}

function CategoryStrip({ categories, currentId, counter, onPick }: {
  categories: { id: string; name: string }[];
  currentId: string | null;
  counter: string | null;
  onPick: (pos: number) => void;
}) {
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => { centerInStrip(current.current, 'smooth'); }, [currentId]);
  return (
    <nav className="cat-strip" aria-label="Categorie del menu">
      {categories.map((c, pos) => {
        const isCurrent = c.id === currentId;
        return (
          <button
            key={c.id}
            ref={isCurrent ? current : undefined}
            type="button"
            className={`cat-strip__item${isCurrent ? ' is-current' : ''}`}
            aria-current={isCurrent ? 'true' : undefined}
            onClick={() => onPick(pos)}
          >
            {c.name}
            {isCurrent && counter && <span className="cat-strip__count">{counter}</span>}
          </button>
        );
      })}
    </nav>
  );
}

// ───────── Colonna di slide con scroll-snap ─────────

interface DishFeedProps {
  enter: 'next' | 'prev' | null;
  dishes: Dish[];
  index: number;
  inOrder: (dishId: string) => boolean;
  wineOf: (d: Dish) => Dish | null;
  emptyMessage: string;
  filtered: boolean;
  onIndex: (i: number) => void;
  onClearFilters: () => void;
  onOpenDetails: (dishId: string) => void;
  onOpenWine: (dishId: string) => void;
  wineHintIds?: ReadonlySet<string>;
  onScrollActivity?: () => void;
}

function DishFeed(p: DishFeedProps) {
  const feed = useRef<HTMLDivElement>(null);

  const scrolledIndex = () => {
    const el = feed.current;
    return el && el.clientHeight > 0 ? Math.round(el.scrollTop / el.clientHeight) : null;
  };

  // All'apertura della categoria: subito sul piatto richiesto, senza animazione.
  useLayoutEffect(() => {
    const el = feed.current;
    if (el && el.clientHeight > 0) el.scrollTop = p.index * el.clientHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Indice cambiato da fuori (tastiera, rotella, indice): porta la slide in vista. Durante lo
  // scorrimento animato gli eventi `scroll` intermedi non devono riportare l'indice indietro:
  // `target` resta impostato finché la slide non è arrivata (o finisce lo scorrimento).
  const target = useRef<number | null>(null);
  const lastIndex = useRef(p.index);
  const targetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const syncState = useRef({ index: p.index, count: p.dishes.length, onIndex: p.onIndex });
  syncState.current = { index: p.index, count: p.dishes.length, onIndex: p.onIndex };

  /** Fine dello scorrimento programmato: se l'utente l'ha interrotto, l'indice segue la posizione. */
  const release = () => {
    clearTimeout(targetTimer.current);
    if (target.current === null) return;
    target.current = null;
    const at = scrolledIndex();
    const s = syncState.current;
    if (at !== null && at !== s.index && at < s.count) s.onIndex(at);
  };

  useEffect(() => {
    const previous = lastIndex.current;
    lastIndex.current = p.index;
    const el = feed.current;
    const at = scrolledIndex();
    if (!el || at === null) return;
    // Già lì (o ci sta arrivando il dito): niente da fare, lo snap completa.
    if (target.current === null && at === p.index) return;
    const top = p.index * el.clientHeight;
    if (Math.abs(el.scrollTop - top) < 2) { target.current = null; return; }
    target.current = p.index;
    clearTimeout(targetTimer.current);
    targetTimer.current = setTimeout(release, SCROLL_SETTLE_MS);
    if (typeof el.scrollTo === 'function') {
      el.scrollTo({ top, behavior: Math.abs(previous - p.index) === 1 ? 'smooth' : 'instant' });
    } else {
      el.scrollTop = top;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.index]);

  useEffect(() => {
    const el = feed.current;
    if (!el) return;
    el.addEventListener('scrollend', release);
    return () => { el.removeEventListener('scrollend', release); clearTimeout(targetTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.dishes.length > 0]);

  // Rotella e trackpad: un piatto per gesto (lo snap da solo può fermarsi a metà o saltarne
  // diversi con l'inerzia). Serve un ascoltatore non passivo per poter fermare lo scorrimento.
  const wheelState = useRef({ index: p.index, count: p.dishes.length, onIndex: p.onIndex, activity: p.onScrollActivity });
  wheelState.current = { index: p.index, count: p.dishes.length, onIndex: p.onIndex, activity: p.onScrollActivity };
  useEffect(() => {
    const el = feed.current;
    if (!el) return;
    let acc = 0;
    let locked = false;
    let quiet: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (e: globalThis.WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      clearTimeout(quiet);
      quiet = setTimeout(() => { locked = false; acc = 0; }, WHEEL.quietMs);
      if (locked) return;
      acc += e.deltaY;
      if (Math.abs(acc) < WHEEL.minPx) return;
      const w = wheelState.current;
      const next = w.index + (acc > 0 ? 1 : -1);
      locked = true;
      acc = 0;
      w.activity?.();
      if (next >= 0 && next < w.count) w.onIndex(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => { el.removeEventListener('wheel', onWheel); clearTimeout(quiet); };
  }, [p.dishes.length > 0]);

  const onScroll = () => {
    p.onScrollActivity?.();
    const el = feed.current;
    if (target.current !== null) {
      if (el && Math.abs(el.scrollTop - target.current * el.clientHeight) < 2) release();
      return;
    }
    const at = scrolledIndex();
    if (at !== null && at !== p.index && at < p.dishes.length) p.onIndex(at);
  };

  const enterClass = p.enter ? ` feed--enter-${p.enter}` : '';

  if (p.dishes.length === 0) {
    return (
      <div className={`feed${enterClass}`}>
        <section className="slide slide--empty">
          <div className="media"><div className="media-fallback" /></div>
          <div className="slide__empty">
            <p className="slide__empty-text">{p.emptyMessage}</p>
            {p.filtered && (
              <button type="button" className="btn btn--ghost" onClick={p.onClearFilters}>Mostra tutti i piatti</button>
            )}
            <p className="slide__hint slide__hint--side" aria-hidden="true">Scorri di lato per le altre categorie</p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div ref={feed} className={`feed${enterClass}`} onScroll={onScroll}>
      {p.dishes.map((d, i) => (
        <DishSlide
          key={d.id}
          dish={d}
          wine={p.wineOf(d)}
          active={i === p.index}
          near={Math.abs(i - p.index) <= 1}
          inOrder={p.inOrder(d.id)}
          wineHint={p.wineHintIds?.has(d.id) ?? false}
          showHint={i === 0 && p.dishes.length > 1}
          onToggleOrder={() => toggleFavorite(d.id)}
          onOpenWine={() => p.onOpenWine(d.id)}
          onOpenDetails={() => p.onOpenDetails(d.id)}
        />
      ))}
    </div>
  );
}

import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { decideNudge, NUDGE_LIMITS, type Nudge, type NudgeEvent } from '../assistant/nudges';
import { dishById, matchesFilters } from '../domain/selectors';
import type { Filters, MenuState } from '../domain/types';
import { getOrder, useOrder } from '../store/orderStore';

/** Pausa dopo l'apertura del menu prima del primo suggerimento: prima si guarda, poi si consiglia. */
export const OPEN_NUDGE_DELAY_MS = 1500;
const EXIT_MS = 220;
const SWIPE_DISMISS_PX = 48;

interface Session { lastScrollAt: number; shownCount: number; lastShownAt: number | null; suggestedIds: string[] }

/**
 * Suggerimenti spontanei della sessione (in memoria). Chiede a `decideNudge` all'apertura, a ogni
 * piatto aggiunto (♡ ovunque) e a ogni cambio dell'ordine. Se c'è uno scorrimento recente o un
 * pannello aperto, riprova più tardi.
 */
export function useNudges(menu: MenuState, filters: Filters, paused: boolean) {
  const order = useOrder();
  const [nudge, setNudge] = useState<Nudge | null>(null);
  const session = useRef<Session>({ lastScrollAt: 0, shownCount: 0, lastShownAt: null, suggestedIds: [] });
  const pending = useRef<NudgeEvent | null>(null);
  const retry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const live = useRef({ menu, filters, paused });
  live.current = { menu, filters, paused };

  const attempt = useCallback(function attempt(event: NudgeEvent) {
    clearTimeout(retry.current);
    const { menu: s, filters: f, paused: busy } = live.current;
    if (busy) { pending.current = event; return; }
    pending.current = null;
    const now = Date.now();
    const ctx = { ...session.current, now, orderDishIds: getOrder().map(l => l.dishId), filters: f };
    let e = event;
    let d = decideNudge(s, e, ctx);
    // ♡ su un piatto senza abbinamenti: vale comunque come cambio dell'ordine ("…e il dolce?").
    if (d.action === 'none' && e.type === 'favorite') {
      e = { type: 'orderChanged' };
      d = decideNudge(s, e, ctx);
    }
    if (d.action === 'defer') {
      pending.current = e;
      retry.current = setTimeout(() => attempt(e), NUDGE_LIMITS.scrollQuietMs);
    } else if (d.action === 'show') {
      const ses = session.current;
      // Il consiglio chiesto con il ♡ non consuma il tetto dei suggerimenti spontanei né li esclude per sempre.
      session.current = d.direct
        ? { ...ses, lastShownAt: now }
        : { ...ses, shownCount: ses.shownCount + 1, lastShownAt: now, suggestedIds: [...ses.suggestedIds, d.nudge.dishId] };
      setNudge(d.nudge);
    }
  }, []);

  // Apertura del menu.
  useEffect(() => {
    const t = setTimeout(() => attempt({ type: 'open' }), OPEN_NUDGE_DELAY_MS);
    return () => { clearTimeout(t); clearTimeout(retry.current); };
  }, [attempt]);

  // ♡ e cambi dell'ordine, da qualunque punto (slide, dettagli, vino, assistente, lista).
  const previous = useRef(order);
  useEffect(() => {
    if (previous.current === order) return;
    const before = new Set(previous.current.map(l => l.dishId));
    previous.current = order;
    const added = order.filter(l => !before.has(l.dishId));
    attempt(added.length === 1 ? { type: 'favorite', dishId: added[0].dishId } : { type: 'orderChanged' });
  }, [order, attempt]);

  // Pannello chiuso: si riprova l'evento rimasto in attesa.
  useEffect(() => {
    if (!paused && pending.current) attempt(pending.current);
  }, [paused, attempt]);

  const markScroll = useCallback(() => { session.current.lastScrollAt = Date.now(); }, []);
  const dismiss = useCallback(() => setNudge(null), []);

  // Mai una nota su un piatto che nel frattempo è esaurito, eliminato o escluso dai filtri.
  const dish = nudge ? dishById(menu, nudge.dishId) : undefined;
  const shown = nudge && dish && dish.available && matchesFilters(dish, filters) ? nudge : null;
  // Una nota diventata non valida si scarta del tutto: non deve ricomparire più tardi, fuori dalle
  // regole di tempo, se il piatto torna disponibile o il filtro viene tolto.
  useEffect(() => { if (nudge && !shown) setNudge(null); }, [nudge, shown]);

  return { nudge: shown, dismiss, markScroll };
}

interface NudgeToastProps {
  nudge: Nudge;
  onOpen: (dishId: string) => void;
  onDismiss: () => void;
}

/** Messaggio del Maître sopra la barra dell'assistente: resta finché non si chiude con ✕ o con uno swipe. */
export function NudgeToast({ nudge, onOpen, onDismiss }: NudgeToastProps) {
  const [leaving, setLeaving] = useState(false);
  const exit = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  const leave = useCallback(() => {
    setLeaving(true);
    clearTimeout(exit.current);
    exit.current = setTimeout(() => dismissRef.current(), EXIT_MS);
  }, []);

  // Resta fisso: lo chiude solo il cliente (✕, swipe) oppure ClientApp quando scorre o cambia pagina.
  useEffect(() => () => clearTimeout(exit.current), []);

  // Swipe di lato o in giù per chiuderla.
  const note = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const onPointerDown = (e: PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || !note.current) return;
    const dx = e.clientX - d.x;
    const dy = Math.max(0, e.clientY - d.y);
    if (Math.abs(dx) > 6 || dy > 6) d.moved = true;
    note.current.style.transition = 'none';
    note.current.style.transform = Math.abs(dx) > dy ? `translateX(${dx}px)` : `translateY(${dy}px)`;
  };
  const onPointerEnd = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || !note.current) return;
    note.current.style.transition = '';
    note.current.style.transform = '';
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) >= SWIPE_DISMISS_PX || dy >= SWIPE_DISMISS_PX) leave();
    // Il click che segue un trascinamento non deve aprire il piatto.
    if (!d.moved) drag.current = null;
    else setTimeout(() => { drag.current = null; }, 0);
  };

  const open = () => {
    if (drag.current?.moved || leaving) return;
    onOpen(nudge.dishId);
    leave();
  };

  return (
    <div
      ref={note}
      className={`nudge glass${leaving ? ' is-leaving' : ''}`}
      role="status"
      data-testid="nudge"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onPointerLeave={onPointerEnd}
    >
      <button type="button" className="nudge__text" onClick={open}>
        <span className="nudge__eyebrow">Il Maître consiglia</span>
        <span className="nudge__body">
          {/* Prima i tre puntini («sta scrivendo»), poi il consiglio parola per parola: tutto in CSS, il testo è già nel DOM. */}
          <span className="nudge__typing" aria-hidden="true"><i /><i /><i /></span>
          <span className="nudge__msg">
            {nudge.text.split(' ').map((w, i) => (
              <Fragment key={i}>
                {i > 0 && ' '}
                <span className="nudge__w" style={{ '--n': i } as CSSProperties}>{w}</span>
              </Fragment>
            ))}
          </span>
        </span>
      </button>
      <button type="button" className="nudge__close" aria-label="Chiudi il suggerimento" onClick={leave}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>
      </button>
    </div>
  );
}

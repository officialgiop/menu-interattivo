import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { dishById, isOffered, NO_FILTERS, visibleCategories, visibleDishes, wineFor, winesFor } from '../domain/selectors';
import type { Filters } from '../domain/types';
import { ALLERGENS } from '../domain/allergens';
import { readableTextOn } from '../domain/color';
import { useOrder } from '../store/orderStore';
import { useMenu } from '../store/useMenu';
import { AssistantSheet } from './AssistantSheet';
import { DishDetailsSheet } from './DishDetailsSheet';
import { ImmersiveView } from './ImmersiveView';
import { Icons } from './DishSlide';
import { ListView } from './ListView';
import type { MenuView } from './ViewSwitch';
import { IndexSheet, OFFERS_TAB } from './IndexSheet';
import { NudgeToast, useNudges } from './NudgeToast';
import { OrderSheet } from './OrderSheet';
import { Welcome } from './Welcome';
import { WineSheet } from './WineSheet';
import './client.css';

export const FILTERS_KEY = 'menu-demo:filters';
export const VIEW_KEY = 'menu-demo:view';

function loadView(): MenuView {
  try { if (sessionStorage.getItem(VIEW_KEY) === 'list') return 'list'; } catch { /* sessione non disponibile */ }
  return 'scroll';
}

export interface ClientState {
  screen: 'welcome' | 'immersive';
  categoryId: string | null;
  dishIndex: number;
  filters: Filters;
  /** Vista del menu: a scorrimento (predefinita) o a lista. */
  view: MenuView;
}

/** Pannello aperto sopra la schermata. */
export type OpenSheet =
  | { kind: 'index'; tab: string }
  | { kind: 'details'; dishId: string; /** Aperta dalla slide: la foto è già lì sopra, non si ripete. */ noPhoto?: boolean }
  | { kind: 'wine'; dishId: string }
  | { kind: 'order' }
  | { kind: 'assistant' }
  | null;

function loadFilters(): Filters {
  try {
    const raw = sessionStorage.getItem(FILTERS_KEY);
    if (raw) {
      const f = JSON.parse(raw) as Partial<Filters>;
      return {
        glutenFree: f.glutenFree === true, lactoseFree: f.lactoseFree === true,
        vegetarian: f.vegetarian === true, vegan: f.vegan === true,
        avoid: Array.isArray(f.avoid) ? f.avoid.filter(id => ALLERGENS.some(a => a.id === id)) : [],
      };
    }
  } catch { /* sessione non disponibile o dato rovinato */ }
  return NO_FILTERS;
}

function saveFilters(f: Filters): void {
  try { sessionStorage.setItem(FILTERS_KEY, JSON.stringify(f)); } catch { /* resta in memoria */ }
}

export type TabId = 'menu' | 'list';

interface TabBarProps {
  /** Voce evidenziata. */
  current: TabId | null;
  /** Sulla home la barra non c'è: restano solo le note del Maître. */
  showBar: boolean;
  onMenu: () => void;
  /** Apre il Maître; con una domanda, la invia subito. */
  onMaitre: (question?: string) => void;
  onList: () => void;
  /** Nota dei suggerimenti del Maître, sopra la barra. */
  children?: ReactNode;
}

/** Il campo per scrivere al Maître, sempre in vista. La «M» (o l'invio a vuoto) apre il percorso guidato. */
function AskBar({ onMaitre }: { onMaitre: (question?: string) => void }) {
  const [text, setText] = useState('');
  return (
    <form
      className="dock-ask"
      onSubmit={e => {
        e.preventDefault();
        const q = text.trim();
        setText('');
        (document.activeElement as HTMLElement | null)?.blur();
        onMaitre(q || undefined);
      }}
    >
      <button type="button" className="dock-ask__mark" aria-label="Chiedi al Maître…" onClick={() => onMaitre()}>M</button>
      <input
        className="dock-ask__input" type="text" value={text} onChange={e => setText(e.target.value)}
        placeholder="Cerca o chiedi al Maître" aria-label="Scrivi al Maître" enterKeyHint="send" autoComplete="off"
      />
      <button type="submit" className="dock-ask__send" onMouseDown={e => e.preventDefault()} aria-label="Invia al Maître" hidden={text.trim() === ''}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5" /></svg>
      </button>
    </form>
  );
}

/** Barra in basso: il selettore Foto / Lista e, sulla stessa riga, il campo per il Maître. */
export function TabBar(p: TabBarProps) {
  const item = (id: TabId, label: string, icon: ReactNode, onClick: () => void) => (
    <button
      type="button"
      className={`viewseg__item${p.current === id ? ' is-current' : ''}`}
      aria-label={`Menu ${label.toLowerCase()}`}
      aria-current={p.current === id ? 'page' : undefined}
      onClick={onClick}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
  return (
    <div className="assistant-dock">
      {p.children && <div className="assistant-dock__nudge">{p.children}</div>}
      {p.showBar && (
        <nav className="tabbar" aria-label="Navigazione principale">
          {/* Due modi di vedere lo stesso menu: la voce attiva è evidenziata. */}
          <div className="viewseg" role="group" aria-label="Menu">
            <span className="viewseg__title" aria-hidden="true">Menu</span>
            {item('menu', 'Foto', Icons.photo(), p.onMenu)}
            {item('list', 'Lista', Icons.list(), p.onList)}
          </div>
          <AskBar onMaitre={p.onMaitre} />
        </nav>
      )}
    </div>
  );
}

export function ClientApp() {
  const menu = useMenu();
  const [state, setState] = useState<ClientState>(() => ({
    screen: 'welcome', categoryId: null, dishIndex: 0, filters: loadFilters(), view: loadView(),
  }));
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const closeSheet = () => setSheet(null);

  // Schede aperte sopra i dettagli (un contorno, un vino abbinato): chiudendole si torna esattamente al punto di partenza.
  const [overlays, setOverlays] = useState<Array<{ kind: 'details' | 'wine'; dishId: string }>>([]);
  useEffect(() => { setOverlays([]); }, [sheet]);
  // Il titolo della scheda del browser porta il nome del locale.
  useEffect(() => { document.title = `${menu.identity.name} · Menu`; }, [menu.identity.name]);
  const pushDish = (dishId: string) => setOverlays(o => [...o, { kind: 'details', dishId }]);
  const pushWine = (dishId: string) => { setSeenWine(prev => new Set(prev).add(dishId)); setOverlays(o => [...o, { kind: 'wine', dishId }]); };
  const popOverlay = () => setOverlays(o => o.slice(0, -1));
  // Se il ristoratore toglie un piatto o un vino mentre la sua scheda è aperta sopra, quella scheda sparisce da sola.
  const overlayGone = (o: { kind: string; dishId: string }) => {
    const d = dishById(menu, o.dishId);
    return !d || (o.kind === 'wine' && winesFor(menu, d).length === 0);
  };
  const hasGone = overlays.some(overlayGone);
  useEffect(() => { if (hasGone) setOverlays(o => o.filter(x => !overlayGone(x))); }, [hasGone]); // eslint-disable-line react-hooks/exhaustive-deps

  // Primo o secondo salvato con un vino consigliato: il suo 🍷 lampeggia, finché il cliente non lo apre
  // o non mette il vino in ordine.
  const order = useOrder();
  const [seenWine, setSeenWine] = useState<ReadonlySet<string>>(new Set());
  const wineHintIds = new Set<string>();
  for (const line of order) {
    const d = dishById(menu, line.dishId);
    const course = d && menu.categories.find(c => c.id === d.categoryId)?.course;
    if (!d || !(course === 'antipasto' || course === 'primo' || course === 'secondo') || seenWine.has(d.id)) continue;
    const w = wineFor(menu, d);
    if (w && isOffered(menu, w) && !order.some(l => l.dishId === w.id)) wineHintIds.add(d.id);
  }

  useEffect(() => { document.title = `${menu.identity.name} · Menu`; }, [menu.identity.name]);

  const categories = visibleCategories(menu);
  const categoryId = categories.some(c => c.id === state.categoryId) ? state.categoryId! : categories[0]?.id ?? null;

  const setFilters = (filters: Filters) => {
    saveFilters(filters);
    setState(s => ({ ...s, filters, dishIndex: 0 }));
  };
  const setView = (view: MenuView) => {
    try { sessionStorage.setItem(VIEW_KEY, view); } catch { /* resta in memoria */ }
    setState(s => ({ ...s, view }));
  };
  const enterCategory = (id: string, view?: MenuView) => {
    if (view) setView(view);
    setState(s => ({ ...s, screen: 'immersive', categoryId: id, dishIndex: 0 }));
  };

  /**
   * Porta al piatto nella vista immersiva; se i filtri lo nascondono, o non è in carta (esaurito,
   * categoria nascosta), ne apre i dettagli: mai dentro una categoria nascosta.
   */
  const openDish = (dishId: string) => {
    const d = dishById(menu, dishId);
    if (!d) return;
    if (!isOffered(menu, d)) { setSheet({ kind: 'details', dishId }); return; }
    const pos = visibleDishes(menu, d.categoryId, state.filters).findIndex(v => v.id === dishId);
    if (pos === -1) { setSheet({ kind: 'details', dishId }); return; }
    setState(s => ({ ...s, screen: 'immersive', categoryId: d.categoryId, dishIndex: pos }));
    closeSheet();
  };

  /**
   * Un vino consigliato (dal suggerimento, dal Maître, dal percorso o dall'ordine) si apre nella sua
   * scheda, come i dettagli di un piatto, senza portare il cliente nel menu dei vini. Dall'indice,
   * dove si sfogliano i vini, resta `openDish`.
   */
  const showDish = (dishId: string) => {
    if (dishById(menu, dishId)?.wine) setSheet({ kind: 'details', dishId });
    else openDish(dishId);
  };

  const [request, setRequest] = useState<{ q: string; n: number } | null>(null);
  const openWine = (id: string) => { setSeenWine(prev => new Set(prev).add(id)); setSheet({ kind: 'wine', dishId: id }); };

  const detailsDish = sheet?.kind === 'details' ? dishById(menu, sheet.dishId) ?? null : null;
  const wineDish = sheet?.kind === 'wine' ? dishById(menu, sheet.dishId) : undefined;
  const wines = wineDish ? winesFor(menu, wineDish) : [];

  // Il ristoratore può togliere il contenuto di un pannello aperto (vino esaurito, piatto
  // eliminato): il pannello si chiude e la vista torna subito a rispondere a swipe e frecce.
  const stale = (sheet?.kind === 'wine' && wines.length === 0) || (sheet?.kind === 'details' && !detailsDish);
  const openSheet: OpenSheet = stale ? null : sheet;
  useEffect(() => { if (stale) setSheet(null); }, [stale]);

  // Suggerimenti spontanei: mai sopra un pannello aperto, mai durante uno scorrimento.
  const nudges = useNudges(menu, state.filters, openSheet !== null);

  // Il messaggio del Maître resta finché il cliente non lo chiude, scorre o cambia pagina.
  const onScroll = () => { nudges.markScroll(); nudges.dismiss(); };
  const { screen, categoryId: pageCategory, dishIndex } = state;
  const panelOpen = openSheet !== null;
  useEffect(() => { nudges.dismiss(); }, [screen, pageCategory, dishIndex, state.view]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (panelOpen) nudges.dismiss(); }, [panelOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const inMenu = state.screen === 'immersive' && categoryId !== null;
  const tabCurrent: TabId | null = !inMenu ? null : state.view === 'list' ? 'list' : 'menu';

  const rootStyle = { '--accent': menu.identity.accent, '--on-accent': readableTextOn(menu.identity.accent) } as CSSProperties;

  return (
    <div className="client" data-testid="client-root" style={rootStyle} onScrollCapture={onScroll}>
      {state.screen === 'welcome' || !categoryId ? (
        <Welcome
          filters={state.filters}
          onFiltersChange={setFilters}
          onEnterCategory={enterCategory}
          onOpenDish={openDish}
          onOpenOffers={() => setSheet({ kind: 'index', tab: OFFERS_TAB })}
          onOpenOrder={() => setSheet({ kind: 'order' })}
        />
      ) : state.view === 'list' ? (
        <ListView
          categoryId={categoryId}
          filters={state.filters}
          onFiltersChange={setFilters}
          onCategory={id => setState(s => ({ ...s, categoryId: id, dishIndex: 0 }))}
          onHome={() => setState(s => ({ ...s, screen: 'welcome' }))}
          onOpenOrder={() => setSheet({ kind: 'order' })}
          onPickDish={id => setSheet({ kind: 'details', dishId: id })}
        />
      ) : (
        <ImmersiveView
          categoryId={categoryId}
          dishIndex={state.dishIndex}
          filters={state.filters}
          keyboard={openSheet === null}
          onCategory={id => setState(s => ({ ...s, categoryId: id, dishIndex: 0 }))}
          onDishIndex={i => setState(s => ({ ...s, dishIndex: i }))}
          onClearFilters={() => setFilters(NO_FILTERS)}
          onHome={() => setState(s => ({ ...s, screen: 'welcome' }))}
          onOpenOrder={() => setSheet({ kind: 'order' })}
          onOpenDetails={id => setSheet({ kind: 'details', dishId: id, noPhoto: true })}
          onOpenWine={openWine}
          wineHintIds={wineHintIds}
          onScrollActivity={onScroll}
        />
      )}

      {/* Ogni consiglio (nota sopra la barra) si apre come scheda sopra la slide corrente, come i dettagli: mai un cambio di menu. */}
      <TabBar
        showBar={inMenu}
        current={tabCurrent}
        onMenu={() => { closeSheet(); enterCategory(categoryId ?? categories[0]?.id ?? '', 'scroll'); }}
        onMaitre={q => {
          if (q) setRequest(r => ({ q, n: (r?.n ?? 0) + 1 }));
          setSheet({ kind: 'assistant' });
        }}
        onList={() => { closeSheet(); enterCategory(categoryId ?? categories[0]?.id ?? '', 'list'); }}
      >
        {nudges.nudge && (
          <NudgeToast key={nudges.nudge.id} nudge={nudges.nudge} onOpen={id => setSheet({ kind: 'details', dishId: id })} onDismiss={nudges.dismiss} />
        )}
      </TabBar>

      <IndexSheet
        open={sheet?.kind === 'index'}
        onClose={closeSheet}
        initialTab={sheet?.kind === 'index' ? sheet.tab : categoryId ?? OFFERS_TAB}
        filters={state.filters}
        onFiltersChange={setFilters}
        onPickDish={openDish}
      />
      <DishDetailsSheet dish={detailsDish} noPhoto={sheet?.kind === 'details' && sheet.noPhoto === true} onClose={closeSheet} onOpenDish={pushDish} onOpenWine={pushWine} covered={overlays.length > 0} />
      <WineSheet pairing={wineDish && wines.length > 0 ? { dish: wineDish, wines } : null} onClose={closeSheet} />

      {overlays.map((o, i) => {
        const d = dishById(menu, o.dishId) ?? null;
        const top = i === overlays.length - 1;
        if (o.kind === 'wine') {
          const ws = d ? winesFor(menu, d) : [];
          return <WineSheet key={i} pairing={d && ws.length > 0 ? { dish: d, wines: ws } : null} onClose={popOverlay} covered={!top} stacked />;
        }
        return <DishDetailsSheet key={i} dish={d} onClose={popOverlay} onOpenDish={pushDish} onOpenWine={pushWine} covered={!top} stacked />;
      })}

      <OrderSheet open={sheet?.kind === 'order'} onClose={closeSheet} onOpenDish={showDish} />
      <AssistantSheet request={request} open={sheet?.kind === 'assistant'} onClose={closeSheet} onOpenDish={showDish} />
    </div>
  );
}

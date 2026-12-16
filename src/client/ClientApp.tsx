import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { dishById, isOffered, needsPhrase, NO_FILTERS, recommendable, visibleCategories, visibleDishes, wineFor, winesFor } from '../domain/selectors';
import type { Filters } from '../domain/types';
import { ALLERGENS } from '../domain/allergens';
import { readableTextOn } from '../domain/color';
import { useOrder } from '../store/orderStore';
import { useMenu } from '../store/useMenu';
import { AssistantSheet } from './AssistantSheet';
import { DishDetailsSheet } from './DishDetailsSheet';
import { ImmersiveView } from './ImmersiveView';
import { ListView } from './ListView';
import type { MenuView } from './ViewSwitch';
import { IndexSheet, OFFERS_TAB } from './IndexSheet';
import { MaitreMark } from './MaitreMark';
import { NudgeToast, useNudges } from './NudgeToast';
import { Icons } from './DishSlide';
import { Sheet } from './Sheet';
import { FilterChips } from './FilterChips';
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
  | { kind: 'filters' }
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

interface TabBarProps {
  /** Sulla home la barra non c'è: restano solo le note del Maître. */
  showBar: boolean;
  onMaitre: () => void;
  /** Nota dei suggerimenti del Maître, sopra la barra. */
  children?: ReactNode;
}

/** Il Maître si presenta e chiede come può essere utile; un tocco apre domande guidate e ricerca. */
function AskBar({ onMaitre }: { onMaitre: () => void }) {
  return (
    <button type="button" className="dock-ask" aria-label="Chiedi al Maître…" onClick={onMaitre}>
      <MaitreMark />
      <span className="dock-ask__text">
        <span className="dock-ask__who">Il tuo Maître</span>
        <span className="dock-ask__typed">Come posso esserti utile…</span>
      </span>
      <span className="dock-ask__search" aria-hidden="true">{Icons.search()}</span>
    </button>
  );
}

/** Barra in basso: il Maître, a tutta larghezza. */
export function TabBar(p: TabBarProps) {
  return (
    <div className="assistant-dock">
      {p.children && <div className="assistant-dock__nudge">{p.children}</div>}
      {p.showBar && (
        <div className="tabbar">
          <AskBar onMaitre={p.onMaitre} />
        </div>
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
    return !d || (o.kind === 'wine' && winesFor(recommendable(menu, state.filters), d).length === 0);
  };
  const hasGone = overlays.some(overlayGone);
  useEffect(() => { if (hasGone) setOverlays(o => o.filter(x => !overlayGone(x))); }, [hasGone]); // eslint-disable-line react-hooks/exhaustive-deps

  // Primo o secondo salvato con un vino consigliato: il suo 🍷 lampeggia, finché il cliente non lo apre
  // o non mette il vino in ordine.
  const order = useOrder();
  // Ciò che si può consigliare con i filtri accesi (abbinamenti, vini, suggerimenti).
  const safe = recommendable(menu, state.filters);
  const [seenWine, setSeenWine] = useState<ReadonlySet<string>>(new Set());
  const wineHintIds = new Set<string>();
  for (const line of order) {
    const d = dishById(menu, line.dishId);
    const course = d && menu.categories.find(c => c.id === d.categoryId)?.course;
    if (!d || !(course === 'antipasto' || course === 'primo' || course === 'secondo') || seenWine.has(d.id)) continue;
    const w = wineFor(safe, d);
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

  const openWine = (id: string) => { setSeenWine(prev => new Set(prev).add(id)); setSheet({ kind: 'wine', dishId: id }); };

  const detailsDish = sheet?.kind === 'details' ? dishById(menu, sheet.dishId) ?? null : null;
  const wineDish = sheet?.kind === 'wine' ? dishById(menu, sheet.dishId) : undefined;
  const wines = wineDish ? winesFor(safe, wineDish) : [];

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
  const switchView = (view: MenuView) => { closeSheet(); enterCategory(categoryId ?? categories[0]?.id ?? '', view); };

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
          onView={switchView}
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
          onView={switchView}
          dishIndex={state.dishIndex}
          filters={state.filters}
          keyboard={openSheet === null}
          onCategory={id => setState(s => ({ ...s, categoryId: id, dishIndex: 0 }))}
          onDishIndex={i => setState(s => ({ ...s, dishIndex: i }))}
          onClearFilters={() => setFilters(NO_FILTERS)}
          onHome={() => setState(s => ({ ...s, screen: 'welcome' }))}
          onOpenOrder={() => setSheet({ kind: 'order' })}
          onOpenFilters={() => setSheet({ kind: 'filters' })}
          onOpenDetails={id => setSheet({ kind: 'details', dishId: id, noPhoto: true })}
          onOpenWine={openWine}
          wineHintIds={wineHintIds}
          onScrollActivity={onScroll}
        />
      )}

      {/* Ogni consiglio (nota sopra la barra) si apre come scheda sopra la slide corrente, come i dettagli: mai un cambio di menu. */}
      <TabBar
        showBar={inMenu}
        onMaitre={() => setSheet({ kind: 'assistant' })}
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
      <DishDetailsSheet filters={state.filters} dish={detailsDish} noPhoto={sheet?.kind === 'details' && sheet.noPhoto === true} onClose={closeSheet} onOpenDish={pushDish} onOpenWine={pushWine} covered={overlays.length > 0} />
      <WineSheet needs={needsPhrase(state.filters)} pairing={wineDish && wines.length > 0 ? { dish: wineDish, wines } : null} onClose={closeSheet} />

      {overlays.map((o, i) => {
        const d = dishById(menu, o.dishId) ?? null;
        const top = i === overlays.length - 1;
        if (o.kind === 'wine') {
          const ws = d ? winesFor(safe, d) : [];
          return <WineSheet key={i} needs={needsPhrase(state.filters)} pairing={d && ws.length > 0 ? { dish: d, wines: ws } : null} onClose={popOverlay} covered={!top} stacked />;
        }
        return <DishDetailsSheet key={i} filters={state.filters} dish={d} onClose={popOverlay} onOpenDish={pushDish} onOpenWine={pushWine} covered={!top} stacked />;
      })}

      <OrderSheet open={sheet?.kind === 'order'} onClose={closeSheet} onOpenDish={showDish} />
      <Sheet open={sheet?.kind === 'filters'} onClose={closeSheet} title="Filtri">
        <div className="filter-sheet">
          <FilterChips value={state.filters} onChange={setFilters} />
          <button type="button" className="btn btn--accent btn--block" onClick={closeSheet}>Mostra il menu</button>
        </div>
      </Sheet>
      <AssistantSheet filters={state.filters} open={sheet?.kind === 'assistant'} onClose={closeSheet} onOpenDish={showDish} />
    </div>
  );
}

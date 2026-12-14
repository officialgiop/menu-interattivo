import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { dishById, NO_FILTERS, visibleCategories, visibleDishes, wineFor } from '../domain/selectors';
import type { Filters } from '../domain/types';
import { useMenu } from '../store/useMenu';
import { DishDetailsSheet } from './DishDetailsSheet';
import { ImmersiveView } from './ImmersiveView';
import { IndexSheet, OFFERS_TAB } from './IndexSheet';
import { Welcome } from './Welcome';
import { Sheet } from './Sheet';
import { WineSheet } from './WineSheet';
import './client.css';

export const FILTERS_KEY = 'menu-demo:filters';

export interface ClientState {
  screen: 'welcome' | 'immersive';
  categoryId: string | null;
  dishIndex: number;
  filters: Filters;
}

/** Pannello aperto sopra la schermata. `order` e `assistant` sono collegati in Task 9. */
export type OpenSheet =
  | { kind: 'index'; tab: string }
  | { kind: 'details'; dishId: string }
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
      };
    }
  } catch { /* sessione non disponibile o dato rovinato */ }
  return NO_FILTERS;
}

function saveFilters(f: Filters): void {
  try { sessionStorage.setItem(FILTERS_KEY, JSON.stringify(f)); } catch { /* resta in memoria */ }
}

/**
 * Barra "Chiedi al sommelier…" in basso. Per ora è un segnaposto: Task 9 collega `onOpen`
 * all'assistente e mette la nota dei suggerimenti in `children`, sopra la barra.
 */
export function AssistantBar({ onOpen, children }: { onOpen: () => void; children?: ReactNode }) {
  return (
    <div className="assistant-dock">
      {children}
      <button type="button" className="assistant-bar glass" onClick={onOpen}>
        <span className="assistant-bar__dot" aria-hidden="true" />
        Chiedi al sommelier…
      </button>
    </div>
  );
}

export function ClientApp() {
  const menu = useMenu();
  const [state, setState] = useState<ClientState>(() => ({
    screen: 'welcome', categoryId: null, dishIndex: 0, filters: loadFilters(),
  }));
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const closeSheet = () => setSheet(null);

  useEffect(() => { document.title = `${menu.identity.name} · Menu`; }, [menu.identity.name]);

  const categories = visibleCategories(menu);
  const categoryId = categories.some(c => c.id === state.categoryId) ? state.categoryId! : categories[0]?.id ?? null;

  const setFilters = (filters: Filters) => {
    saveFilters(filters);
    setState(s => ({ ...s, filters, dishIndex: 0 }));
  };
  const enterCategory = (id: string) => setState(s => ({ ...s, screen: 'immersive', categoryId: id, dishIndex: 0 }));

  /** Porta al piatto nella vista immersiva; se i filtri lo nascondono ne apre i dettagli. */
  const openDish = (dishId: string) => {
    const d = dishById(menu, dishId);
    if (!d) return;
    const pos = visibleDishes(menu, d.categoryId, state.filters).findIndex(v => v.id === dishId);
    if (pos === -1) { setSheet({ kind: 'details', dishId }); return; }
    setState(s => ({ ...s, screen: 'immersive', categoryId: d.categoryId, dishIndex: pos }));
    closeSheet();
  };

  const detailsDish = sheet?.kind === 'details' ? dishById(menu, sheet.dishId) ?? null : null;
  const wineDish = sheet?.kind === 'wine' ? dishById(menu, sheet.dishId) : undefined;
  const wine = wineDish ? wineFor(menu, wineDish) : null;

  // Il ristoratore può togliere il contenuto di un pannello aperto (vino esaurito, piatto
  // eliminato): il pannello si chiude e la vista torna subito a rispondere a swipe e frecce.
  const stale = (sheet?.kind === 'wine' && !wine) || (sheet?.kind === 'details' && !detailsDish);
  const openSheet: OpenSheet = stale ? null : sheet;
  useEffect(() => { if (stale) setSheet(null); }, [stale]);

  const rootStyle = { '--accent': menu.identity.accent } as CSSProperties;

  return (
    <div className="client" style={rootStyle}>
      {state.screen === 'welcome' || !categoryId ? (
        <Welcome
          filters={state.filters}
          onFiltersChange={setFilters}
          onEnterCategory={enterCategory}
          onOpenDish={openDish}
          onOpenOffers={() => setSheet({ kind: 'index', tab: OFFERS_TAB })}
          onOpenOrder={() => setSheet({ kind: 'order' })}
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
          onOpenIndex={() => setSheet({ kind: 'index', tab: categoryId })}
          onOpenDetails={id => setSheet({ kind: 'details', dishId: id })}
          onOpenWine={id => setSheet({ kind: 'wine', dishId: id })}
          onOpenOrder={() => setSheet({ kind: 'order' })}
        />
      )}

      <AssistantBar onOpen={() => setSheet({ kind: 'assistant' })} />

      <IndexSheet
        open={sheet?.kind === 'index'}
        onClose={closeSheet}
        initialTab={sheet?.kind === 'index' ? sheet.tab : categoryId ?? OFFERS_TAB}
        filters={state.filters}
        onFiltersChange={setFilters}
        onPickDish={openDish}
      />
      <DishDetailsSheet dish={detailsDish} onClose={closeSheet} onOpenDish={openDish} />
      <WineSheet pairing={wineDish && wine ? { dish: wineDish, wine } : null} onClose={closeSheet} />

      {/* Segnaposto: Task 9 li sostituisce con OrderSheet e AssistantSheet. */}
      <Sheet open={sheet?.kind === 'order'} onClose={closeSheet} title="Il mio ordine">
        <p className="details__muted">In arrivo.</p>
      </Sheet>
      <Sheet open={sheet?.kind === 'assistant'} onClose={closeSheet} title="Chiedi al sommelier">
        <p className="details__muted">In arrivo.</p>
      </Sheet>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { ALLERGEN_DISCLAIMER, SHOW_ALLERGEN_DISCLAIMER } from '../domain/allergens';
import { formatAmount } from '../domain/format';
import { activeOffers, dishById, emptyCategoryMessage, isOffered, menuDishes, searchDishes, visibleCategories, visibleDishes } from '../domain/selectors';
import type { Dish, Filters } from '../domain/types';
import { useMenu } from '../store/useMenu';
import { AllergenIcons, Icons } from './DishSlide';
import { FilterChips } from './FilterChips';
import { centerInStrip } from './ImmersiveView';
import { MediaThumb } from './MediaView';
import { Sheet } from './Sheet';
import { ViewSwitch, type MenuView } from './ViewSwitch';

export const OFFERS_TAB = 'offerte';

interface IndexSheetProps {
  open: boolean;
  onClose: () => void;
  /** Scheda aperta all'inizio: una categoria o `OFFERS_TAB`. */
  initialTab: string;
  filters: Filters;
  onFiltersChange: (f: Filters) => void;
  onPickDish: (dishId: string) => void;
}

interface IndexSheetViewProps { view: MenuView; onView: (v: MenuView) => void }

/** Lista compatta per chi sa già cosa vuole: filtri, schede delle categorie e delle offerte. */
export function IndexSheet({ open, onClose, view, onView, ...rest }: IndexSheetProps & IndexSheetViewProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Indice" eyebrow="Il menu">
      <div className="index__view"><ViewSwitch view={view} onChange={v => { onView(v); onClose(); }} /></div>
      <IndexBody {...rest} />
    </Sheet>
  );
}

export function IndexBody({ initialTab, filters, onFiltersChange, onPickDish, onTabChange, hint }: Omit<IndexSheetProps, 'open' | 'onClose'> & { onTabChange?: (tabId: string) => void; /** Frase d'aiuto sopra le righe dei piatti. */ hint?: string }) {
  const menu = useMenu();
  const categories = visibleCategories(menu);
  const offers = activeOffers(menu);
  const [tab, setTab] = useState(initialTab);
  const current = tab === OFFERS_TAB ? null : categories.find(c => c.id === tab) ?? categories[0] ?? null;
  const tabId = current ? current.id : OFFERS_TAB;

  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => { centerInStrip(selected.current, 'smooth'); }, [tabId]);

  const tabs = [...categories.map(c => ({ id: c.id, name: c.name })), { id: OFFERS_TAB, name: 'Offerte' }];
  const dishes = current ? menuDishes(menu, current.id, filters) : [];
  const [query, setQuery] = useState('');
  const searching = query.trim().length > 0;
  const found = searching ? searchDishes(menu, query, filters) : [];

  return (
    <div className="index">
      <div className="index__sticky">
        <div className="search">
          <span className="search__icon" aria-hidden="true">{Icons.search()}</span>
          <input
            type="search"
            className="search__input"
            placeholder="Cerca un piatto o un ingrediente"
            aria-label="Cerca nel menu"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          {searching && <button type="button" className="search__clear" aria-label="Cancella la ricerca" onClick={() => setQuery('')}>✕</button>}
        </div>
        <FilterChips value={filters} onChange={onFiltersChange} />
        <div className="tabs" hidden={searching} role="tablist" aria-label="Categorie">
          {tabs.map(t => (
            <button
              key={t.id}
              ref={t.id === tabId ? selected : undefined}
              type="button"
              role="tab"
              aria-selected={t.id === tabId}
              className="tabs__tab"
              onClick={() => { setTab(t.id); onTabChange?.(t.id); }}
            >
              {t.name}
            </button>
          ))}
        </div>
      </div>

      {searching && (
        <div className="index__panel" aria-live="polite">
          {found.length === 0
            ? <p className="index__empty">Nessun piatto trovato per «{query.trim()}»</p>
            : <ul className="rows">{found.map(d => <li key={d.id}><DishRow dish={d} onPick={() => onPickDish(d.id)} /></li>)}</ul>}
        </div>
      )}
      <div role="tabpanel" className="index__panel" hidden={searching}>
        {current && dishes.length === 0 && <p className="index__empty">{emptyCategoryMessage(current, filters)}</p>}
        {current && dishes.length > 0 && hint && <p className="index__hint">{Icons.touch()}{hint}</p>}
        {current && dishes.length > 0 && (
          <ul className="rows">
            {dishes.map(d => <li key={d.id}><DishRow dish={d} note={d.available ? null : 'Finito per oggi'} onPick={d.available ? () => onPickDish(d.id) : undefined} /></li>)}
          </ul>
        )}

        {!current && offers.length === 0 && <p className="index__empty">Al momento non ci sono offerte attive</p>}
        {!current && offers.map(o => (
          <article key={o.id} className="offer">
            <header className="offer__head">
              <h3 className="offer__title">{o.title}</h3>
              <span className="offer__price">{formatAmount(o.price)}</span>
            </header>
            <p className="offer__desc">{o.description}</p>
            <ul className="rows rows--compact">
              {o.dishIds.map(id => {
                const d = dishById(menu, id);
                if (!d) return null;
                const visible = visibleDishes(menu, d.categoryId, filters).some(v => v.id === d.id);
                const note = !isOffered(menu, d) ? 'Non disponibile' : !visible ? 'Escluso dai filtri' : null;
                return (
                  <li key={id}>
                    <DishRow dish={d} note={note} onPick={note ? undefined : () => onPickDish(d.id)} />
                  </li>
                );
              })}
            </ul>
          </article>
        ))}
        {SHOW_ALLERGEN_DISCLAIMER && <p className="disclaimer index__disclaimer">{ALLERGEN_DISCLAIMER}</p>}
      </div>
    </div>
  );
}

function DishRow({ dish, note, onPick }: { dish: Dish; note?: string | null; onPick?: () => void }) {
  return (
    <button type="button" className={`row${dish.available ? '' : ' is-soldout'}`} onClick={onPick} disabled={!onPick}>
      <MediaThumb media={dish.media} title={dish.name} />
      <span className="row__main">
        <span className="row__name">
          {dish.dailySpecial && <span className="row__star" aria-label="Piatto del giorno">★ </span>}
          {dish.name}
        </span>
        {note
          ? <span className="row__note">{note}</span>
          : <span className="row__allergens"><AllergenIcons allergens={dish.allergens} /></span>}
      </span>
      <span className="row__price">
        {dish.wine
          ? <>
              {dish.wine.glassPrice !== null && <span>calice {formatAmount(dish.wine.glassPrice)}</span>}
              {dish.wine.bottlePrice !== null && <span>bottiglia {formatAmount(dish.wine.bottlePrice)}</span>}
            </>
          : dish.price !== null && formatAmount(dish.price)}
      </span>
      {onPick && <span className="row__chev" aria-hidden="true">{Icons.chevron()}</span>}
    </button>
  );
}

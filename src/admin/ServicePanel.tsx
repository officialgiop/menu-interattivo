import { useEffect, useRef, useState } from 'react';
import { dishPrice } from '../domain/format';
import type { Dish } from '../domain/types';
import { update } from '../store/menuStore';
import { useMediaUrl, useMenu } from '../store/useMenu';
import { DailySpecialForm } from './DailySpecialForm';
import { PriceEditor } from './PriceEditor';

/** Ogni tocco = una sola chiamata `update` sul piatto. */
function patchDish(id: string, mutate: (d: Dish) => void): void {
  update(s => {
    const d = s.dishes.find(x => x.id === id);
    if (d) mutate(d);
  });
}

function setDailySpecial(id: string, on: boolean): void {
  update(s => { s.dishes.forEach(d => { d.dailySpecial = on && d.id === id; }); });
}

function setPrice(id: string, price: number): void {
  patchDish(id, d => {
    if (!d.wine) d.price = price;
    else if (d.wine.glassPrice !== null) d.wine.glassPrice = price;
    else d.wine.bottlePrice = price;
  });
}

const normalize = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function ServicePanel() {
  const menu = useMenu();
  const categories = [...menu.categories].sort((a, b) => a.order - b.order);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  const q = normalize(query);
  const catName = new Map(categories.map(c => [c.id, c.name]));
  const catOrder = new Map(categories.map(c => [c.id, c.order]));
  const rows = (q
    ? menu.dishes.filter(d => normalize(d.name).includes(q))
    : menu.dishes.filter(d => d.categoryId === categoryId)
  ).sort((a, b) => (catOrder.get(a.categoryId) ?? 0) - (catOrder.get(b.categoryId) ?? 0) || a.order - b.order);

  const soldOut = menu.dishes.filter(d => !d.available).length;
  const hiddenCats = new Set(categories.filter(c => c.hidden).map(c => c.id));

  return (
    <section className="service" aria-label="Servizio">
      <div className="svc-top">
        <div className="svc-search">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            placeholder="Cerca un piatto"
            aria-label="Cerca un piatto"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          {query && <button type="button" className="a-icon" aria-label="Cancella ricerca" onClick={() => setQuery('')}>✕</button>}
        </div>
        {!q && (
          <div className="svc-tabs" role="tablist" aria-label="Categorie">
            {categories.map(c => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={c.id === categoryId}
                className="svc-tab"
                onClick={() => setCategoryId(c.id)}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="svc-summary">
        {q
          ? <span>{rows.length === 1 ? '1 risultato' : `${rows.length} risultati`}</span>
          : <span>{soldOut === 0 ? 'Tutto disponibile' : `${soldOut} ${soldOut === 1 ? 'piatto esaurito' : 'piatti esauriti'} in totale`}</span>}
      </div>

      {rows.length === 0
        ? <p className="svc-empty">{q ? 'Nessun piatto con questo nome' : 'Nessun piatto in questa categoria'}</p>
        : (
          <ul className="svc-list">
            {rows.map(d => (
              <DishRow key={d.id} dish={d} categoryName={q ? catName.get(d.categoryId) : undefined} hiddenCategory={hiddenCats.has(d.categoryId)} />
            ))}
          </ul>
        )}

      <button type="button" className="fab" onClick={() => setFormOpen(true)}>
        <span aria-hidden="true">+</span> Piatto del giorno
      </button>

      {formOpen && (
        <DailySpecialForm
          onClose={() => setFormOpen(false)}
          onSaved={dish => {
            setQuery('');
            setCategoryId(dish.categoryId);
            setNotice(`«${dish.name}» è il piatto del giorno`);
          }}
        />
      )}
      <div className="svc-notice" role="status" aria-live="polite">{notice && <span>{notice}</span>}</div>
    </section>
  );
}

function DishRow({ dish, categoryName, hiddenCategory = false }: { dish: Dish; categoryName?: string; hiddenCategory?: boolean }) {
  const image = dish.media.find(m => m.kind === 'image') ?? null;
  const thumb = useMediaUrl(image);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [menuOpen]);

  return (
    <li data-testid="service-row" className={`svc-row${dish.available ? '' : ' is-out'}`}>
      <div className="svc-thumb" aria-hidden="true">
        {thumb ? <img src={thumb} alt="" /> : <span>{dish.name.charAt(0)}</span>}
      </div>

      <div className="svc-main">
        <div className="svc-title">
          {dish.dailySpecial && <span className="svc-badge" role="img" aria-label="Piatto del giorno">★</span>}
          <span className="svc-name">{dish.name}</span>
        </div>
        {categoryName && <span className="svc-cat">{categoryName}</span>}
        {hiddenCategory && <span className="svc-hidden">Categoria nascosta</span>}
        <div className="svc-price">
          <PriceEditor value={dishPrice(dish)} onCommit={p => setPrice(dish.id, p)} />
          {dish.wine && <span className="svc-unit">{dish.wine.glassPrice !== null ? 'calice' : 'bottiglia'}</span>}
        </div>
      </div>

      <div className="svc-actions">
        <button
          type="button"
          role="switch"
          aria-checked={dish.available}
          aria-label={`Disponibile: ${dish.name}`}
          className="svc-switch"
          onClick={() => patchDish(dish.id, d => { d.available = !d.available; })}
        >
          <span className="track" aria-hidden="true"><span className="knob" /></span>
          <span className="svc-switch-label">{dish.available ? 'Disponibile' : 'Esaurito'}</span>
        </button>
        <button
          type="button"
          aria-pressed={dish.pushed}
          aria-label="Spingi"
          title="Spingi"
          className="a-icon svc-star"
          onClick={() => patchDish(dish.id, d => { d.pushed = !d.pushed; })}
        >
          {dish.pushed ? '★' : '☆'}
        </button>
        <div className="svc-more" ref={menuRef}>
          <button
            type="button"
            className="a-icon"
            aria-label="Altre azioni"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(o => !o)}
          >
            …
          </button>
          {menuOpen && (
            <div className="svc-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => { setDailySpecial(dish.id, !dish.dailySpecial); setMenuOpen(false); }}
              >
                {dish.dailySpecial ? 'Togli da piatto del giorno' : 'Rendi piatto del giorno'}
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

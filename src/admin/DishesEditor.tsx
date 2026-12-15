import { useMemo, useState } from 'react';
import { formatPrice } from '../domain/format';
import type { Dish } from '../domain/types';
import { newId } from '../store/ids';
import { update } from '../store/menuStore';
import { useMenu } from '../store/useMenu';
import { DishEditor } from './DishEditor';

type Editing = { dishId: string | null; categoryId?: string } | null;

const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function priceLabel(d: Dish): string {
  if (d.wine) {
    const parts = [d.wine.glassPrice !== null && `${formatPrice(d.wine.glassPrice)} calice`, d.wine.bottlePrice !== null && `${formatPrice(d.wine.bottlePrice)} bottiglia`];
    return parts.filter(Boolean).join(' · ');
  }
  return d.price === null ? '' : formatPrice(d.price);
}

/** Elenco piatti per categoria con filtro; crea, modifica, duplica, elimina, sposta. */
export function DishesEditor() {
  const { categories, dishes } = useMenu();
  const [editing, setEditing] = useState<Editing>(null);
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('');

  const sortedCats = useMemo(() => [...categories].sort((a, b) => a.order - b.order), [categories]);

  if (editing) {
    return <section className="editor" aria-label="Piatti"><DishEditor dishId={editing.dishId} initialCategoryId={editing.categoryId} onClose={() => setEditing(null)} /></section>;
  }

  const q = norm(query.trim());
  const groups = sortedCats
    .filter(c => !catFilter || c.id === catFilter)
    .map(c => ({
      cat: c,
      all: dishes.filter(d => d.categoryId === c.id).sort((a, b) => a.order - b.order),
    }))
    .map(g => ({ ...g, shown: g.all.filter(d => !q || norm(d.name).includes(q)) }))
    .filter(g => g.shown.length > 0 || (!q && g.all.length === 0));

  const move = (d: Dish, dir: -1 | 1) => update(s => {
    const list = s.dishes.filter(x => x.categoryId === d.categoryId).sort((a, b) => a.order - b.order);
    const i = list.findIndex(x => x.id === d.id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    list.forEach((x, k) => { x.order = k; });
  });

  const duplicate = (d: Dish) => update(s => {
    const inCat = s.dishes.filter(x => x.categoryId === d.categoryId);
    s.dishes.push({
      ...structuredClone(d), id: newId('d'), name: `${d.name} (copia)`, dailySpecial: false,
      order: Math.max(...inCat.map(x => x.order)) + 1,
    });
  });

  const remove = (d: Dish) => {
    if (!window.confirm(`Eliminare «${d.name}»? Non si può annullare.`)) return;
    update(s => {
      s.dishes = s.dishes.filter(x => x.id !== d.id);
      s.offers.forEach(o => { o.dishIds = o.dishIds.filter(id => id !== d.id); });
      s.dishes.forEach(x => {
        if (!x.pairing) return;
        if (x.pairing.wineId === d.id) x.pairing.wineId = null;
        if (x.pairing.sideId === d.id) x.pairing.sideId = null;
      });
    });
  };

  return (
    <section className="editor" aria-label="Piatti">
      <div className="editor-title">
        <h2>Piatti</h2>
        <button type="button" className="btn-primary compact" onClick={() => setEditing({ dishId: null, categoryId: catFilter || undefined })}>+ Nuovo piatto</button>
      </div>

      <div className="filter-row">
        <input type="search" placeholder="Cerca un piatto" aria-label="Cerca un piatto" value={query} onChange={e => setQuery(e.target.value)} />
        <select aria-label="Mostra la categoria" value={catFilter} onChange={e => setCatFilter(e.target.value)}>
          <option value="">Tutte le categorie</option>
          {sortedCats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {groups.length === 0 && <p className="empty">Nessun piatto trovato.</p>}
      {groups.map(({ cat, all, shown }) => (
        <div key={cat.id} className="group">
          <h3 className="group-title">{cat.name}{cat.hidden && <span className="pill">nascosta</span>}</h3>
          {all.length === 0 && <p className="empty">Nessun piatto in questa categoria.</p>}
          <ul className="row-list">
            {shown.map(d => {
              const pos = all.findIndex(x => x.id === d.id);
              return (
                <li key={d.id} className={`row${d.available ? '' : ' is-off'}`}>
                  <button type="button" className="row-main row-open" onClick={() => setEditing({ dishId: d.id })} aria-label={`Modifica ${d.name}`}>
                    <span className="row-name">{d.name}{d.dailySpecial && <span className="pill">del giorno</span>}{!d.available && <span className="pill off">esaurito</span>}</span>
                    <span className="row-sub">{priceLabel(d)}</span>
                  </button>
                  <div className="row-actions">
                    <button type="button" className="a-icon" disabled={pos === 0 || !!q} aria-label={`Sposta su ${d.name}`} onClick={() => move(d, -1)}>↑</button>
                    <button type="button" className="a-icon" disabled={pos === all.length - 1 || !!q} aria-label={`Sposta giù ${d.name}`} onClick={() => move(d, 1)}>↓</button>
                    <button type="button" className="btn-small" aria-label={`Duplica ${d.name}`} onClick={() => duplicate(d)}>Duplica</button>
                    <button type="button" className="btn-small danger" aria-label={`Elimina ${d.name}`} onClick={() => remove(d)}>Elimina</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}

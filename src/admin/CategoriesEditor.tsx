import { useState } from 'react';
import { update } from '../store/menuStore';
import { useMenu } from '../store/useMenu';
import type { Category } from '../domain/types';

function NameInput({ category }: { category: Category }) {
  const [text, setText] = useState(category.name);
  const [seen, setSeen] = useState(category.name);
  if (seen !== category.name) { setSeen(category.name); setText(category.name); }   // aggiornamento da un'altra scheda
  const commit = () => {
    const v = text.trim();
    if (!v) { setText(category.name); return; }
    if (v !== category.name) update(s => { s.categories.find(c => c.id === category.id)!.name = v; });
  };
  return (
    <input
      type="text" value={text} autoComplete="off" aria-label={`Nome della categoria ${category.name}`}
      onChange={e => setText(e.target.value)} onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
    />
  );
}

/** Rinomina, sposta su/giù, nascondi dal menu (i piatti restano nei dati). */
export function CategoriesEditor() {
  const { categories, dishes } = useMenu();
  const sorted = [...categories].sort((a, b) => a.order - b.order);

  const move = (id: string, dir: -1 | 1) => update(s => {
    const list = [...s.categories].sort((a, b) => a.order - b.order);
    const i = list.findIndex(c => c.id === id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    list.forEach((c, k) => { s.categories.find(x => x.id === c.id)!.order = k; });
  });
  const setHidden = (id: string, hidden: boolean) => update(s => { s.categories.find(c => c.id === id)!.hidden = hidden; });

  return (
    <section className="editor" aria-label="Categorie">
      <h2>Categorie</h2>
      <p className="hint">Scegli l'ordine in cui compaiono nel menu. Una categoria nascosta non si vede ai clienti, ma i suoi piatti restano salvati.</p>
      <ul className="row-list">
        {sorted.map((c, i) => (
          <li key={c.id} className={`row${c.hidden ? ' is-off' : ''}`}>
            <div className="row-main">
              <NameInput category={c} />
              <span className="row-sub">{dishes.filter(d => d.categoryId === c.id).length} piatti{c.hidden ? ' · nascosta' : ''}</span>
            </div>
            <div className="row-actions">
              <button type="button" className="a-icon" disabled={i === 0} aria-label={`Sposta su ${c.name}`} onClick={() => move(c.id, -1)}>↑</button>
              <button type="button" className="a-icon" disabled={i === sorted.length - 1} aria-label={`Sposta giù ${c.name}`} onClick={() => move(c.id, 1)}>↓</button>
              <button type="button" role="switch" aria-checked={!c.hidden} aria-label={`Mostra ${c.name} nel menu`}
                className="svc-switch" onClick={() => setHidden(c.id, !c.hidden)}>
                <span className="track"><span className="knob" /></span>
                <span className="svc-switch-label">{c.hidden ? 'Nascosta' : 'Visibile'}</span>
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

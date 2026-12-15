import { useState } from 'react';
import { ALLERGENS } from '../domain/allergens';
import type { AllergenId, Filters } from '../domain/types';

const CHIPS: { key: Exclude<keyof Filters, 'avoid'>; label: string; short: string }[] = [
  { key: 'glutenFree', label: 'Senza glutine', short: 'senza glutine' },
  { key: 'lactoseFree', label: 'Senza lattosio', short: 'senza lattosio' },
  { key: 'vegetarian', label: 'Vegetariano', short: 'vegetariano' },
  { key: 'vegan', label: 'Vegano', short: 'vegano' },
];

export function hasFilters(f: Filters): boolean {
  return CHIPS.some(c => f[c.key]) || (f.avoid?.length ?? 0) > 0;
}

/** "senza glutine, vegano" — per la barra del filtro attivo. */
export function filtersText(f: Filters): string {
  const avoid = (f.avoid ?? []).map(id => `senza ${ALLERGENS.find(a => a.id === id)?.label.toLowerCase() ?? id}`);
  return [...CHIPS.filter(c => f[c.key]).map(c => c.short), ...avoid].join(', ');
}

export function FilterChips({ value, onChange }: { value: Filters; onChange: (f: Filters) => void }) {
  const [open, setOpen] = useState(false);
  const avoid = value.avoid ?? [];
  const toggleAllergen = (id: AllergenId) =>
    onChange({ ...value, avoid: avoid.includes(id) ? avoid.filter(x => x !== id) : [...avoid, id] });
  return (
    <div className="filters">
      <div className="chips" role="group" aria-label="Filtri rapidi">
        {CHIPS.map(c => (
          <button
            key={c.key}
            type="button"
            className="chip chip--toggle"
            aria-pressed={value[c.key]}
            onClick={() => onChange({ ...value, [c.key]: !value[c.key] })}
          >
            {c.label}
          </button>
        ))}
        <button
          type="button"
          className={`chip chip--more${avoid.length > 0 ? ' is-active' : ''}`}
          aria-expanded={open}
          onClick={() => setOpen(o => !o)}
        >
          Allergeni{avoid.length > 0 ? ` (${avoid.length})` : ''} <span aria-hidden="true">{open ? '▴' : '▾'}</span>
        </button>
      </div>
      {open && (
        <div className="allergen-picker" role="group" aria-label="Escludi allergeni">
          <p className="allergen-picker__help">Tocca quelli da evitare: restano solo i piatti che non li contengono. Le icone sui piatti hanno lo stesso significato.</p>
          <div className="chips">
            {ALLERGENS.map(a => (
              <button
                key={a.id}
                type="button"
                className="chip chip--toggle chip--allergen"
                aria-pressed={avoid.includes(a.id)}
                onClick={() => toggleAllergen(a.id)}
              >
                <span aria-hidden="true">{a.icon}</span> {a.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

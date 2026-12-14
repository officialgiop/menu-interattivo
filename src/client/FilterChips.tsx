import type { Filters } from '../domain/types';

const CHIPS: { key: keyof Filters; label: string; short: string }[] = [
  { key: 'glutenFree', label: 'Senza glutine', short: 'senza glutine' },
  { key: 'lactoseFree', label: 'Senza lattosio', short: 'senza lattosio' },
  { key: 'vegetarian', label: 'Vegetariano', short: 'vegetariano' },
  { key: 'vegan', label: 'Vegano', short: 'vegano' },
];

export function hasFilters(f: Filters): boolean {
  return CHIPS.some(c => f[c.key]);
}

/** "senza glutine, vegano" — per la barra del filtro attivo. */
export function filtersText(f: Filters): string {
  return CHIPS.filter(c => f[c.key]).map(c => c.short).join(', ');
}

export function FilterChips({ value, onChange }: { value: Filters; onChange: (f: Filters) => void }) {
  return (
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
    </div>
  );
}

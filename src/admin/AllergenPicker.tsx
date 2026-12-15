import { ALLERGENS } from '../domain/allergens';
import type { AllergenId } from '../domain/types';

interface Props {
  value: AllergenId[] | null;
  onChange: (value: AllergenId[] | null) => void;
}

/**
 * Griglia dei 14 allergeni + "Nessuno". `null` = non ancora dichiarati ("Da dichiarare").
 * Togliere l'ultimo allergene riporta a "Da dichiarare": "Nessuno" va scelto esplicitamente.
 */
export function AllergenPicker({ value, onChange }: Props) {
  const toggle = (id: AllergenId) => {
    const current = value ?? [];
    const next = current.includes(id) ? current.filter(a => a !== id) : [...current, id];
    // Ordine stabile, come nell'elenco ufficiale.
    const ordered = ALLERGENS.map(a => a.id).filter(a => next.includes(a));
    onChange(ordered.length === 0 ? null : ordered);
  };

  const status = value === null
    ? 'Da dichiarare'
    : value.length === 0 ? 'Nessun allergene' : `${value.length} ${value.length === 1 ? 'allergene' : 'allergeni'}`;

  return (
    <div className="allergen-picker" role="group" aria-label="Allergeni">
      <p className={`allergen-status${value === null ? ' is-pending' : ''}`} aria-live="polite">{status}</p>
      <div className="allergen-grid">
        <button
          type="button"
          className="allergen-chip none"
          aria-pressed={value !== null && value.length === 0}
          onClick={() => onChange([])}
        >
          <span aria-hidden="true">✓</span>
          <span>Nessuno</span>
        </button>
        {ALLERGENS.map(a => (
          <button
            key={a.id}
            type="button"
            className="allergen-chip"
            aria-pressed={value?.includes(a.id) ?? false}
            aria-label={a.label}
            onClick={() => toggle(a.id)}
          >
            <span className="allergen-icon" aria-hidden="true">{a.icon}</span>
            <span className="allergen-label" aria-hidden="true">{a.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

import { useState, type KeyboardEvent } from 'react';
import { formatPrice } from '../domain/format';
import { parsePrice } from '../domain/validation';

export const PRICE_ERROR = 'Prezzo non valido';

interface Props {
  value: number | null;
  onCommit: (price: number) => void;
}

/** Prezzo toccabile: tocco → campo con tastiera decimale → Invio o ✓ conferma, Esc o ✕ annulla. */
export function PriceEditor({ value, onCommit }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const open = () => {
    setDraft(value === null ? '' : String(value).replace('.', ','));
    setError(false);
  };
  const close = () => { setDraft(null); setError(false); };
  const commit = () => {
    const n = parsePrice(draft ?? '');
    if (n === null) { setError(true); return; }
    if (n !== value) onCommit(n);
    close();
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  };

  if (draft === null) {
    const label = value === null ? 'Prezzo' : formatPrice(value);
    return (
      <button type="button" className="price-btn" onClick={open} aria-label={`Modifica prezzo, ${label}`}>
        {label}
      </button>
    );
  }

  return (
    <div className="price-edit">
      <div className="price-edit-row">
        <input
          className={`price-input${error ? ' is-invalid' : ''}`}
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          autoFocus
          aria-label="Prezzo"
          aria-invalid={error || undefined}
          value={draft}
          onChange={e => { setDraft(e.target.value); setError(false); }}
          onKeyDown={onKey}
          onFocus={e => e.target.select()}
        />
        <span className="price-euro" aria-hidden="true">€</span>
        <button type="button" className="a-icon ok" onClick={commit} aria-label="Conferma prezzo">✓</button>
        <button type="button" className="a-icon" onClick={close} aria-label="Annulla">✕</button>
      </div>
      {error && <p className="field-error" role="alert">{PRICE_ERROR}</p>}
    </div>
  );
}

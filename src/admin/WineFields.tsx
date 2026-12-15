import { useId } from 'react';
import type { WineType } from '../domain/types';

export interface WineDraft {
  type: WineType; glassText: string; bottleText: string; winery: string; region: string; vintageText: string;
}

export const WINE_TYPES: { id: WineType; label: string }[] = [
  { id: 'rosso', label: 'Rosso' }, { id: 'bianco', label: 'Bianco' }, { id: 'bollicine', label: 'Bollicine' },
  { id: 'rosato', label: 'Rosato' }, { id: 'dolce', label: 'Dolce' },
];

interface Props {
  value: WineDraft;
  onChange: (value: WineDraft) => void;
  glassError?: string;
  bottleError?: string;
  vintageError?: string;
}

/** Campi del vino al posto del prezzo semplice. */
export function WineFields({ value, onChange, glassError, bottleError, vintageError }: Props) {
  const ids = useId();
  const set = <K extends keyof WineDraft>(k: K, v: WineDraft[K]) => onChange({ ...value, [k]: v });
  const euro = (id: string, label: string, key: 'glassText' | 'bottleText', error?: string) => (
    <div className="field">
      <label htmlFor={`${ids}-${id}`}>{label}</label>
      <div className="input-euro">
        <input id={`${ids}-${id}`} type="text" inputMode="decimal" placeholder="0,00" value={value[key]}
          aria-invalid={error ? true : undefined} onChange={e => set(key, e.target.value)} />
        <span aria-hidden="true">€</span>
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
  return (
    <div className="wine-fields">
      <div className="field">
        <label htmlFor={`${ids}-type`}>Tipo di vino</label>
        <select id={`${ids}-type`} value={value.type} onChange={e => set('type', e.target.value as WineType)}>
          {WINE_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </div>
      <div className="field-row even">
        {euro('glass', 'Prezzo al calice', 'glassText', glassError)}
        {euro('bottle', 'Prezzo alla bottiglia', 'bottleText', bottleError)}
      </div>
      <p className="hint">Basta compilarne uno dei due.</p>
      <div className="field-row even">
        <div className="field">
          <label htmlFor={`${ids}-winery`}>Cantina</label>
          <input id={`${ids}-winery`} type="text" value={value.winery} onChange={e => set('winery', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`${ids}-region`}>Zona</label>
          <input id={`${ids}-region`} type="text" value={value.region} onChange={e => set('region', e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label htmlFor={`${ids}-vintage`}>Annata <span className="optional">facoltativa</span></label>
        <input id={`${ids}-vintage`} type="text" inputMode="numeric" maxLength={4} placeholder="2020" value={value.vintageText}
          aria-invalid={vintageError ? true : undefined} onChange={e => set('vintageText', e.target.value)} />
        {vintageError && <p className="field-error">{vintageError}</p>}
      </div>
    </div>
  );
}

import { useId } from 'react';
import type { Dish, Pairing } from '../domain/types';

interface Props {
  dishes: Dish[];
  categoryCourse: (categoryId: string) => string | undefined;
  selfId: string | null;
  value: Pairing;
  onChange: (value: Pairing) => void;
}

/** Abbinamento: un vino (solo tra i vini) e un contorno (solo tra i contorni), più il perché. */
export function PairingEditor({ dishes, categoryCourse, selfId, value, onChange }: Props) {
  const ids = useId();
  const wines = dishes.filter(d => d.wine !== null && d.id !== selfId);
  const sides = dishes.filter(d => categoryCourse(d.categoryId) === 'contorno' && d.id !== selfId);
  return (
    <div className="pairing-editor">
      <div className="field-row">
        <div className="field">
          <label htmlFor={`${ids}-wine`}>Vino consigliato</label>
          <select id={`${ids}-wine`} value={value.wineId ?? ''} onChange={e => onChange({ ...value, wineId: e.target.value || null })}>
            <option value="">Nessuno</option>
            {wines.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${ids}-side`}>Contorno consigliato</label>
          <select id={`${ids}-side`} value={value.sideId ?? ''} onChange={e => onChange({ ...value, sideId: e.target.value || null })}>
            <option value="">Nessuno</option>
            {sides.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor={`${ids}-why`}>Perché si abbinano</label>
        <input id={`${ids}-why`} type="text" autoComplete="off" value={value.reason} placeholder="Es. La freschezza pulisce il palato"
          onChange={e => onChange({ ...value, reason: e.target.value })} />
      </div>
    </div>
  );
}

import { useId } from 'react';
import { NEXT_COURSE } from '../domain/selectors';
import type { Course, Dish, Pairing } from '../domain/types';

interface Props {
  dishes: Dish[];
  categoryCourse: (categoryId: string) => string | undefined;
  selfId: string | null;
  /** Portata del piatto che si sta modificando: decide quale portata successiva si può consigliare. */
  selfCourse?: Course;
  value: Pairing;
  onChange: (value: Pairing) => void;
}

const NEXT_LABEL: Partial<Record<Course, string>> = { primo: 'Primo', secondo: 'Secondo', contorno: 'Contorno' };

/** Abbinamento: un vino (solo tra i vini) e il piatto della portata successiva (antipasto→primo→secondo→contorno), più il perché. */
export function PairingEditor({ dishes, categoryCourse, selfId, selfCourse, value, onChange }: Props) {
  const ids = useId();
  const wines = dishes.filter(d => d.wine !== null && d.id !== selfId);
  const next = selfCourse ? NEXT_COURSE[selfCourse] : undefined;
  const sides = next ? dishes.filter(d => categoryCourse(d.categoryId) === next && d.id !== selfId) : [];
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
        {next && <div className="field">
          <label htmlFor={`${ids}-side`}>{NEXT_LABEL[next]} consigliato</label>
          <select id={`${ids}-side`} value={value.sideId ?? ''} onChange={e => onChange({ ...value, sideId: e.target.value || null })}>
            <option value="">Nessuno</option>
            {sides.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>}
      </div>
      <div className="field">
        <label htmlFor={`${ids}-why`}>Perché si abbinano</label>
        <input id={`${ids}-why`} type="text" autoComplete="off" value={value.reason} placeholder="Es. La freschezza pulisce il palato"
          onChange={e => onChange({ ...value, reason: e.target.value })} />
      </div>
    </div>
  );
}

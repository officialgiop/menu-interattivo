import { useEffect, useState } from 'react';
import { resetDemo } from '../store/menuStore';
import { CategoriesEditor } from './CategoriesEditor';
import { DishesEditor } from './DishesEditor';
import { IdentityEditor } from './IdentityEditor';
import { OffersEditor } from './OffersEditor';

type Section = 'identita' | 'categorie' | 'piatti' | 'offerte';

const SECTIONS: { id: Section; label: string; hint: string }[] = [
  { id: 'identita', label: 'Identità', hint: 'Nome, logo e colore' },
  { id: 'categorie', label: 'Categorie', hint: 'Ordine e visibilità' },
  { id: 'piatti', label: 'Piatti', hint: 'Foto, allergeni, abbinamenti' },
  { id: 'offerte', label: 'Offerte', hint: 'Menu e promozioni' },
];

const WIDE = 900;
function useIsWide(): boolean {
  const [wide, setWide] = useState(() => window.innerWidth >= WIDE);
  useEffect(() => {
    const on = () => setWide(window.innerWidth >= WIDE);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return wide;
}

/** Configurazione: a sinistra le sezioni, a destra l'editor (sotto 900 px: schermate in sequenza). */
export function ConfigPanel() {
  const wide = useIsWide();
  const [section, setSection] = useState<Section | null>(null);
  const current: Section | null = wide ? (section ?? 'identita') : section;

  const reset = () => {
    if (window.confirm('Ripristinare i dati di esempio? Tutte le modifiche andranno perse.')) {
      resetDemo();
      setSection(null);
    }
  };

  const nav = (
    <nav className="cfg-nav" aria-label="Sezioni della configurazione">
      {SECTIONS.map(s => (
        <button key={s.id} type="button" className="cfg-nav-item" aria-label={s.label} aria-current={current === s.id ? 'page' : undefined} onClick={() => setSection(s.id)}>
          <span className="cfg-nav-label">{s.label}</span>
          <span className="cfg-nav-hint">{s.hint}</span>
        </button>
      ))}
      <button type="button" className="cfg-reset" onClick={reset}>Ripristina demo</button>
    </nav>
  );

  return (
    <div className={`cfg${wide ? ' is-wide' : ''}`}>
      {(wide || current === null) && nav}
      {current !== null && (
        <div className="cfg-body">
          {!wide && <button type="button" className="btn-back" aria-label="Indietro" onClick={() => setSection(null)}>← Indietro</button>}
          {current === 'identita' && <IdentityEditor />}
          {current === 'categorie' && <CategoriesEditor />}
          {current === 'piatti' && <DishesEditor />}
          {current === 'offerte' && <OffersEditor />}
        </div>
      )}
    </div>
  );
}

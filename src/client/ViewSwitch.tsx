import { Icons } from './DishSlide';

export type MenuView = 'scroll' | 'list';

/**
 * Passaggio tra le due viste del menu: a scorrimento (un piatto per schermata) e a lista.
 * Mostra sempre la vista in cui si va, con un'etichetta: anche chi non è pratico capisce cosa succede.
 */
export function ViewSwitch({ view, onChange }: { view: MenuView; onChange: (v: MenuView) => void }) {
  const toList = view === 'scroll';
  return (
    <button
      type="button"
      className="view-switch glass"
      aria-label={toList ? 'Passa alla lista' : 'Passa allo scorrimento'}
      onClick={() => onChange(toList ? 'list' : 'scroll')}
    >
      {toList ? Icons.list() : Icons.swipe()}
      <span>{toList ? 'Classico' : 'Foto'}</span>
    </button>
  );
}

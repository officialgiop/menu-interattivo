import { Icons } from './DishSlide';

/** Le due viste del menu: a scorrimento (un piatto per schermata) e a lista (il menu classico). */
export type MenuView = 'scroll' | 'list';

/** Selettore in alto, sotto il nome del locale: due modi di vedere lo stesso menu. */
export function ViewSwitch({ current, onView }: { current: MenuView; onView: (view: MenuView) => void }) {
  const item = (view: MenuView, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      className={`viewseg__item${current === view ? ' is-current' : ''}`}
      aria-label={`Menu ${label.toLowerCase()}`}
      aria-current={current === view ? 'page' : undefined}
      onClick={() => onView(view)}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
  return (
    <div className="viewseg glass" role="group" aria-label="Menu">
      <span className="viewseg__title" aria-hidden="true">Menu</span>
      {item('scroll', 'Foto', Icons.photo())}
      {item('list', 'Lista', Icons.list())}
    </div>
  );
}

import { useMediaUrl, useMenu } from '../store/useMenu';
import type { Filters } from '../domain/types';
import { Icons } from './DishSlide';
import { OrderButton } from './ImmersiveView';
import { IndexBody, OFFERS_TAB } from './IndexSheet';
import { ViewSwitch, type MenuView } from './ViewSwitch';

interface ListViewProps {
  categoryId: string;
  filters: Filters;
  onFiltersChange: (f: Filters) => void;
  onCategory: (categoryId: string) => void;
  onHome: () => void;
  onView: (v: MenuView) => void;
  onOpenOrder: () => void;
  /** Tocco su un piatto: ne apre la scheda sopra la lista. */
  onPickDish: (dishId: string) => void;
}

/** Il menu "classico": tutto in lista, con categorie e filtri. Alternativa allo scorrimento a schermo intero. */
export function ListView(props: ListViewProps) {
  const menu = useMenu();
  const logoUrl = useMediaUrl(menu.identity.logo);
  return (
    <div className="listview" data-testid="listview">
      <header className="listview__top">
        <div className="topbar">
          <div className="topbar__left">
            <button type="button" className="icon-btn glass" aria-label="Home" onClick={props.onHome}>
              {Icons.home()}
            </button>
            <ViewSwitch view="list" onChange={props.onView} />
          </div>
          <button type="button" className="topbar__brand" onClick={props.onHome} aria-label={`${menu.identity.name}, torna al benvenuto`}>
            {logoUrl ? <img className="topbar__logo" src={logoUrl} alt={menu.identity.name} /> : menu.identity.name}
          </button>
          <OrderButton onOpen={props.onOpenOrder} />
        </div>
      </header>
      <IndexBody
        initialTab={props.categoryId}
        filters={props.filters}
        onFiltersChange={props.onFiltersChange}
        onPickDish={props.onPickDish}
        onTabChange={id => { if (id !== OFFERS_TAB) props.onCategory(id); }}
      />
    </div>
  );
}

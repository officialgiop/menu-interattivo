import { ViewSwitch, type MenuView } from './ViewSwitch';
import { useState } from 'react';
import { useMediaUrl, useMenu } from '../store/useMenu';
import type { Filters } from '../domain/types';
import { IndexBody, OFFERS_TAB } from './IndexSheet';
import { Icons } from './DishSlide';
import { OrderButton } from './ImmersiveView';

interface ListViewProps {
  categoryId: string;
  filters: Filters;
  onFiltersChange: (f: Filters) => void;
  onCategory: (categoryId: string) => void;
  /** Passa dalle foto alla lista e viceversa. */
  onView: (view: MenuView) => void;
  onHome: () => void;
  onOpenOrder: () => void;
  /** Tocco su un piatto: ne apre la scheda sopra la lista. */
  onPickDish: (dishId: string) => void;
}

export const LIST_HINT_KEY = 'menu-demo:list-hint-seen';
const hintSeen = () => { try { return sessionStorage.getItem(LIST_HINT_KEY) === '1'; } catch { return false; } };

/** Il menu "classico": tutto in lista, con categorie e filtri. Alternativa allo scorrimento a schermo intero. */
export function ListView(props: ListViewProps) {
  const menu = useMenu();
  const logoUrl = useMediaUrl(menu.identity.logo);
  // La frase d'aiuto compare finché il cliente non apre il primo piatto.
  const [seen, setSeen] = useState(hintSeen);
  const pick = (id: string) => {
    if (!seen) { setSeen(true); try { sessionStorage.setItem(LIST_HINT_KEY, '1'); } catch { /* resta in memoria */ } }
    props.onPickDish(id);
  };
  return (
    <div className="listview" data-testid="listview">
      <header className="listview__top">
        <div className="topbar">
          <button type="button" className="icon-btn glass" aria-label="Home" onClick={props.onHome}>
            {Icons.home()}
          </button>
          <button type="button" className="topbar__brand" onClick={props.onHome} aria-label={`${menu.identity.name}, torna al benvenuto`}>
            {logoUrl ? <img className="topbar__logo" src={logoUrl} alt={menu.identity.name} /> : menu.identity.name}
          </button>
          <OrderButton onOpen={props.onOpenOrder} />
        </div>
        <ViewSwitch current="list" onView={props.onView} />
      </header>
      <IndexBody
        initialTab={props.categoryId}
        filters={props.filters}
        onFiltersChange={props.onFiltersChange}
        onPickDish={pick}
        hint={seen ? undefined : 'Tocca un piatto per foto, dettagli e vino'}
        onTabChange={id => { if (id !== OFFERS_TAB) props.onCategory(id); }}
      />
    </div>
  );
}

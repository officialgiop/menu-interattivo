import { useState } from 'react';
import { dishPrice, formatAmount } from '../domain/format';
import { isOffered, visibleCategories } from '../domain/selectors';
import type { Course } from '../domain/types';
import { clearOrder, orderView, setQty, useOrder, type OrderView } from '../store/orderStore';
import { useMenu } from '../store/useMenu';
import { MediaThumb } from './MediaView';
import { Sheet } from './Sheet';

const COURSE_GROUP_LABELS: Record<Course, string> = {
  antipasto: 'Antipasti', primo: 'Primi', secondo: 'Secondi', contorno: 'Contorni',
  dolce: 'Dolci', bibita: 'Bibite', vino: 'Vini',
};

interface OrderSheetProps {
  open: boolean;
  onClose: () => void;
  onOpenDish: (dishId: string) => void;
}

/** "La mia selezione": lista per portata da mostrare al cameriere. Nessun invio, nessun pagamento. */
export function OrderSheet({ open, onClose, onOpenDish }: OrderSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="La mia selezione">
      <OrderBody onOpenDish={onOpenDish} />
    </Sheet>
  );
}

function OrderBody({ onOpenDish }: { onOpenDish: (dishId: string) => void }) {
  const menu = useMenu();
  const view = orderView(menu, useOrder());
  const [waiter, setWaiter] = useState(false);

  if (view.groups.length === 0) {
    const suggestions = menu.dishes
      .filter(d => d.pushed && isOffered(menu, d) && visibleCategories(menu).some(c => c.id === d.categoryId) && d.price !== null)
      .slice(0, 3);
    return (
      <div className="order order--empty">
        <p className="order__empty">La tua lista è vuota</p>
        <p className="details__muted">Tocca ♡ su un piatto per ritrovarlo qui.</p>
        {suggestions.length > 0 && (
          <section className="order__suggest">
            <h3 className="section-label">Per iniziare</h3>
            <ul className="rows">
              {suggestions.map(d => (
                <li key={d.id} className="row">
                  <MediaThumb media={d.media} title={d.name} />
                  <span className="row__main">
                    <button type="button" className="order-line__name row__name" onClick={() => onOpenDish(d.id)}>{d.name}</button>
                    <span className="row__note"><span className="price">{formatAmount(d.price!)}</span></span>
                  </span>
                  <button type="button" className="order__add" aria-label={`Aggiungi ${d.name} alla selezione`} onClick={() => setQty(d.id, 1)}>Aggiungi</button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    );
  }

  if (waiter) {
    return (
      <div className="order order--waiter" data-testid="waiter-view">
        {view.groups.map(g => (
          <section key={g.course}>
            <h3 className="section-label waiter__course">{COURSE_GROUP_LABELS[g.course]}</h3>
            {g.lines.filter(l => !l.unavailable).map(l => (
              <p key={l.dishId} className="waiter__line"><span className="waiter__qty">{l.qty}×</span><span>{l.dish?.name}</span></p>
            ))}
          </section>
        ))}
        <button type="button" className="btn btn--ghost btn--block" onClick={() => setWaiter(false)}>Torna alla selezione</button>
      </div>
    );
  }

  return (
    <div className="order">
      {view.groups.map(g => (
        <section key={g.course} className="order__group">
          <h3 className="section-label">{COURSE_GROUP_LABELS[g.course]}</h3>
          <ul className="rows">
            {g.lines.map(l => <OrderLineRow key={l.dishId} line={l} onOpenDish={onOpenDish} />)}
          </ul>
        </section>
      ))}

      <div className="order__total">
        <span>Totale indicativo</span>
        <span data-testid="order-total">{formatAmount(view.total)}</span>
      </div>
      <button type="button" className="btn btn--block" onClick={() => setWaiter(true)}>Mostra al cameriere</button>
      <button type="button" className="btn btn--ghost btn--block" onClick={clearOrder}>Svuota</button>
    </div>
  );
}

type Line = OrderView['groups'][number]['lines'][number];

function OrderLineRow({ line, onOpenDish }: { line: Line; onOpenDish: (dishId: string) => void }) {
  const { dish, dishId, qty, unavailable } = line;
  const name = dish?.name ?? 'Piatto non più in carta';
  const unit = dish ? dishPrice(dish) : null;

  return (
    <li className={`order-line${unavailable ? ' is-unavailable' : ''}`} data-testid="order-line">
      {dish ? <MediaThumb media={dish.media} title={dish.name} /> : <span className="thumb" aria-hidden="true" />}
      <span className="row__main">
        {unavailable
          ? <span className="row__name">{name}</span>
          : <button type="button" className="order-line__name row__name" onClick={() => onOpenDish(dishId)}>{name}</button>}
        <span className="row__note">
          {unavailable
            ? 'Non più disponibile'
            : unit !== null && <><span className="price">{formatAmount(unit * qty)}</span>{dish?.wine ? (dish.wine.glassPrice !== null ? ' · al calice' : ' · bottiglia') : ''}</>}
        </span>
      </span>
      {unavailable ? (
        <button type="button" className="order-line__remove" aria-label={`Togli ${name}`} onClick={() => setQty(dishId, 0)}>
          Togli
        </button>
      ) : (
        <span className="stepper">
          <button type="button" className="stepper__btn" aria-label={`Togli una porzione di ${name}`} onClick={() => setQty(dishId, qty - 1)}>−</button>
          <span className="stepper__qty" aria-live="polite">{qty}</span>
          <button type="button" className="stepper__btn" aria-label={`Aggiungi una porzione di ${name}`} onClick={() => setQty(dishId, qty + 1)}>+</button>
        </span>
      )}
    </li>
  );
}

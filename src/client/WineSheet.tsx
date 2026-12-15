import type { Dish } from '../domain/types';
import { toggleFavorite, useOrder } from '../store/orderStore';
import { Icons, priceText, WINE_TYPE_LABELS, wineMeta } from './DishSlide';
import { MediaThumb } from './MediaView';
import { Sheet } from './Sheet';

interface WineSheetProps {
  /** Piatto di cui mostrare il vino abbinato e il vino stesso; `null` chiude il pannello. */
  pairing: { dish: Dish; wine: Dish } | null;
  onClose: () => void;
  covered?: boolean;
  stacked?: boolean;
}

/** L'abbinamento del Maître: il piatto e il suo calice, ciascuno con il proprio ♡, più «Salva tutti e due». */
export function WineSheet({ pairing, onClose, covered, stacked }: WineSheetProps) {
  return (
    <Sheet
      open={pairing !== null}
      onClose={onClose}
      title="Piatto e vino in abbinamento"
      eyebrow="Il Maître consiglia"
      covered={covered}
      stacked={stacked}
    >
      {pairing && <PairBody dish={pairing.dish} wine={pairing.wine} />}
    </Sheet>
  );
}

function PairItem({ dish, kind, meta }: { dish: Dish; kind: string; meta: string }) {
  const saved = useOrder().some(l => l.dishId === dish.id);
  return (
    <li className="pair__item">
      <MediaThumb media={dish.media} title={dish.name} />
      <span className="pair__text">
        <span className="eyebrow eyebrow--accent">{kind}</span>
        <span className="pair__name">{dish.name}</span>
        {meta && <span className="pair__meta">{meta}</span>}
        <span className="pair__price">{priceText(dish)}</span>
      </span>
      <button
        type="button"
        className={`pair__heart${saved ? ' is-saved' : ''}`}
        aria-pressed={saved}
        aria-label={`${saved ? 'Togli dalla mia selezione' : 'Salva nella mia selezione'}: ${dish.name}`}
        onClick={() => toggleFavorite(dish.id)}
      >
        {Icons.heart(saved)}
        <span>{saved ? 'Salvato' : 'Salva'}</span>
      </button>
    </li>
  );
}

function PairBody({ dish, wine }: { dish: Dish; wine: Dish }) {
  const order = useOrder();
  const both = [dish, wine].every(d => order.some(l => l.dishId === d.id));
  const saveBoth = () => [dish, wine].forEach(d => { if (!order.some(l => l.dishId === d.id)) toggleFavorite(d.id); });
  return (
    <div className="pair">
      <ul className="pair__list">
        <PairItem dish={dish} kind="Il piatto" meta="" />
        <PairItem dish={wine} kind={wine.wine ? WINE_TYPE_LABELS[wine.wine.type] : 'Il vino'} meta={wine.wine ? wineMeta(wine.wine) : ''} />
      </ul>
      {dish.pairing?.reason && <blockquote className="wine__reason">{dish.pairing.reason}</blockquote>}
      <button type="button" className={`btn btn--block ${both ? 'btn--ghost' : 'btn--accent'}`} onClick={saveBoth} disabled={both}>
        <span className="btn__icon">{Icons.heart(both)}</span>
        {both ? 'Tutto salvato' : 'Salva tutti e due'}
      </button>
    </div>
  );
}

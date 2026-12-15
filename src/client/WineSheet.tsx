import type { Dish } from '../domain/types';
import { toggleFavorite, useOrder } from '../store/orderStore';
import { Icons, priceText, WINE_TYPE_LABELS, wineMeta } from './DishSlide';
import { MediaThumb } from './MediaView';
import { Sheet } from './Sheet';

interface WineSheetProps {
  /** Piatto di cui mostrare il vino abbinato e il vino stesso; `null` chiude il pannello. */
  pairing: { dish: Dish; wine: Dish } | null;
  onClose: () => void;
}

/** Il calice consigliato: nome, cantina, prezzi, il perché dell'abbinamento e ♡. */
export function WineSheet({ pairing, onClose }: WineSheetProps) {
  return (
    <Sheet
      open={pairing !== null}
      onClose={onClose}
      title={pairing?.wine.name ?? ''}
      eyebrow={pairing ? `Con ${pairing.dish.name}` : undefined}
    >
      {pairing && <WineBody dish={pairing.dish} wine={pairing.wine} />}
    </Sheet>
  );
}

function WineBody({ dish, wine }: { dish: Dish; wine: Dish }) {
  const inOrder = useOrder().some(l => l.dishId === wine.id);
  return (
    <div className="wine">
      <div className="wine__head">
        <MediaThumb media={wine.media} title={wine.name} />
        <div>
          {wine.wine && <p className="eyebrow eyebrow--accent">{WINE_TYPE_LABELS[wine.wine.type]}</p>}
          {wine.wine && <p className="wine__meta">{wineMeta(wine.wine)}</p>}
          <p className="wine__price">{priceText(wine)}</p>
        </div>
      </div>
      {dish.pairing?.reason && <blockquote className="wine__reason">{dish.pairing.reason}</blockquote>}
      <button type="button" className={`btn btn--block ${inOrder ? 'btn--ghost' : 'btn--accent'}`} onClick={() => toggleFavorite(wine.id)} aria-pressed={inOrder}>
        <span className="btn__icon">{Icons.heart(inOrder)}</span>
        {inOrder ? 'Nella tua selezione' : 'Salva nella mia selezione'}
      </button>
    </div>
  );
}

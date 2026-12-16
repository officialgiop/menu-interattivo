import type { Dish } from '../domain/types';
import { toggleFavorite, useOrder } from '../store/orderStore';
import { glassOrBottle } from './DishDetailsSheet';
import { Icons, WINE_TYPE_LABELS, wineMeta } from './DishSlide';
import { MediaThumb } from './MediaView';
import { Sheet } from './Sheet';

interface WineSheetProps {
  /** Piatto e vini consigliati per quel piatto esatto (il principale per primo); `null` chiude il pannello. */
  pairing: { dish: Dish; wines: Dish[] } | null;
  onClose: () => void;
  covered?: boolean;
  /** Filtri accesi, in parole ("senza glutine"). */
  needs?: string;
  stacked?: boolean;
}

/** I vini che il Maître consiglia per questo piatto: solo vini, ciascuno con «Salva». */
export function WineSheet({ pairing, onClose, covered, stacked, needs }: WineSheetProps) {
  return (
    <Sheet
      open={pairing !== null}
      onClose={onClose}
      title={pairing && pairing.wines.length > 1 ? 'I vini per questo piatto' : 'Il vino per questo piatto'}
      eyebrow={needs ? `Il Maître consiglia · ${needs}` : 'Il Maître consiglia'}
      covered={covered}
      stacked={stacked}
    >
      {pairing && <WineList dish={pairing.dish} wines={pairing.wines} />}
    </Sheet>
  );
}

function WineItem({ wine }: { wine: Dish }) {
  const saved = useOrder().some(l => l.dishId === wine.id);
  const meta = wine.wine ? wineMeta(wine.wine) : '';
  return (
    <li className="pair__item">
      <MediaThumb media={wine.media} title={wine.name} />
      <span className="pair__text">
        {wine.wine && <span className="eyebrow eyebrow--accent">{WINE_TYPE_LABELS[wine.wine.type]}</span>}
        <span className="pair__name">{wine.name}</span>
        {meta && <span className="pair__meta">{meta}</span>}
        <span className="pair__price">{glassOrBottle(wine)}</span>
      </span>
      <button
        type="button"
        className={`pair__heart${saved ? ' is-saved' : ''}`}
        aria-pressed={saved}
        aria-label={`${saved ? 'Togli dalla mia selezione' : 'Salva nella mia selezione'}: ${wine.name}`}
        onClick={() => toggleFavorite(wine.id)}
      >
        {Icons.heart(saved)}
        <span>{saved ? 'Salvato' : 'Salva'}</span>
      </button>
    </li>
  );
}

function WineList({ dish, wines }: { dish: Dish; wines: Dish[] }) {
  // Con più vini la descrizione deve valere per tutti: se manca, meglio nessuna frase che quella di un vino solo.
  const why = wines.length > 1 ? dish.pairing?.winesReason : dish.pairing?.reason;
  return (
    <div className="pair">
      <ul className="pair__list">{wines.map(w => <WineItem key={w.id} wine={w} />)}</ul>
      {why && <blockquote className="wine__reason">{why}</blockquote>}
    </div>
  );
}

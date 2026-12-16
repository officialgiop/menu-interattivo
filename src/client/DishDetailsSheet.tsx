import { ALLERGEN_DISCLAIMER, ALLERGENS, SHOW_ALLERGEN_DISCLAIMER } from '../domain/allergens';
import { formatAmount } from '../domain/format';
import { courseOf, sideFor, wineFor } from '../domain/selectors';
import type { Dish } from '../domain/types';
import { toggleFavorite, useOrder } from '../store/orderStore';
import { useMenu } from '../store/useMenu';
import { dishLabel, Icons, needLabels, priceText, WINE_TYPE_LABELS, wineMeta } from './DishSlide';
import { MediaThumb, MediaView } from './MediaView';
import { MaitreText } from './NudgeToast';
import { Sheet } from './Sheet';

interface DishDetailsSheetProps {
  /** Piatto da mostrare; `null` chiude il pannello. */
  dish: Dish | null;
  onClose: () => void;
  onOpenDish: (dishId: string) => void;
  /** Apre la scheda del vino abbinato al piatto. */
  onOpenWine?: (dishId: string) => void;
  /** Nasconde la foto (la scheda si apre sopra la slide dello stesso piatto). */
  noPhoto?: boolean;
  covered?: boolean;
  stacked?: boolean;
}

/** Dettagli: descrizione completa, tutti gli allergeni con nome, contorno abbinato. */
export function DishDetailsSheet({ dish, onClose, onOpenDish, onOpenWine, noPhoto = false, covered, stacked }: DishDetailsSheetProps) {
  const { identity } = useMenu();
  return (
    <Sheet open={dish !== null} onClose={onClose} title={dish?.name ?? ''} eyebrow={dish ? dishLabel(dish, identity.pushedLabel) ?? undefined : undefined} covered={covered} stacked={stacked}>
      {dish && <DetailsBody dish={dish} onOpenDish={onOpenDish} onOpenWine={onOpenWine} noPhoto={noPhoto} />}
    </Sheet>
  );
}

/** «Con questo, come secondo X e un calice di Y?» */
function maitreLine(wine: Dish | null, side: Dish | null, sideCourse: string): string {
  const w = wine ? `un calice di ${wine.name}` : '';
  const c = side ? `come ${sideCourse} ${side.name}` : '';
  return `Con questo, ${[c, w].filter(Boolean).join(' e ')}?`;
}

const COURSE_LABEL: Record<string, string> = { primo: 'Primo', secondo: 'Secondo', contorno: 'Contorno' };

export const glassOrBottle = (wine: Dish): string => {
  const w = wine.wine;
  if (!w) return '';
  return w.glassPrice !== null ? `Calice ${formatAmount(w.glassPrice)}` : w.bottlePrice !== null ? `Bottiglia ${formatAmount(w.bottlePrice)}` : '';
};

/** Riga di abbinamento: tocco per i dettagli, ♡ per salvarla al volo nella selezione. */
function PairRow({ dish, note, price, onOpen }: { dish: Dish; note: string; price: string; onOpen: () => void }) {
  const saved = useOrder().some(l => l.dishId === dish.id);
  return (
    <div className="pairrow">
      <button type="button" className="row" onClick={onOpen}>
        <MediaThumb media={dish.media} title={dish.name} />
        <span className="row__main">
          <span className="row__name">{dish.name}</span>
          {note && <span className="row__note">{note}</span>}
        </span>
        <span className="row__price">{price}</span>
      </button>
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
    </div>
  );
}

function DetailsBody({ dish, onOpenDish, onOpenWine, noPhoto }: { dish: Dish; onOpenDish: (id: string) => void; onOpenWine?: (id: string) => void; noPhoto: boolean }) {
  const menu = useMenu();
  const inOrder = useOrder().some(l => l.dishId === dish.id);
  const side = sideFor(menu, dish);
  const wine = dish.wine ? null : wineFor(menu, dish);
  const sideCourse = (side && courseOf(menu, side)) || 'contorno';
  const showWine = !!wine && !!onOpenWine;
  const showSide = !!side && !dish.wine;
  const hasPair = showWine || showSide;
  const needs = needLabels(dish);
  const allergens = dish.allergens === null ? null : ALLERGENS.filter(a => dish.allergens!.includes(a.id));

  return (
    <div className="details">
      {!noPhoto && dish.media.length > 0 && (
        <div className="details__photo"><MediaView media={dish.media} title={dish.name} /></div>
      )}
      <p className="details__price">{priceText(dish)}</p>
      {dish.wine && <p className="details__sub">{WINE_TYPE_LABELS[dish.wine.type]} · {wineMeta(dish.wine)}</p>}
      <p className="details__long">{dish.longDescription || dish.shortDescription}</p>
      {needs.length > 0 && <ul className="tags">{needs.map(n => <li key={n} className="tag">{n}</li>)}</ul>}

      {/* Subito sotto la descrizione: si riferiscono a questo piatto, non agli abbinamenti. */}
      <h3 className="section-label section-label--tight">Allergeni</h3>
      {allergens === null && <p className="details__muted">Allergeni non ancora dichiarati</p>}
      {allergens?.length === 0 && <p className="details__muted">Nessun allergene dichiarato</p>}
      {allergens && allergens.length > 0 && (
        <ul className="allergen-list">
          {allergens.map(a => (
            <li key={a.id}><span className="allergen-list__icon" aria-hidden="true">{a.icon}</span>{a.id === 'solfiti' ? 'Solfiti' : a.label}</li>
          ))}
        </ul>
      )}
      {SHOW_ALLERGEN_DISCLAIMER && <p className="disclaimer disclaimer--boxed">{ALLERGEN_DISCLAIMER}</p>}

      {/* Il Maître consiglia l'abbinamento (vino e/o contorno) e sotto si possono salvare al volo. */}
      {hasPair && (
        <button
          type="button" className="maitre-note glass" data-testid="maitre-note"
          onClick={() => (wine && onOpenWine ? onOpenWine(dish.id) : side && onOpenDish(side.id))}
        >
          <MaitreText text={maitreLine(showWine ? wine : null, showSide ? side : null, sideCourse)} />
        </button>
      )}

      {hasPair && (
        <>
          <h3 className="section-label">{showWine && showSide ? `${COURSE_LABEL[sideCourse] ?? 'Piatto'} e vino` : showWine ? 'Vino abbinato' : `${COURSE_LABEL[sideCourse] ?? 'Piatto'} abbinato`}</h3>
          {showSide && side && <PairRow dish={side} note={side.shortDescription} price={priceText(side)} onOpen={() => onOpenDish(side.id)} />}
          {showWine && wine && onOpenWine && (
            <PairRow dish={wine} note={wine.wine ? wineMeta(wine.wine) : ''} price={glassOrBottle(wine)} onOpen={() => onOpenWine(dish.id)} />
          )}
        </>
      )}

      {dish.available ? (
        <button type="button" className={`btn btn--block ${inOrder ? 'btn--ghost' : 'btn--accent'}`} onClick={() => toggleFavorite(dish.id)} aria-pressed={inOrder}>
          <span className="btn__icon">{Icons.heart(inOrder)}</span>
          {inOrder ? 'Nella tua selezione' : 'Salva nella mia selezione'}
        </button>
      ) : (
        <button type="button" className="btn btn--block btn--ghost" disabled>Esaurito</button>
      )}
    </div>
  );
}

import { ALLERGEN_DISCLAIMER, ALLERGENS, SHOW_ALLERGEN_DISCLAIMER } from '../domain/allergens';
import { sideFor, wineFor } from '../domain/selectors';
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
}

/** Dettagli: descrizione completa, tutti gli allergeni con nome, contorno abbinato. */
export function DishDetailsSheet({ dish, onClose, onOpenDish, onOpenWine, noPhoto = false }: DishDetailsSheetProps) {
  const { identity } = useMenu();
  return (
    <Sheet open={dish !== null} onClose={onClose} title={dish?.name ?? ''} eyebrow={dish ? dishLabel(dish, identity.pushedLabel) ?? undefined : undefined}>
      {dish && <DetailsBody dish={dish} onOpenDish={onOpenDish} onOpenWine={onOpenWine} noPhoto={noPhoto} />}
    </Sheet>
  );
}

function DetailsBody({ dish, onOpenDish, onOpenWine, noPhoto }: { dish: Dish; onOpenDish: (id: string) => void; onOpenWine?: (id: string) => void; noPhoto: boolean }) {
  const menu = useMenu();
  const inOrder = useOrder().some(l => l.dishId === dish.id);
  const side = sideFor(menu, dish);
  const wine = dish.wine ? null : wineFor(menu, dish);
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

      {/* Il Maître consiglia l'abbinamento: il vino, o in mancanza il contorno scelto dal ristoratore. */}
      {wine && onOpenWine && (
        <>
          <button type="button" className="maitre-note glass" data-testid="maitre-note" onClick={() => onOpenWine(dish.id)}>
            <MaitreText text={`Con questo, un calice di ${wine.name}?`} />
          </button>
          <button type="button" className="btn btn--block btn--ghost details__wine" onClick={() => onOpenWine(dish.id)}>
            <span className="btn__icon">{Icons.wine()}</span>
            Vino abbinato
          </button>
        </>
      )}
      {!wine && side && !dish.wine && (
        <button type="button" className="maitre-note glass" data-testid="maitre-note" onClick={() => onOpenDish(side.id)}>
          <MaitreText text={`Con questo, un contorno di ${side.name}?`} />
        </button>
      )}

      <h3 className="section-label">Allergeni</h3>
      {allergens === null && <p className="details__muted">Allergeni non ancora dichiarati</p>}
      {allergens?.length === 0 && <p className="details__muted">Nessun allergene dichiarato</p>}
      {allergens && allergens.length > 0 && (
        <ul className="allergen-list">
          {allergens.map(a => (
            <li key={a.id}><span className="allergen-list__icon" aria-hidden="true">{a.icon}</span>{a.label}</li>
          ))}
        </ul>
      )}
      {SHOW_ALLERGEN_DISCLAIMER && <p className="disclaimer disclaimer--boxed">{ALLERGEN_DISCLAIMER}</p>}

      {side && (
        <>
          <h3 className="section-label">Contorno abbinato</h3>
          <button type="button" className="row" onClick={() => onOpenDish(side.id)}>
            <MediaThumb media={side.media} title={side.name} />
            <span className="row__main">
              <span className="row__name">{side.name}</span>
              <span className="row__note">{side.shortDescription}</span>
            </span>
            <span className="row__price">{priceText(side)}</span>
          </button>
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

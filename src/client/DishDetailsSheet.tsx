import { ALLERGEN_DISCLAIMER, ALLERGENS, SHOW_ALLERGEN_DISCLAIMER } from '../domain/allergens';
import { formatAmount } from '../domain/format';
import { safeSideFor } from '../assistant/path';
import { courseOf, needsPhrase, NO_FILTERS, recommendable, wineFor } from '../domain/selectors';
import type { Dish, Filters } from '../domain/types';
import { toggleFavorite, useOrder } from '../store/orderStore';
import { useMenu } from '../store/useMenu';
import { dishLabel, Icons, needLabels, priceText, WINE_TYPE_LABELS, wineMeta } from './DishSlide';
import { MaitrePortrait } from './MaitreMark';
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
  /** Filtri del cliente: valgono anche per gli abbinamenti consigliati. */
  filters?: Filters;
  covered?: boolean;
  stacked?: boolean;
}

/** Dettagli: descrizione completa, tutti gli allergeni con nome, contorno abbinato. */
export function DishDetailsSheet({ dish, onClose, onOpenDish, onOpenWine, noPhoto = false, filters = NO_FILTERS, covered, stacked }: DishDetailsSheetProps) {
  const { identity } = useMenu();
  return (
    <Sheet open={dish !== null} onClose={onClose} title={dish?.name ?? ''} eyebrow={dish ? dishLabel(dish, identity.pushedLabel) ?? undefined : undefined} covered={covered} stacked={stacked}>
      {dish && <DetailsBody dish={dish} onOpenDish={onOpenDish} onOpenWine={onOpenWine} noPhoto={noPhoto} filters={filters} />}
    </Sheet>
  );
}

/** «Con questo, come secondo X e un calice di Y?» */
function maitreLine(wine: Dish | null, side: Dish | null, sideCourse: string, needs: string): string {
  const w = wine ? `un calice di ${wine.name}` : '';
  const c = side ? `come ${sideCourse} ${side.name}` : '';
  const what = [c, w].filter(Boolean).join(' e ');
  return needs ? `Restando ${needs}, con questo ti consiglio ${what}.` : `Con questo, ${what}?`;
}


export const glassOrBottle = (wine: Dish): string => {
  const w = wine.wine;
  if (!w) return '';
  return w.glassPrice !== null ? `Calice ${formatAmount(w.glassPrice)}` : w.bottlePrice !== null ? `Bottiglia ${formatAmount(w.bottlePrice)}` : '';
};

/** Riga di abbinamento: tocco per i dettagli, ♡ per salvarla al volo nella selezione. */
function PairRow({ dish, price, onOpen }: { dish: Dish; price: string; onOpen: () => void }) {
  const saved = useOrder().some(l => l.dishId === dish.id);
  return (
    <div className="pairrow">
      <button type="button" className="row" onClick={onOpen}>
        <MediaThumb media={dish.media} title={dish.name} />
        <span className="row__main">
          <span className="row__name">{dish.name}</span>
          <span className="row__price">{price}</span>
        </span>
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

function DetailsBody({ dish, onOpenDish, onOpenWine, noPhoto, filters }: { filters: Filters; dish: Dish; onOpenDish: (id: string) => void; onOpenWine?: (id: string) => void; noPhoto: boolean }) {
  const menu = useMenu();
  const inOrder = useOrder().some(l => l.dishId === dish.id);
  const side = safeSideFor(menu, dish, filters);
  const wine = dish.wine ? null : wineFor(recommendable(menu, filters), dish);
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

      {/* Un riquadro solo: il Maître consiglia e, sotto, ciò che ha consigliato si salva al volo. */}
      {hasPair && (
        <section className="maitre-card" aria-label="Il consiglio del Maître">
          <div className="maitre-note" data-testid="maitre-note">
            <MaitrePortrait />
            <span className="maitre-note__text">
              <MaitreText text={maitreLine(showWine ? wine : null, showSide ? side : null, sideCourse, needsPhrase(filters))} />
            </span>
          </div>
          {showSide && side && <PairRow dish={side} price={priceText(side)} onOpen={() => onOpenDish(side.id)} />}
          {showWine && wine && <PairRow dish={wine} price={priceText(wine)} onOpen={() => onOpenDish(wine.id)} />}
        </section>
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

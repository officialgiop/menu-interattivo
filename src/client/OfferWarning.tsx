import type { Dish } from '../domain/types';

/** Avviso su un'offerta con piatti che i filtri del cliente escludono. */
export function OfferWarning({ dishes }: { dishes: Dish[] }) {
  if (dishes.length === 0) return null;
  return (
    <span className="offer-warning">
      <span aria-hidden="true">⚠ </span>Include piatti esclusi dai tuoi filtri: {dishes.map(d => d.name).join(', ')}.
    </span>
  );
}

import { formatAmount } from '../domain/format';
import { activeOffers, dailySpecial, dishById, visibleCategories, visibleDishes } from '../domain/selectors';
import type { Filters } from '../domain/types';
import { useMediaUrl, useMenu } from '../store/useMenu';
import { priceText } from './DishSlide';
import { FilterChips } from './FilterChips';
import { MediaThumb, MediaView } from './MediaView';
import type { MenuView } from './ViewSwitch';

interface WelcomeProps {
  filters: Filters;
  onFiltersChange: (f: Filters) => void;
  onEnterCategory: (categoryId: string, view?: MenuView) => void;
  /** Vista con cui si entra col pulsante principale. */
  view: MenuView;
  onOpenDish: (dishId: string) => void;
  onOpenOffers: () => void;
}

/** Benvenuto: identità, piatto del giorno, offerte attive, filtri e ingresso nelle categorie. */
export function Welcome({ filters, onFiltersChange, onEnterCategory, view, onOpenDish, onOpenOffers }: WelcomeProps) {
  const menu = useMenu();
  const special = dailySpecial(menu);
  const offers = activeOffers(menu);
  const categories = visibleCategories(menu);
  const logoUrl = useMediaUrl(menu.identity.logo);

  return (
    <div className="welcome">
      <section className={`hero${special ? '' : ' hero--plain'}`}>
        {special
          ? <MediaView media={special.media} title={special.name} />
          : <div className="media"><div className="media-fallback" /></div>}
        <div className="hero__shade" aria-hidden="true" />

        <div className="hero__brand">
          <p className="eyebrow">Benvenuti</p>
          <h1 className="hero__name">
            {logoUrl ? <img className="hero__logo" src={logoUrl} alt={menu.identity.name} /> : menu.identity.name}
          </h1>
        </div>

        {special && (
          <button type="button" className="hero__special" onClick={() => onOpenDish(special.id)}>
            <span className="eyebrow eyebrow--accent">★ Piatto del giorno</span>
            <span className="hero__dish">{special.name}</span>
            <span className="hero__meta">
              <span className="price">{priceText(special)}</span>
              {special.shortDescription && <> · {special.shortDescription}</>}
            </span>
            <span className="hero__cta">Scoprilo <span aria-hidden="true">→</span></span>
          </button>
        )}
      </section>

      <div className="welcome__body">
        {categories[0] && (
          <button type="button" className="btn btn--accent btn--block" onClick={() => onEnterCategory(categories[0].id)}>
            Sfoglia il menu
          </button>
        )}
        {categories[0] && (
          <button type="button" className="welcome__alt" onClick={() => onEnterCategory(categories[0].id, view === 'scroll' ? 'list' : 'scroll')}>
            {view === 'scroll' ? 'Preferisci una lista? Apri il menu in lista' : 'Preferisci scorrere i piatti? Apri lo scorrimento'}
          </button>
        )}

        <section className="w-section" aria-labelledby="w-menu">
          <h2 id="w-menu" className="section-label">Il menu</h2>
          <nav aria-label="Categorie">
            <ul className="cat-cards">
              {categories.map(c => {
                const dishes = visibleDishes(menu, c.id, filters);
                const n = dishes.length;
                const cover = dishes.find(d => d.media.some(m => m.kind === 'image'));
                return (
                  <li key={c.id}>
                    <button type="button" className="cat-card" onClick={() => onEnterCategory(c.id)}>
                      <span className="cat-card__img">
                        <MediaThumb media={cover?.media ?? []} title={c.name} />
                      </span>
                      <span className="cat-card__name">{c.name}</span>
                      <span className="cat-card__count">{n === 0 ? 'nessun piatto' : n === 1 ? '1 piatto' : `${n} piatti`}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </section>

        {offers.length > 0 && (
          <section className="w-section" aria-labelledby="w-offers">
            <h2 id="w-offers" className="section-label">Offerte</h2>
            {offers.map(o => (
              <button key={o.id} type="button" className="offer-card" onClick={onOpenOffers}>
                <span className="offer-card__head">
                  <span className="offer-card__title">{o.title}</span>
                  <span className="offer-card__price">{formatAmount(o.price)}</span>
                </span>
                <span className="offer-card__desc">{o.description}</span>
                <span className="offer-card__dishes">
                  {o.dishIds.map(id => dishById(menu, id)?.name).filter(Boolean).join(' · ')}
                </span>
              </button>
            ))}
          </section>
        )}

        <section className="w-section" aria-labelledby="w-needs">
          <h2 id="w-needs" className="section-label">Le tue esigenze</h2>
          <FilterChips value={filters} onChange={onFiltersChange} />
        </section>

      </div>
    </div>
  );
}

import { useState } from 'react';
import { formatAmount } from '../domain/format';
import { activeOffers, dailySpecial, dishById, visibleCategories, visibleDishes, matchesFilters, offerConflicts } from '../domain/selectors';
import type { Filters } from '../domain/types';
import { useMediaUrl, useMenu } from '../store/useMenu';
import { priceText } from './DishSlide';
import { OrderButton } from './ImmersiveView';
import { FilterChips } from './FilterChips';
import { MediaThumb, MediaView } from './MediaView';
import type { MenuView } from './ViewSwitch';
import { OfferWarning } from './OfferWarning';

interface WelcomeProps {
  filters: Filters;
  onFiltersChange: (f: Filters) => void;
  onEnterCategory: (categoryId: string, view?: MenuView) => void;
  onOpenDish: (dishId: string) => void;
  onOpenOffers: () => void;
  onOpenOrder: () => void;
}

/** Copia negli appunti; se il browser non lo permette, la password resta comunque visibile e selezionabile. */
function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* si legge e si copia a mano */ }
  };
  return <button type="button" className="info__btn" aria-label={label} onClick={() => { void copy(); }}>{done ? 'Password copiata' : 'Copia password'}</button>;
}

/** Benvenuto: identità, piatto del giorno, offerte attive, filtri e ingresso nelle categorie. */
export function Welcome({ filters, onFiltersChange, onEnterCategory, onOpenDish, onOpenOffers, onOpenOrder }: WelcomeProps) {
  const menu = useMenu();
  // Con i filtri accesi il piatto del giorno si mette in vetrina solo se li rispetta.
  const daily = dailySpecial(menu);
  const special = daily && matchesFilters(daily, filters) ? daily : null;
  const offers = activeOffers(menu);
  const categories = visibleCategories(menu);
  const logoUrl = useMediaUrl(menu.identity.logo);
  const info = menu.identity.info ?? {};
  const hasInfo = Boolean(info.hours || info.address || info.phone || info.wifiName);

  return (
    <div className="welcome">
      <section className={`hero${special ? '' : ' hero--plain'}`}>
        {special
          ? <MediaView media={special.media} title={special.name} />
          : <div className="media"><div className="media-fallback" /></div>}
        <div className="hero__shade" aria-hidden="true" />

        <div className="hero__top">
          <OrderButton onOpen={onOpenOrder} />
        </div>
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
                <OfferWarning dishes={offerConflicts(menu, o, filters)} />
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

        {hasInfo && (
          <section className="w-section" aria-labelledby="w-info">
            <h2 id="w-info" className="section-label">Il locale</h2>
            <dl className="info">
              {info.hours && (
                <div className="info__row">
                  <dt>Orari</dt>
                  <dd>{info.hours.split('\n').map((l, i) => <span key={i} className="info__line">{l}</span>)}</dd>
                </div>
              )}
              {info.address && (
                <div className="info__row">
                  <dt>Dove siamo</dt>
                  <dd>
                    <a href={`https://maps.google.com/?q=${encodeURIComponent(info.address)}`} target="_blank" rel="noopener noreferrer">{info.address}</a>
                  </dd>
                </div>
              )}
              {info.wifiName && (
                <div className="info__row">
                  <dt>Wi-Fi</dt>
                  <dd className="info__wifi">
                    <span><span className="info__line">{info.wifiName}</span>{info.wifiPassword && <span className="info__line info__pass">{info.wifiPassword}</span>}</span>
                    {info.wifiPassword && <CopyButton text={info.wifiPassword} label="Copia la password del Wi-Fi" />}
                  </dd>
                </div>
              )}
            </dl>
            {info.phone && <a className="btn btn--ghost btn--block info__call" href={`tel:${info.phone.replace(/[^\d+]/g, '')}`}>Chiama {info.phone}</a>}
          </section>
        )}
      </div>
    </div>
  );
}

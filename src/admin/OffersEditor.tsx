import { useId, useState, type FormEvent } from 'react';
import { formatPrice } from '../domain/format';
import type { Offer } from '../domain/types';
import { parsePrice } from '../domain/validation';
import { newId } from '../store/ids';
import { update } from '../store/menuStore';
import { useMenu } from '../store/useMenu';
import { PRICE_ERROR } from './PriceEditor';

function OfferForm({ offer, onClose }: { offer: Offer | null; onClose: () => void }) {
  const { categories, dishes } = useMenu();
  const ids = useId();
  const [title, setTitle] = useState(offer?.title ?? '');
  const [description, setDescription] = useState(offer?.description ?? '');
  const [priceText, setPriceText] = useState(offer ? String(offer.price).replace('.', ',') : '');
  const [dishIds, setDishIds] = useState<string[]>(offer?.dishIds ?? []);
  const [active, setActive] = useState(offer?.active ?? true);

  const price = parsePrice(priceText);
  const priceError = priceText.trim() === '' ? undefined : price === null ? PRICE_ERROR : undefined;
  const canSave = title.trim() !== '' && price !== null;
  const toggle = (id: string) => setDishIds(cur => (cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSave || price === null) return;
    const next: Offer = { id: offer?.id ?? newId('o'), title: title.trim(), description: description.trim(), price, dishIds, active };
    update(s => {
      const at = s.offers.findIndex(o => o.id === next.id);
      if (at >= 0) s.offers[at] = next; else s.offers.push(next);
    });
    onClose();
  }

  return (
    <form className="dish-editor" onSubmit={onSubmit} noValidate aria-label={offer ? 'Modifica offerta' : 'Nuova offerta'}>
      <div className="editor-head">
        <button type="button" className="btn-back" onClick={onClose}>← Torna alle offerte</button>
        <h2>{offer ? 'Modifica offerta' : 'Nuova offerta'}</h2>
      </div>
      <section className="card">
        <div className="field">
          <label htmlFor={`${ids}-t`}>Titolo</label>
          <input id={`${ids}-t`} type="text" autoComplete="off" value={title} onChange={e => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`${ids}-d`}>Descrizione <span className="optional">facoltativa</span></label>
          <textarea id={`${ids}-d`} rows={2} value={description} onChange={e => setDescription(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`${ids}-p`}>Prezzo</label>
          <div className="input-euro narrow">
            <input id={`${ids}-p`} type="text" inputMode="decimal" placeholder="0,00" value={priceText}
              aria-invalid={priceError ? true : undefined} onChange={e => setPriceText(e.target.value)} />
            <span aria-hidden="true">€</span>
          </div>
          {priceError && <p className="field-error">{priceError}</p>}
        </div>
        <label className="check"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} /> Offerta attiva (visibile ai clienti)</label>
      </section>
      <section className="card">
        <h3>Piatti compresi</h3>
        <p className="hint">{dishIds.length === 0 ? 'Scegli almeno i piatti che fanno parte dell\'offerta.' : `${dishIds.length} selezionati`}</p>
        <div className="pick-list">
          {[...categories].sort((a, b) => a.order - b.order).map(c => {
            const list = dishes.filter(d => d.categoryId === c.id).sort((a, b) => a.order - b.order);
            if (list.length === 0) return null;
            return (
              <fieldset key={c.id} className="pick-group">
                <legend>{c.name}</legend>
                {list.map(d => (
                  <label key={d.id} className="check">
                    <input type="checkbox" checked={dishIds.includes(d.id)} onChange={() => toggle(d.id)} aria-label={d.name} /> {d.name}
                  </label>
                ))}
              </fieldset>
            );
          })}
        </div>
      </section>
      <footer className="editor-foot">
        <div className="foot-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>Annulla</button>
          <button type="submit" className="btn-primary" disabled={!canSave}>Salva offerta</button>
        </div>
      </footer>
    </form>
  );
}

/** Offerte e menu fissi: titolo, descrizione, prezzo, piatti compresi, attiva. */
export function OffersEditor() {
  const { offers, dishes } = useMenu();
  const [editing, setEditing] = useState<{ id: string | null } | null>(null);

  if (editing) {
    return <section className="editor" aria-label="Offerte"><OfferForm offer={offers.find(o => o.id === editing.id) ?? null} onClose={() => setEditing(null)} /></section>;
  }

  const remove = (o: Offer) => {
    if (!window.confirm(`Eliminare l'offerta «${o.title}»?`)) return;
    update(s => { s.offers = s.offers.filter(x => x.id !== o.id); });
  };
  const setActive = (o: Offer, active: boolean) => update(s => { s.offers.find(x => x.id === o.id)!.active = active; });

  return (
    <section className="editor" aria-label="Offerte">
      <div className="editor-title">
        <h2>Offerte</h2>
        <button type="button" className="btn-primary compact" onClick={() => setEditing({ id: null })}>Nuova offerta</button>
      </div>
      {offers.length === 0 && <p className="empty">Nessuna offerta. Creane una, per esempio un menu a prezzo fisso.</p>}
      <ul className="row-list">
        {offers.map(o => (
          <li key={o.id} className={`row${o.active ? '' : ' is-off'}`}>
            <button type="button" className="row-main row-open" onClick={() => setEditing({ id: o.id })} aria-label={`Modifica ${o.title}`}>
              <span className="row-name">{o.title}</span>
              <span className="row-sub">{formatPrice(o.price)} · {o.dishIds.filter(id => dishes.some(d => d.id === id)).length} piatti{o.active ? '' : ' · non attiva'}</span>
            </button>
            <div className="row-actions">
              <button type="button" role="switch" aria-checked={o.active} aria-label={`Offerta ${o.title} attiva`} className="svc-switch" onClick={() => setActive(o, !o.active)}>
                <span className="track"><span className="knob" /></span>
                <span className="svc-switch-label">{o.active ? 'Attiva' : 'Spenta'}</span>
              </button>
              <button type="button" className="btn-small danger" aria-label={`Elimina ${o.title}`} onClick={() => remove(o)}>Elimina</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

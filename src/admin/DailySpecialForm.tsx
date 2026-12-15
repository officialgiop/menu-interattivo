import { useId, useMemo, useState, type FormEvent } from 'react';
import type { AllergenId, Dish, MediaRef } from '../domain/types';
import { parsePrice, validateDish } from '../domain/validation';
import { saveMedia } from '../store/media';
import { update } from '../store/menuStore';
import { useMediaUrl, useMenu } from '../store/useMenu';
import { AllergenPicker } from './AllergenPicker';
import { PRICE_ERROR } from './PriceEditor';

const ALLERGEN_ERROR = 'Dichiara gli allergeni (anche "Nessuno")';

interface Props {
  onClose: () => void;
  onSaved?: (dish: Dish) => void;
}

/** `crypto.randomUUID` esiste solo in contesti sicuri: su http in rete locale (telefono in sala) manca. */
export function newDishId(): string {
  const uuid = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().slice(0, 8)
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `d-${uuid}`;
}

/** Modulo corto per creare al volo il piatto del giorno (spec §7.1). */
export function DailySpecialForm({ onClose, onSaved }: Props) {
  const menu = useMenu();
  const foodCategories = useMemo(
    () => menu.categories
      .filter(c => c.course !== 'vino' && c.course !== 'bibita')
      .sort((a, b) => a.order - b.order),
    [menu.categories],
  );

  const [name, setName] = useState('');
  const [priceText, setPriceText] = useState('');
  const [categoryId, setCategoryId] = useState(foodCategories[0]?.id ?? '');
  const [description, setDescription] = useState('');
  const [allergens, setAllergens] = useState<AllergenId[] | null>(null);
  const [photo, setPhoto] = useState<MediaRef | null>(null);
  const [photoState, setPhotoState] = useState<'idle' | 'saving' | 'error'>('idle');
  // Gli errori compaiono solo dopo che si è toccato il campo (la foto, di solito il primo gesto, non conta).
  const [touched, setTouched] = useState({ name: false, price: false, any: false });
  const photoUrl = useMediaUrl(photo);
  const ids = useId();

  const price = parsePrice(priceText);
  const draft: Dish = {
    id: '', categoryId, name: name.trim(), shortDescription: description.trim(), longDescription: '',
    price, media: photo ? [photo] : [], allergens, tags: [],
    available: true, pushed: false, dailySpecial: true, order: 0, pairing: null, wine: null,
  };
  const errors = validateDish(draft);
  const priceInvalid = priceText.trim() !== '' && price === null;
  const nameError = errors.find(e => e === 'Inserisci il nome');
  const priceError = priceInvalid ? PRICE_ERROR : errors.find(e => e === 'Inserisci il prezzo');
  const allergenError = errors.find(e => e === ALLERGEN_ERROR);
  const canSave = errors.length === 0 && !priceInvalid && categoryId !== '' && photoState !== 'saving';

  // Un tocco sullo sfondo chiude solo un modulo ancora intatto: mai perdere un piatto già compilato.
  const pristine = !touched.any && photo === null && photoState !== 'saving';
  const touch = (field?: 'name' | 'price') => setTouched(t => ({ ...t, any: true, ...(field ? { [field]: true } : {}) }));

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoState('saving');
    try {
      setPhoto(await saveMedia(file));
      setPhotoState('idle');
    } catch {
      setPhotoState('error');
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    const dish: Dish = { ...draft, id: newDishId() };
    update(s => {
      const inCategory = s.dishes.filter(d => d.categoryId === categoryId);
      dish.order = inCategory.length ? Math.max(...inCategory.map(d => d.order)) + 1 : 0;
      s.dishes.forEach(d => { d.dailySpecial = false; });
      s.dishes.push(dish);
    });
    onSaved?.(dish);
    onClose();
  }

  return (
    <div className="ds-backdrop" role="presentation" onClick={e => { if (e.target === e.currentTarget && pristine) onClose(); }}>
      <form className="ds-sheet" role="dialog" aria-modal="true" aria-labelledby={`${ids}-t`} onSubmit={onSubmit} noValidate>
        <header className="ds-head">
          <h2 id={`${ids}-t`}>Piatto del giorno</h2>
          <button type="button" className="a-icon" onClick={onClose} aria-label="Chiudi">✕</button>
        </header>

        <div className="ds-body">
          <label className="photo-field" htmlFor={`${ids}-photo`}>
            {photoUrl
              ? <img src={photoUrl} alt="Anteprima foto" />
              : <span className="photo-empty">
                  <span className="photo-icon" aria-hidden="true">📷</span>
                  <span>{photoState === 'saving' ? 'Caricamento foto…' : 'Scatta o scegli una foto'}</span>
                  <span className="photo-hint">Facoltativa</span>
                </span>}
            {photoUrl && <span className="photo-change">Cambia foto</span>}
          </label>
          <input
            id={`${ids}-photo`}
            className="visually-hidden"
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="Foto del piatto"
            onChange={e => void onPhoto(e.target.files?.[0])}
          />
          {photoState === 'error' && <p className="field-error">Non è stato possibile salvare la foto, riprova</p>}

          <div className="field">
            <label htmlFor={`${ids}-name`}>Nome</label>
            <input
              id={`${ids}-name`} type="text" autoComplete="off" value={name}
              aria-invalid={(touched.name && !!nameError) || undefined}
              onChange={e => { setName(e.target.value); touch('name'); }}
              onBlur={() => touch('name')}
            />
            {touched.name && nameError && <p className="field-error">{nameError}</p>}
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor={`${ids}-price`}>Prezzo</label>
              <div className="input-euro">
                <input
                  id={`${ids}-price`} type="text" inputMode="decimal" placeholder="0,00" value={priceText}
                  aria-invalid={(touched.price && !!priceError) || undefined}
                  onChange={e => { setPriceText(e.target.value); touch('price'); }}
                  onBlur={() => touch('price')}
                />
                <span aria-hidden="true">€</span>
              </div>
              {touched.price && priceError && <p className="field-error">{priceError}</p>}
            </div>
            <div className="field">
              <label htmlFor={`${ids}-cat`}>Categoria</label>
              <select id={`${ids}-cat`} value={categoryId} onChange={e => { setCategoryId(e.target.value); touch(); }}>
                {foodCategories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor={`${ids}-desc`}>Descrizione breve <span className="optional">facoltativa</span></label>
            <textarea
              id={`${ids}-desc`} rows={2} maxLength={140} value={description}
              onChange={e => { setDescription(e.target.value); touch(); }}
            />
          </div>

          <div className="field">
            <span className="field-label">Allergeni</span>
            <AllergenPicker value={allergens} onChange={v => { setAllergens(v); touch(); }} />
            {touched.any && allergenError && <p className="field-error">{allergenError}</p>}
          </div>
        </div>

        <footer className="ds-foot">
          <button type="submit" className="btn-primary" disabled={!canSave}>Salva piatto del giorno</button>
        </footer>
      </form>
    </div>
  );
}

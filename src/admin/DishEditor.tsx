import { useId, useMemo, useState, type FormEvent } from 'react';
import type { AllergenId, Dish, MediaRef, Pairing, Tag, WineInfo } from '../domain/types';
import { parsePrice, validateDish } from '../domain/validation';
import { newId } from '../store/ids';
import { update } from '../store/menuStore';
import { useMenu } from '../store/useMenu';
import { AllergenPicker } from './AllergenPicker';
import { MediaEditor } from './MediaEditor';
import { PairingEditor } from './PairingEditor';
import { PRICE_ERROR } from './PriceEditor';
import { WineFields, type WineDraft } from './WineFields';

const TAGS: { id: Tag; label: string }[] = [
  { id: 'vegetariano', label: 'Vegetariano' }, { id: 'vegano', label: 'Vegano' }, { id: 'leggero', label: 'Leggero' },
  { id: 'piccante', label: 'Piccante' }, { id: 'bambini', label: 'Per bambini' },
];

const toText = (n: number | null) => (n === null ? '' : String(n).replace('.', ','));
const emptyWine: WineDraft = { type: 'rosso', glassText: '', bottleText: '', winery: '', region: '', vintageText: '' };
const wineToDraft = (w: WineInfo): WineDraft => ({
  type: w.type, glassText: toText(w.glassPrice), bottleText: toText(w.bottlePrice),
  winery: w.winery, region: w.region, vintageText: w.vintage === null ? '' : String(w.vintage),
});

interface Props {
  /** `null` = nuovo piatto. */
  dishId: string | null;
  initialCategoryId?: string;
  onClose: () => void;
}

/** Scheda completa di un piatto (nuovo o esistente). Il salvataggio è bloccato da `validateDish`. */
export function DishEditor({ dishId, initialCategoryId, onClose }: Props) {
  const menu = useMenu();
  const ids = useId();
  const existing = useMemo(() => menu.dishes.find(d => d.id === dishId) ?? null, [menu.dishes, dishId]);
  const categories = useMemo(() => [...menu.categories].sort((a, b) => a.order - b.order), [menu.categories]);

  const [name, setName] = useState(existing?.name ?? '');
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? initialCategoryId ?? categories[0]?.id ?? '');
  const [shortDescription, setShort] = useState(existing?.shortDescription ?? '');
  const [longDescription, setLong] = useState(existing?.longDescription ?? '');
  const [priceText, setPriceText] = useState(toText(existing?.price ?? null));
  const [wine, setWine] = useState<WineDraft>(existing?.wine ? wineToDraft(existing.wine) : emptyWine);
  const [media, setMedia] = useState<MediaRef[]>(existing?.media ?? []);
  const [allergens, setAllergens] = useState<AllergenId[] | null>(existing ? existing.allergens : null);
  const [tags, setTags] = useState<Tag[]>(existing?.tags ?? []);
  const [available, setAvailable] = useState(existing?.available ?? true);
  const [pushed, setPushed] = useState(existing?.pushed ?? false);
  const [dailySpecial, setDailySpecial] = useState(existing?.dailySpecial ?? false);
  const [pairing, setPairing] = useState<Pairing>(existing?.pairing ?? { wineId: null, sideId: null, reason: '' });

  const courseOf = (id: string) => menu.categories.find(c => c.id === id)?.course;
  const isWine = courseOf(categoryId) === 'vino';

  const price = parsePrice(priceText);
  const glass = parsePrice(wine.glassText);
  const bottle = parsePrice(wine.bottleText);
  const vintage = /^\d{4}$/.test(wine.vintageText.trim()) ? Number(wine.vintageText) : null;
  const glassError = wine.glassText.trim() !== '' && glass === null ? PRICE_ERROR : undefined;
  const bottleError = wine.bottleText.trim() !== '' && bottle === null ? PRICE_ERROR : undefined;
  const vintageError = wine.vintageText.trim() !== '' && vintage === null ? 'Scrivi l\'annata con 4 cifre, per esempio 2020' : undefined;
  const priceError = !isWine && priceText.trim() !== '' && price === null ? PRICE_ERROR : undefined;

  const draft: Dish = {
    id: existing?.id ?? '', categoryId, name: name.trim(), shortDescription: shortDescription.trim(),
    longDescription: longDescription.trim(),
    price: isWine ? null : price,
    media, allergens, tags, available, pushed, dailySpecial,
    order: existing?.order ?? 0,
    pairing: !isWine && (pairing.wineId || pairing.sideId || pairing.reason.trim())
      ? { ...pairing, reason: pairing.reason.trim() } : null,
    wine: isWine
      ? { type: wine.type, glassPrice: glass, bottlePrice: bottle, winery: wine.winery.trim(), region: wine.region.trim(), vintage }
      : null,
  };
  const formatErrors = [priceError, glassError, bottleError, vintageError].filter((e): e is string => !!e);
  // I prezzi scritti male hanno già il loro messaggio sotto il campo: qui non si ripetono.
  const missing = validateDish(draft).filter(e => !(formatErrors.length && e.startsWith('Inserisci il prezzo')));
  const canSave = missing.length === 0 && formatErrors.length === 0 && categoryId !== '';

  const toggleTag = (t: Tag) => setTags(cur => (cur.includes(t) ? cur.filter(x => x !== t) : [...cur, t]));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    update(s => {
      const orderIn = (cat: string) => {
        const inCat = s.dishes.filter(d => d.categoryId === cat && d.id !== existing?.id);
        return inCat.length ? Math.max(...inCat.map(d => d.order)) + 1 : 0;
      };
      if (dailySpecial) s.dishes.forEach(d => { d.dailySpecial = false; });
      const at = existing ? s.dishes.findIndex(d => d.id === existing.id) : -1;
      if (at >= 0) {
        const order = s.dishes[at].categoryId === categoryId ? s.dishes[at].order : orderIn(categoryId);
        s.dishes[at] = { ...draft, id: existing!.id, order };
      } else {
        s.dishes.push({ ...draft, id: newId('d'), order: orderIn(categoryId) });
      }
    });
    onClose();
  }

  return (
    <form className="dish-editor" onSubmit={onSubmit} noValidate aria-label={existing ? 'Modifica piatto' : 'Nuovo piatto'}>
      <div className="editor-head">
        <button type="button" className="btn-back" onClick={onClose}>← Torna all'elenco</button>
        <h2>{existing ? 'Modifica piatto' : 'Nuovo piatto'}</h2>
      </div>

      <section className="card">
        <div className="field">
          <label htmlFor={`${ids}-name`}>Nome</label>
          <input id={`${ids}-name`} type="text" autoComplete="off" value={name} onChange={e => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`${ids}-cat`}>Categoria</label>
          <select id={`${ids}-cat`} value={categoryId} onChange={e => setCategoryId(e.target.value)}>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        {isWine
          ? <WineFields value={wine} onChange={setWine} glassError={glassError} bottleError={bottleError} vintageError={vintageError} />
          : (
            <div className="field">
              <label htmlFor={`${ids}-price`}>Prezzo</label>
              <div className="input-euro narrow">
                <input id={`${ids}-price`} type="text" inputMode="decimal" placeholder="0,00" value={priceText}
                  aria-invalid={priceError ? true : undefined} onChange={e => setPriceText(e.target.value)} />
                <span aria-hidden="true">€</span>
              </div>
              {priceError && <p className="field-error">{priceError}</p>}
            </div>
          )}
        <div className="field">
          <label htmlFor={`${ids}-short`}>Descrizione breve <span className="optional">facoltativa</span></label>
          <input id={`${ids}-short`} type="text" maxLength={140} value={shortDescription} onChange={e => setShort(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`${ids}-long`}>Descrizione completa <span className="optional">facoltativa</span></label>
          <textarea id={`${ids}-long`} rows={4} value={longDescription} onChange={e => setLong(e.target.value)} />
        </div>
      </section>

      <section className="card">
        <h3>Foto e video</h3>
        <MediaEditor value={media} onChange={setMedia} />
      </section>

      <section className="card">
        <h3>Allergeni</h3>
        <AllergenPicker value={allergens} onChange={setAllergens} />
      </section>

      <section className="card">
        <h3>Caratteristiche</h3>
        <div className="check-grid">
          {TAGS.map(t => (
            <label key={t.id} className="check">
              <input type="checkbox" checked={tags.includes(t.id)} onChange={() => toggleTag(t.id)} /> {t.label}
            </label>
          ))}
        </div>
        <div className="check-grid">
          <label className="check"><input type="checkbox" checked={available} onChange={e => setAvailable(e.target.checked)} /> Disponibile</label>
          <label className="check"><input type="checkbox" checked={pushed} onChange={e => setPushed(e.target.checked)} /> Da consigliare</label>
          <label className="check"><input type="checkbox" checked={dailySpecial} onChange={e => setDailySpecial(e.target.checked)} /> Piatto del giorno</label>
        </div>
      </section>

      {!isWine && (
        <section className="card">
          <h3>Abbinamento</h3>
          <PairingEditor dishes={menu.dishes} categoryCourse={courseOf} selfId={existing?.id ?? null} value={pairing} onChange={setPairing} />
        </section>
      )}

      <footer className="editor-foot">
        {missing.length > 0 && (
          <ul className="missing" aria-label="Cosa manca per salvare">
            {missing.map(m => <li key={m}>{m}</li>)}
          </ul>
        )}
        <div className="foot-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>Annulla</button>
          <button type="submit" className="btn-primary" disabled={!canSave}>Salva piatto</button>
        </div>
      </footer>
    </form>
  );
}

import { useEffect, useMemo, useRef, useState, type FormEvent, type RefObject } from 'react';
import { buildPath, pathSignature, respectsNeeds, swapItem, type PathAnswers, type PathResult } from '../assistant/path';
import { answerQuestion } from '../assistant/freeQuestion';
import { ALLERGEN_DISCLAIMER, ALLERGENS, SHOW_ALLERGEN_DISCLAIMER } from '../domain/allergens';
import { dishPrice, formatAmount } from '../domain/format';
import { dishById, isOffered, needsPhrase, NO_FILTERS, recommendable } from '../domain/selectors';
import type { AllergenId, Course, Dish, Filters, MenuState } from '../domain/types';
import { setQty, useOrder } from '../store/orderStore';
import { useMenu } from '../store/useMenu';
import { Icons, WINE_TYPE_LABELS } from './DishSlide';
import { MaitrePortrait } from './MaitreMark';
import { MediaThumb } from './MediaView';
import { Sheet } from './Sheet';

const NO_PATH_TEXT = 'Non trovo piatti adatti alle tue scelte: chiedi pure allo staff.';
const OVER_BUDGET_TEXT = 'Il percorso più vicino al tuo budget';

const HUNGER: { value: PathAnswers['hunger']; label: string; note: string }[] = [
  { value: 'spuntino', label: 'Un piatto solo', note: 'qualcosa di veloce' },
  { value: 'normale', label: 'Due o tre piatti', note: 'un pasto normale' },
  { value: 'tanta', label: 'Menu completo', note: 'antipasto, primo, secondo e dolce' },
];
const FEATURED_ALLERGENS: AllergenId[] = ['glutine', 'latte', 'frutta_guscio', 'crostacei', 'pesce', 'uova'];
const WINES: { value: PathAnswers['wine']; label: string; note?: string; recap: string }[] = [
  { value: 'rosso', label: 'Rosso', recap: 'Vino rosso' },
  { value: 'bianco', label: 'Bianco', recap: 'Vino bianco' },
  { value: 'bollicine', label: 'Bollicine', note: 'spumante', recap: 'Bollicine' },
  { value: 'fai_tu', label: 'Scegli tu', note: 'il Maître abbina quello giusto', recap: 'Vino a scelta del Maître' },
  { value: 'niente', label: 'No, grazie', recap: 'Senza vino' },
];
const BUDGETS: { value: PathAnswers['budget']; label: string }[] = [
  { value: 30, label: 'Circa 30 €' }, { value: 50, label: 'Circa 50 €' }, { value: null, label: 'Senza limiti' },
];
const COURSE_LABELS: Record<Course, string> = {
  antipasto: 'Antipasto', primo: 'Primo', secondo: 'Secondo', contorno: 'Contorno', dolce: 'Dolce', bibita: 'Da bere', vino: 'Vino',
};
const QUESTIONS = [
  { title: 'Quanto vuoi mangiare?', help: 'Decide quanti piatti ti propongo.' },
  { title: 'C’è qualcosa che non mangi?', help: 'Tocca quello che devo escludere dalle proposte.' },
  { title: 'Ti abbino un vino?', help: 'Un vino scelto per i tuoi piatti.' },
  { title: 'Quanto vuoi spendere?', help: 'A persona, vino compreso.' },
];

/** La risposta data alla domanda `i`, in poche parole (riepilogo). */
function answerText(a: PathAnswers, i: number): string {
  if (i === 0) return HUNGER.find(h => h.value === a.hunger)!.label;
  if (i === 1) {
    const out = ALLERGENS.filter(x => a.allergens.includes(x.id)).map(x => x.label.toLowerCase());
    const parts = [a.diet === 'vegano' ? 'Vegano' : a.diet === 'vegetariano' ? 'Vegetariano' : null, out.length ? `Senza ${out.join(', ')}` : null];
    return parts.filter(Boolean).join(' · ') || 'Mangio tutto';
  }
  if (i === 2) return WINES.find(w => w.value === a.wine)!.recap;
  return BUDGETS.find(b => b.value === a.budget)!.label;
}

/** Porta `el` in cima all'area scorrevole del pannello (mai lo scroll della pagina, che dentro l'iframe della demo si sposterebbe). */
export function scrollSheetTo(el: HTMLElement | null) {
  const body = el?.closest('.sheet__body');
  if (!el || !body || typeof body.scrollTo !== 'function') return;
  const top = el.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 8;
  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  body.scrollTo({ top: Math.max(0, top), behavior: reduce ? 'instant' : 'smooth' });
}

const EMPTY_ANSWERS: PathAnswers = { hunger: 'normale', allergens: [], diet: null, wine: 'fai_tu', budget: null };

type Outcome = { kind: 'path'; path: PathResult } | { kind: 'none' };

/** Il percorso mostrato vale ancora? (piatti disponibili, allergeni ed esigenze rispettati, prezzi invariati) */
function stillValid(s: MenuState, a: PathAnswers, p: PathResult): boolean {
  const ok = (id: string) => {
    const d = dishById(s, id);
    return d && isOffered(s, d) && respectsNeeds(d, a) ? d : null;
  };
  let total = 0;
  for (const item of p.items) {
    const d = ok(item.dishId);
    if (!d) return false;
    total += dishPrice(d) ?? 0;
  }
  if (p.wineId) {
    const w = ok(p.wineId);
    if (!w) return false;
    total += dishPrice(w) ?? 0;
  }
  return Math.abs(total - p.total) < 0.005;
}

interface AssistantSheetProps {
  open: boolean;
  onClose: () => void;
  onOpenDish: (dishId: string) => void;
  filters?: Filters;
}

/**
 * "Chiedi al Maître": percorso guidato in quattro tocchi e, sotto, la domanda libera.
 * Lo stato resta mentre il pannello è chiuso: chi tocca un piatto e torna ritrova il suo percorso.
 */
export function AssistantSheet({ open, onClose, onOpenDish, filters = NO_FILTERS }: AssistantSheetProps) {
  const fullMenu = useMenu();
  // Percorso e risposte pescano solo tra ciò che i filtri accesi permettono.
  const menu = useMemo(() => recommendable(fullMenu, filters), [fullMenu, filters]);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<PathAnswers>(EMPTY_ANSWERS);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const [question, setQuestion] = useState('');
  const [asked, setAsked] = useState<string | null>(null);

  const show = (path: PathResult | null) => {
    if (!path) { setOutcome({ kind: 'none' }); return; }
    setOutcome({ kind: 'path', path });
    const sig = pathSignature(path);
    setSeen(list => (list.includes(sig) ? list : [...list, sig]));
  };

  // Il ristoratore cambia il menu mentre il percorso è aperto: se non vale più, si ricompone.
  useEffect(() => {
    if (outcome?.kind === 'path' && !stillValid(menu, answers, outcome.path)) show(buildPath(menu, answers));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu]);

  // La risposta si ricalcola sullo stato attuale del menu: mai un piatto esaurito nel frattempo.
  const answer = useMemo(() => (asked ? answerQuestion(fullMenu, asked, filters) : null), [fullMenu, filters, asked]);

  const pathTop = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);
  useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    heading.current?.focus({ preventScroll: true });
  });

  // Quando compare il percorso, si porta in vista dall'inizio (la domanda libera resta sotto).
  const pathShown = outcome?.kind === 'path';
  useEffect(() => { if (pathShown) scrollSheetTo(pathTop.current); }, [pathShown]);

  // Dalla seconda domanda in poi la domanda sale in cima: si vede solo quello a cui rispondere.
  useEffect(() => { if (step > 0) scrollSheetTo(pathTop.current); }, [step]);

  const goTo = (n: number) => { focusNext.current = true; setStep(n); };
  const restart = () => {
    setAnswers(EMPTY_ANSWERS);
    setOutcome(null);
    goTo(0);
    scrollSheetTo(pathTop.current);
  };
  const finish = (a: PathAnswers) => {
    setAnswers(a);
    focusNext.current = true;
    show(buildPath(menu, a, seen));
  };

  // Dopo una domanda: la risposta sale in vista e prende il fuoco (su telefono si chiude la tastiera).
  const answerBox = useRef<HTMLDivElement>(null);
  const [askCount, setAskCount] = useState(0);
  useEffect(() => {
    if (askCount === 0) return;
    answerBox.current?.focus({ preventScroll: true });
    scrollSheetTo(answerBox.current);
  }, [askCount]);


  const ask = (e: FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setAsked(q);
    setAskCount(n => n + 1);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Chiedi al Maître">
      <div className="assistant">
        <div className="assistant__hello">
          <MaitrePortrait />
          <p>Buonasera, sono il tuo Maître. Cerca un piatto, oppure rispondi a 4 domande e ti propongo cosa ordinare.</p>
        </div>

        {needsPhrase(filters) && <p className="assistant__needs">Tengo conto dei tuoi filtri: resto {needsPhrase(filters)}.</p>}

        <div className="assistant__search">
          <label className="assistant__label" htmlFor="ask-maitre">Cerca un piatto o fai una domanda</label>
          <form className="ask" onSubmit={ask}>
            <span className="ask__icon" aria-hidden="true">{Icons.search()}</span>
            <input
              className="ask__input"
              type="text"
              value={question}
              onChange={e => setQuestion(e.target.value)}
              id="ask-maitre"
              placeholder="Es. carbonara, senza glutine…"
              enterKeyHint="send"
              autoComplete="off"
            />
            <button type="submit" className="ask__send" aria-label="Chiedi">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5" /></svg>
            </button>
          </form>
        </div>

        {answer && (
          <div ref={answerBox} className="answer" aria-live="polite" tabIndex={-1}>
            <p className="answer__q">«{asked}»</p>
            <p className="assistant__say" data-testid="answer-text">{answer.text}</p>
            {answer.kind === 'fallback' && (
              <button type="button" className="btn btn--accent" onClick={restart}>Guidami</button>
            )}
            {answer.dishIds.length > 0 && (
              <ul className="rows rows--compact">
                {answer.dishIds.map(id => dishById(fullMenu, id)).filter((d): d is Dish => !!d && d.available).map(d => (
                  <li key={d.id}>
                    <button type="button" className="row" data-testid="answer-card" data-dish-id={d.id} onClick={() => onOpenDish(d.id)}>
                      <MediaThumb media={d.media} title={d.name} />
                      <span className="row__main">
                        <span className="row__name">{d.name}</span>
                        {d.shortDescription && <span className="row__note">{d.shortDescription}</span>}
                      </span>
                      <span className="row__price">
                        {priceOf(d)}
                        {d.wine?.glassPrice != null && <span>al calice</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <p className="section-label assistant__or">Non sai cosa scegliere?</p>

        <div ref={pathTop} className="assistant__path">
          {outcome === null && (
            <Questions
              step={step}
              answers={answers}
              headingRef={heading}
              onChange={setAnswers}
              onAnswer={a => (step + 1 < QUESTIONS.length ? (setAnswers(a), goTo(step + 1)) : finish(a))}
              onGoTo={goTo}
            />
          )}
          {outcome?.kind === 'none' && (
            <div className="assistant__none">
              <h3 className="assistant__say" ref={heading} tabIndex={-1}>{NO_PATH_TEXT}</h3>
              <button type="button" className="btn btn--ghost btn--block" onClick={restart}>Ricomincia</button>
            </div>
          )}
          {outcome?.kind === 'path' && (
            <PathView
              menu={menu}
              answers={answers}
              path={outcome.path}
              headingRef={heading}
              onSwap={course => show(swapItem(menu, answers, outcome.path, course))}
              onOpenDish={onOpenDish}
              onRestart={restart}
            />
          )}
        </div>
      </div>
    </Sheet>
  );
}

const priceOf = (d: Dish) => {
  const p = dishPrice(d);
  return p === null ? '' : formatAmount(p);
};

// ───────── Le quattro domande ─────────

function Questions({ step, answers, headingRef, onChange, onAnswer, onGoTo }: {
  step: number;
  answers: PathAnswers;
  headingRef: RefObject<HTMLHeadingElement | null>;
  /** Scelta che resta sulla domanda (allergeni ed esigenze, multi-scelta). */
  onChange: (a: PathAnswers) => void;
  /** Risposta che passa alla domanda successiva (o al percorso, dopo l'ultima). */
  onAnswer: (a: PathAnswers) => void;
  /** Torna a una domanda già risposta. */
  onGoTo: (step: number) => void;
}) {
  const [allAllergens, setAllAllergens] = useState(() => answers.allergens.some(a => !FEATURED_ALLERGENS.includes(a)));
  const next = (patch: Partial<PathAnswers>) => onAnswer({ ...answers, ...patch });
  const shownAllergens = allAllergens ? ALLERGENS : ALLERGENS.filter(a => FEATURED_ALLERGENS.includes(a.id))
    .sort((x, y) => FEATURED_ALLERGENS.indexOf(x.id) - FEATURED_ALLERGENS.indexOf(y.id));
  const toggleAllergen = (id: AllergenId) => onChange({
    ...answers,
    allergens: answers.allergens.includes(id) ? answers.allergens.filter(a => a !== id) : [...answers.allergens, id],
  });
  const toggleDiet = (diet: 'vegetariano' | 'vegano') => onChange({ ...answers, diet: answers.diet === diet ? null : diet });
  const hasNeeds = answers.allergens.length > 0 || answers.diet !== null;

  return (
    <div className="question">
      <div className="question__top">
        <span className="eyebrow">Domanda {step + 1} di {QUESTIONS.length}</span>
        {step > 0 && <button type="button" className="link-btn" onClick={() => onGoTo(step - 1)}>← Indietro</button>}
      </div>
      <div className="question__bar" aria-hidden="true">
        {QUESTIONS.map((q, i) => <span key={q.title} className={i <= step ? 'is-on' : undefined} />)}
      </div>
      {step > 0 && (
        <ul className="question__recap" aria-label="Le tue risposte (tocca per cambiare)">
          {QUESTIONS.slice(0, step).map((q, i) => (
            <li key={q.title}><button type="button" onClick={() => onGoTo(i)}>{answerText(answers, i)}</button></li>
          ))}
        </ul>
      )}
      <h3 className="question__title" ref={headingRef} tabIndex={-1}>{QUESTIONS[step].title}</h3>
      <p className="question__help">{QUESTIONS[step].help}</p>

      {step === 0 && (
        <div className="choices">
          {HUNGER.map(h => (
            <button key={h.value} type="button" className="choice" onClick={() => next({ hunger: h.value })}>
              <span className="choice__label">{h.label}</span>
              <span className="choice__note">{h.note}</span>
            </button>
          ))}
        </div>
      )}

      {step === 1 && (
        <>
          <p className="question__group">Allergie e intolleranze</p>
          <div className="chips chips--exclude">
            {shownAllergens.map(a => (
              <button key={a.id} type="button" className="chip" aria-pressed={answers.allergens.includes(a.id)} onClick={() => toggleAllergen(a.id)}>
                {a.label}
              </button>
            ))}
            {!allAllergens && (
              <button type="button" className="chip chip--more" onClick={() => setAllAllergens(true)}>Altri…</button>
            )}
          </div>
          <p className="question__group">Dieta</p>
          <div className="chips">
            <button type="button" className="chip" aria-pressed={answers.diet === 'vegetariano'} onClick={() => toggleDiet('vegetariano')}>Vegetariano</button>
            <button type="button" className="chip" aria-pressed={answers.diet === 'vegano'} onClick={() => toggleDiet('vegano')}>Vegano</button>
          </div>
          {SHOW_ALLERGEN_DISCLAIMER && <p className="disclaimer">{ALLERGEN_DISCLAIMER}</p>}
          {/* Un solo pulsante, sempre visibile: dice cosa succede con la scelta fatta. */}
          <button type="button" className="btn btn--accent btn--block question__go" onClick={() => next({})}>
            {hasNeeds ? 'Continua' : 'Mangio tutto, continua'}
          </button>
        </>
      )}

      {step === 2 && (
        <div className="choices">
          {WINES.map(w => (
            <button key={w.value} type="button" className="choice" onClick={() => next({ wine: w.value })}>
              <span className="choice__label">{w.label}</span>
              {w.note && <span className="choice__note">{w.note}</span>}
            </button>
          ))}
        </div>
      )}

      {step === 3 && (
        <div className="choices">
          {BUDGETS.map(b => (
            <button key={b.label} type="button" className="choice" onClick={() => next({ budget: b.value })}>
              <span className="choice__label">{b.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ───────── Il percorso ─────────

function PathView({ menu, answers, path, headingRef, onSwap, onOpenDish, onRestart }: {
  menu: MenuState;
  answers: PathAnswers;
  path: PathResult;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onSwap: (course: Course) => void;
  onOpenDish: (dishId: string) => void;
  onRestart: () => void;
}) {
  const order = useOrder();
  const wine = path.wineId ? dishById(menu, path.wineId) ?? null : null;
  const ids = [...path.items.map(i => i.dishId), ...(wine ? [wine.id] : [])];
  const allIn = ids.every(id => order.some(l => l.dishId === id));
  const signature = pathSignature(path);
  // Finché il percorso non è stato ricomposto (piatto eliminato o cambiato), niente "Cambia".
  const valid = stillValid(menu, answers, path);
  const canSwap = (course: Course) => valid && pathSignature(swapItem(menu, answers, path, course)) !== signature;
  const addAll = () => { for (const id of ids) if (!order.some(l => l.dishId === id)) setQty(id, 1); };

  return (
    <div className="path">
      <h3 className="question__title" ref={headingRef} tabIndex={-1}>Ecco cosa ti propongo</h3>
      <p className="question__help">{QUESTIONS.map((_, i) => answerText(answers, i)).join(' · ')}</p>
      {path.overBudget && <p className="path__notice">{OVER_BUDGET_TEXT}</p>}

      <ul className="rows">
        {path.items.map(item => {
          const d = dishById(menu, item.dishId);
          if (!d) return null;
          return (
            <li key={item.course} className="path-row" data-testid="path-row" data-dish-id={d.id}>
              <button type="button" className="row" onClick={() => onOpenDish(d.id)}>
                <MediaThumb media={d.media} title={d.name} />
                <span className="row__main">
                  <span className="eyebrow">{COURSE_LABELS[item.course]}</span>
                  <span className="row__name">{d.name}</span>
                  <span className="row__note">{item.reason}</span>
                </span>
              </button>
              <span className="path-row__side">
                <span className="path-row__price">{priceOf(d)}</span>
                {canSwap(item.course) && (
                  <button type="button" className="path-row__swap" aria-label={`Cambia ${COURSE_LABELS[item.course].toLowerCase()}`} onClick={() => onSwap(item.course)}>
                    Cambia
                  </button>
                )}
              </span>
            </li>
          );
        })}
        {wine && (
          <li className="path-row" data-testid="path-wine" data-dish-id={wine.id}>
            <button type="button" className="row" onClick={() => onOpenDish(wine.id)}>
              <MediaThumb media={wine.media} title={wine.name} />
              <span className="row__main">
                <span className="eyebrow">Calice del Maître</span>
                <span className="row__name">{wine.name}</span>
                {wine.wine && <span className="row__note">{WINE_TYPE_LABELS[wine.wine.type]} · {wine.wine.winery}</span>}
              </span>
            </button>
            <span className="path-row__side">
              <span className="path-row__price">{priceOf(wine)}</span>
              {wine.wine?.glassPrice != null && <span className="path-row__unit">al calice</span>}
            </span>
          </li>
        )}
      </ul>

      <div className="order__total">
        <span>Totale indicativo</span>
        <span>{formatAmount(path.total)}</span>
      </div>
      <p className="path__fine">A persona{wine?.wine ? (wine.wine.glassPrice !== null ? ', vino al calice' : ', vino in bottiglia') : ''}.</p>
      {SHOW_ALLERGEN_DISCLAIMER && answers.allergens.length > 0 && <p className="disclaimer">{ALLERGEN_DISCLAIMER}</p>}

      <div className="path__actions">
        <button type="button" className={`btn btn--block ${allIn ? 'btn--ghost' : 'btn--accent'}`} onClick={addAll} disabled={allIn}>
          <span className="btn__icon">{Icons.heart(allIn)}</span>
          {allIn ? 'Tutto salvato' : 'Salva tutto'}
        </button>
        <button type="button" className="btn btn--ghost btn--block" onClick={onRestart}>Ricomincia</button>
      </div>
    </div>
  );
}

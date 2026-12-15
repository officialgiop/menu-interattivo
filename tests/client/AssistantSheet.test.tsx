import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { AssistantSheet } from '../../src/client/AssistantSheet';
import { ClientApp } from '../../src/client/ClientApp';
import { FALLBACK_TEXT } from '../../src/assistant/freeQuestion';
import { NUDGE_LIMITS } from '../../src/assistant/nudges';
import { ALLERGEN_DISCLAIMER } from '../../src/domain/allergens';
import { getState, resetDemo, update } from '../../src/store/menuStore';
import { clearOrder, getOrder, toggleFavorite } from '../../src/store/orderStore';
import { OPEN_NUDGE_DELAY_MS } from '../../src/client/NudgeToast';

// Questi test verificano l'avvertenza sugli allergeni: la accendono, perché nell'app è spenta (SHOW_ALLERGEN_DISCLAIMER).
vi.mock('../../src/domain/allergens', async (importOriginal) => {
  const m = await importOriginal<typeof import('../../src/domain/allergens')>();
  return { ...m, SHOW_ALLERGEN_DISCLAIMER: true, disclaimerTail: () => ` ${m.ALLERGEN_DISCLAIMER}.` };
});


beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetDemo();
  clearOrder();
});

const dish = (name: string) => getState().dishes.find(d => d.name === name)!;

interface PathChoice {
  hunger: 'Spuntino' | 'Normale' | 'Tanta';
  allergens?: string[];
  diet?: 'Vegetariano' | 'Vegano';
  wine: 'Rosso' | 'Bianco' | 'Bollicine' | 'Fai tu' | 'Niente vino';
  budget: '~30 €' | '~50 €' | 'Senza limiti';
}

function choose(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
}

/** Risponde alle quattro domande, una alla volta. */
function answerPath(c: PathChoice) {
  expect(screen.getByRole('heading', { name: 'Che fame hai?' })).toBeInTheDocument();
  choose(new RegExp(`^${c.hunger}`));
  expect(screen.getByRole('heading', { name: 'Allergie o esigenze?' })).toBeInTheDocument();
  const needs = [...(c.allergens ?? []), ...(c.diet ? [c.diet] : [])];
  if (needs.length === 0) {
    choose('Nessuna');
  } else {
    for (const n of needs) choose(n);
    choose('Continua');
  }
  expect(screen.getByRole('heading', { name: 'Vino?' })).toBeInTheDocument();
  choose(c.wine);
  expect(screen.getByRole('heading', { name: 'Budget a persona?' })).toBeInTheDocument();
  choose(c.budget);
}

const pathRows = () => screen.getAllByTestId('path-row');
const rowIds = () => pathRows().map(r => r.getAttribute('data-dish-id'));

function renderSheet() {
  const onOpenDish = vi.fn();
  render(<AssistantSheet open onClose={() => {}} onOpenDish={onOpenDish} />);
  return { onOpenDish };
}

describe('Percorso guidato', () => {
  test('quattro domande una alla volta; la domanda allergeni mostra i sei in evidenza e "Altri…" li mostra tutti', () => {
    renderSheet();
    choose(/^Normale/);
    for (const label of ['Glutine', 'Latte e derivati', 'Frutta a guscio', 'Crostacei', 'Pesce', 'Uova', 'Vegetariano', 'Vegano', 'Nessuna']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: 'Sedano' })).toBeNull();
    choose('Altri…');
    for (const label of ['Sedano', 'Senape', 'Lupini', 'Molluschi', 'Arachidi', 'Soia', 'Semi di sesamo', 'Anidride solforosa e solfiti']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    expect(screen.getByText(ALLERGEN_DISCLAIMER)).toBeInTheDocument();
  });

  test('con allergene glutine nessun piatto del percorso contiene glutine', () => {
    renderSheet();
    answerPath({ hunger: 'Tanta', allergens: ['Glutine'], wine: 'Rosso', budget: 'Senza limiti' });
    expect(screen.getByRole('heading', { name: 'Ecco il tuo percorso' })).toBeInTheDocument();
    const ids = rowIds();
    expect(ids.length).toBe(4);
    for (const id of ids) {
      const d = getState().dishes.find(x => x.id === id)!;
      expect(d.allergens).not.toBeNull();
      expect(d.allergens).not.toContain('glutine');
    }
    expect(screen.getByTestId('path-wine')).toBeInTheDocument();
    expect(screen.getByText('Totale indicativo')).toBeInTheDocument();
  });

  test('"Cambia" sostituisce una sola riga', () => {
    renderSheet();
    answerPath({ hunger: 'Tanta', wine: 'Fai tu', budget: 'Senza limiti' });
    const before = rowIds();
    fireEvent.click(within(pathRows()[1]).getByRole('button', { name: /^Cambia/ }));
    const after = rowIds();
    expect(after).toHaveLength(before.length);
    expect(after[1]).not.toBe(before[1]);
    expect(after.filter((id, i) => id !== before[i])).toHaveLength(1);
  });

  test('"♡ Salva tutto" mette in "La mia selezione" piatti e vino', () => {
    renderSheet();
    answerPath({ hunger: 'Normale', wine: 'Rosso', budget: 'Senza limiti' });
    const ids = rowIds();
    const wineId = screen.getByTestId('path-wine').getAttribute('data-dish-id');
    expect(wineId).toBeTruthy();
    choose(/Salva tutto/);
    const ordered = getOrder().map(l => l.dishId);
    expect(ordered).toEqual(expect.arrayContaining([...ids, wineId]));
    expect(ordered).toHaveLength(ids.length + 1);
    expect(screen.getByRole('button', { name: /Tutto salvato/ })).toBeDisabled();
  });

  test('budget superato: avviso "Il percorso più vicino al tuo budget"', () => {
    renderSheet();
    answerPath({ hunger: 'Tanta', wine: 'Rosso', budget: '~30 €' });
    expect(screen.getByText('Il percorso più vicino al tuo budget')).toBeInTheDocument();
  });

  test('nessun piatto adatto: messaggio gentile', () => {
    renderSheet();
    answerPath({ hunger: 'Spuntino', diet: 'Vegano', wine: 'Niente vino', budget: 'Senza limiti' });
    expect(screen.getByText('Non trovo piatti adatti alle tue scelte: chiedi pure allo staff.')).toBeInTheDocument();
    expect(screen.queryAllByTestId('path-row')).toHaveLength(0);
  });

  test('"Ricomincia" torna alla prima domanda e non ripropone lo stesso percorso', () => {
    renderSheet();
    const choice: PathChoice = { hunger: 'Normale', wine: 'Rosso', budget: 'Senza limiti' };
    answerPath(choice);
    const first = [...rowIds(), screen.getByTestId('path-wine').getAttribute('data-dish-id')].join('|');
    choose('Ricomincia');
    answerPath(choice);
    const second = [...rowIds(), screen.getByTestId('path-wine').getAttribute('data-dish-id')].join('|');
    expect(second).not.toBe(first);
  });

  test('un piatto del percorso diventa esaurito: il percorso si aggiorna e non lo cita più', () => {
    renderSheet();
    answerPath({ hunger: 'Normale', wine: 'Rosso', budget: 'Senza limiti' });
    const gone = rowIds()[0]!;
    act(() => update(s => { s.dishes.find(d => d.id === gone)!.available = false; }));
    expect(rowIds()).not.toContain(gone);
    expect(pathRows().length).toBeGreaterThan(0);
  });

  test('escludendo i solfiti nessun calice nel percorso (C1)', () => {
    renderSheet();
    expect(screen.getByRole('heading', { name: 'Che fame hai?' })).toBeInTheDocument();
    choose(/^Normale/);
    choose('Altri…');
    choose('Anidride solforosa e solfiti');
    choose('Continua');
    choose('Fai tu');
    choose('Senza limiti');
    expect(screen.getByRole('heading', { name: 'Ecco il tuo percorso' })).toBeInTheDocument();
    expect(screen.queryByTestId('path-wine')).toBeNull();
    expect(screen.queryByText('Calice del sommelier')).toBeNull();
    choose(/Salva tutto/);
    expect(getOrder().every(l => getState().dishes.find(d => d.id === l.dishId)!.wine === null)).toBe(true);
  });

  test('il calice del percorso dichiara un allergene escluso: il percorso si ricompone senza (C1)', () => {
    renderSheet();
    answerPath({ hunger: 'Normale', allergens: ['Glutine'], wine: 'Rosso', budget: 'Senza limiti' });
    const wineId = screen.getByTestId('path-wine').getAttribute('data-dish-id')!;
    act(() => update(s => { s.dishes.find(d => d.id === wineId)!.allergens = ['solfiti', 'glutine']; }));
    expect(screen.queryByTestId('path-wine')?.getAttribute('data-dish-id')).not.toBe(wineId);
  });

  test('un piatto del percorso viene eliminato: niente schermo bianco, il percorso si ricompone (C3)', () => {
    render(<ClientApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Chiedi al Maître…' }));
    answerPath({ hunger: 'Tanta', wine: 'Fai tu', budget: 'Senza limiti' });
    const gone = rowIds()[0]!;
    act(() => update(s => { s.dishes = s.dishes.filter(d => d.id !== gone); }));
    expect(screen.getByRole('heading', { name: 'Ecco il tuo percorso' })).toBeInTheDocument();
    expect(rowIds()).not.toContain(gone);
    expect(pathRows().length).toBeGreaterThan(0);
  });

  test('tocco su una riga del percorso porta al piatto', () => {
    const { onOpenDish } = renderSheet();
    answerPath({ hunger: 'Spuntino', wine: 'Niente vino', budget: 'Senza limiti' });
    const id = rowIds()[0]!;
    const name = getState().dishes.find(d => d.id === id)!.name;
    fireEvent.click(within(pathRows()[0]).getByRole('button', { name: new RegExp(name) }));
    expect(onOpenDish).toHaveBeenCalledWith(id);
  });
});

describe('Domanda libera', () => {
  function ask(text: string) {
    fireEvent.change(screen.getByRole('textbox', { name: 'Oppure chiedimi quello che vuoi…' }), { target: { value: text } });
    choose('Chiedi');
  }

  test('"ciao" → testo di ripiego e pulsante "Guidami" che apre il percorso', () => {
    renderSheet();
    choose(/^Normale/);
    ask('ciao');
    expect(screen.getByText(FALLBACK_TEXT)).toBeInTheDocument();
    choose('Guidami');
    expect(screen.getByRole('heading', { name: 'Che fame hai?' })).toBeInTheDocument();
  });

  test('risposta con al massimo 3 schede toccabili che portano al piatto', () => {
    const { onOpenDish } = renderSheet();
    ask('cosa mi consigli di dolce?');
    const cards = screen.getAllByTestId('answer-card');
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.length).toBeLessThanOrEqual(3);
    fireEvent.click(cards[0]);
    expect(onOpenDish).toHaveBeenCalledWith(cards[0].getAttribute('data-dish-id'));
  });

  test('domanda sugli allergeni: dati del piatto e "chiedi conferma al personale"', () => {
    renderSheet();
    ask('la carbonara ha glutine?');
    const text = screen.getByTestId('answer-text').textContent!;
    expect(text).toContain('Spaghetti alla carbonara contiene');
    expect(text).toContain(ALLERGEN_DISCLAIMER);
  });
});

describe('Assistente dentro il menu', () => {
  test('la barra apre il pannello; una scheda della risposta porta al piatto nella vista immersiva', () => {
    render(<ClientApp />);
    choose('Chiedi al Maître…');
    const sheet = screen.getByRole('dialog', { name: 'Chiedi al Maître' });
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'carbonara' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Chiedi' }));
    fireEvent.click(within(sheet).getAllByTestId('answer-card')[0]);
    const strip = screen.getByRole('navigation', { name: 'Categorie del menu' });
    expect(within(strip).getByRole('button', { current: true })).toHaveTextContent('Primi');
    const slides = screen.getAllByTestId('dish-slide');
    const pos = slides.findIndex(s => s.getAttribute('aria-label') === 'Spaghetti alla carbonara');
    expect(within(strip).getByRole('button', { current: true })).toHaveTextContent(`${pos + 1}/${slides.length}`);
  });
});

describe('Suggerimenti spontanei', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
  const note = () => screen.queryByTestId('nudge');
  const closeNote = () => { fireEvent.click(within(note()!).getByRole('button', { name: /Chiudi il suggerimento/ })); advance(300); };

  test('all\'apertura: piatto del giorno; resta fisso finché non si scorre', () => {
    render(<ClientApp />);
    expect(note()).toBeNull();
    advance(OPEN_NUDGE_DELAY_MS);
    expect(note()).toHaveTextContent('Stasera lo chef consiglia: Risotto ai gamberi rossi e limone');
    advance(10 * 60_000);
    expect(note()).not.toBeNull();
    fireEvent.scroll(screen.getByTestId('client-root'));
    expect(note()).toBeNull();
  });

  test('il messaggio sparisce cambiando pagina o categoria', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    expect(note()).not.toBeNull();
    choose('Sfoglia il menu');
    expect(note()).toBeNull();
    act(() => toggleFavorite(dish('Spaghetti alla carbonara').id));
    expect(note()).not.toBeNull();
    choose(/^Secondi/);
    expect(note()).toBeNull();
  });

  test('tocco sulla nota: il piatto suggerito si apre come scheda, senza cambiare menu', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    fireEvent.click(screen.getByRole('button', { name: /Stasera lo chef consiglia/ }));
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByRole('heading', { name: /Risotto ai gamberi/ })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: /Salva nella mia selezione/ })).toBeInTheDocument();
    advance(400);
    expect(note()).toBeNull();
  });

  test('✕ chiude la nota', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi il suggerimento' }));
    advance(400);
    expect(note()).toBeNull();
  });

  test('apertura e ♡ su antipasti con vino: tre suggerimenti spontanei e mai un quarto', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    expect(note()).toHaveTextContent('Risotto ai gamberi rossi e limone');
    closeNote();
    advance(NUDGE_LIMITS.minGapMs);

    act(() => toggleFavorite(dish('Battuta di Fassona al coltello').id));
    expect(note()).toHaveTextContent('Con questo, un calice di Franciacorta Brut Cuvée Prestige?');
    closeNote();
    advance(NUDGE_LIMITS.minGapMs);

    act(() => toggleFavorite(dish('Tagliere del Borgo').id));
    expect(note()).toHaveTextContent('Con questo, un calice di');
    closeNote();
    advance(NUDGE_LIMITS.minGapMs);
    act(() => toggleFavorite(dish('Vellutata di piselli e menta').id));
    expect(note()).toBeNull();
  });

  test('♡ su un primo o un secondo: niente vino nel suggerimento, solo la portata successiva', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    // Il suggerimento di apertura è appena comparso: il consiglio chiesto con il ♡ non aspetta pause.
    act(() => toggleFavorite(dish('Spaghetti alla carbonara').id));
    expect(note()).toHaveTextContent('Per proseguire, un secondo:');
    expect(note()).not.toHaveTextContent('calice');
    act(() => toggleFavorite(dish('Tagliata di controfiletto con rucola e Grana').id));
    expect(note()).toHaveTextContent('Con questo, un contorno:');
    expect(note()).not.toHaveTextContent('calice');
  });

  test('tocco sul vino consigliato (♡ su un antipasto): si apre la sua scheda, senza lasciare il piatto', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    advance(NUDGE_LIMITS.minGapMs);
    act(() => toggleFavorite(dish('Battuta di Fassona al coltello').id));
    fireEvent.click(within(note()!).getByRole('button', { name: /Con questo, un calice di Franciacorta/ }));
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByRole('heading', { name: /Franciacorta/ })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: /Salva nella mia selezione/ })).toBeInTheDocument();
  });

  test('♡ su un primo: il tocco sul secondo consigliato lo apre come scheda sopra la slide', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    act(() => toggleFavorite(dish('Spaghetti alla carbonara').id));
    const text = note()!.textContent!;
    const name = getState().dishes.find(d => text.includes(d.name) && d.name !== 'Spaghetti alla carbonara')!.name;
    fireEvent.click(within(note()!).getByRole('button', { name: new RegExp(name) }));
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByRole('heading', { name })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: /Salva nella mia selezione/ })).toBeInTheDocument();
  });

  test('♡ su un secondo: il tocco sul contorno consigliato lo apre come scheda', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    act(() => toggleFavorite(dish('Tagliata di controfiletto con rucola e Grana').id));
    fireEvent.click(within(note()!).getByRole('button', { name: /Con questo, un contorno:/ }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: /Salva nella mia selezione/ })).toBeInTheDocument();
  });

  test('piatto salvato con vino consigliato: l\'icona 🍷 lampeggia finché non la si apre', () => {
    render(<ClientApp />);
    choose('Sfoglia il menu');
    choose(/^Primi/);
    const wineBtn = () => screen.getAllByRole('button', { name: 'Vino abbinato' })[0];
    expect(wineBtn()).not.toHaveClass('action--hint');
    fireEvent.click(screen.getAllByRole('button', { name: /^Salva nella mia selezione$/ })[0]);
    expect(wineBtn()).toHaveClass('action--hint');
    fireEvent.click(wineBtn());
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }));
    expect(wineBtn()).not.toHaveClass('action--hint');
  });

  test('un primo nell\'ordine senza dolce: "Ti lascio spazio per…"', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    advance(NUDGE_LIMITS.minGapMs);
    act(() => toggleFavorite(dish('Spaghetti alla carbonara').id));
    advance(NUDGE_LIMITS.minGapMs);
    // Un piatto senza abbinamenti (l'acqua) vale come cambio dell'ordine: resta il dolce.
    act(() => toggleFavorite(dish('Acqua minerale 75 cl').id));
    expect(note()).toHaveTextContent('Ti lascio spazio per Tiramisù della casa?');
  });

  test('vicino a uno scorrimento il suggerimento attende scrollQuietMs', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    advance(NUDGE_LIMITS.minGapMs);
    fireEvent.scroll(document.querySelector('.welcome')!);
    act(() => toggleFavorite(dish('Battuta di Fassona al coltello').id));
    expect(note()).toBeNull();
    advance(NUDGE_LIMITS.scrollQuietMs);
    expect(note()).toHaveTextContent('Con questo, un calice di');
  });

  test('con un pannello aperto il suggerimento aspetta la chiusura', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    advance(NUDGE_LIMITS.minGapMs);
    choose('Chiedi al Maître…');
    act(() => toggleFavorite(dish('Spaghetti alla carbonara').id));
    expect(note()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }));
    expect(note()).toHaveTextContent('Per proseguire, un secondo:');
  });

  test('il suggerimento rispetta i filtri attivi', () => {
    render(<ClientApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Senza lattosio' }));
    advance(OPEN_NUDGE_DELAY_MS);
    // Il risotto del giorno contiene latte: si propone l'offerta che comincia con la Battuta.
    expect(note()).not.toBeNull();
    expect(note()).toHaveTextContent('Stasera: Menu degustazione');
    expect(note()).not.toHaveTextContent('Risotto ai gamberi');
  });

  test('nota nascosta da un filtro non ricompare quando il filtro si toglie', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    expect(note()).toHaveTextContent('Risotto ai gamberi rossi e limone');
    fireEvent.click(screen.getByRole('button', { name: 'Senza lattosio' }));
    expect(note()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Senza lattosio' }));
    expect(note()).toBeNull();
    advance(NUDGE_LIMITS.minGapMs);
    expect(note()).toBeNull();
  });

  test('nota il cui piatto si esaurisce non ricompare quando torna disponibile', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    const id = dish('Risotto ai gamberi rossi e limone').id;
    act(() => update(s => { s.dishes.find(d => d.id === id)!.available = false; }));
    expect(note()).toBeNull();
    act(() => update(s => { s.dishes.find(d => d.id === id)!.available = true; }));
    expect(note()).toBeNull();
  });
});

describe('scorrimento del pannello', () => {
  afterEach(() => vi.unstubAllGlobals());

  const spyScroll = () => {
    const fn = vi.fn();
    const body = document.querySelector('.sheet__body') as HTMLElement;
    body.scrollTo = fn as unknown as typeof body.scrollTo;
    return fn;
  };
  const askSomething = () => {
    fireEvent.change(screen.getByRole('textbox', { name: 'Oppure chiedimi quello che vuoi…' }), { target: { value: 'cosa mi consigli di leggero?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Chiedi' }));
  };

  test('dopo una domanda la risposta sale in vista dentro il pannello, con animazione', () => {
    render(<AssistantSheet open onClose={() => {}} onOpenDish={() => {}} />);
    const scrollTo = spyScroll();
    askSomething();
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }));
  });

  test('con movimento ridotto lo scorrimento è immediato', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
    render(<AssistantSheet open onClose={() => {}} onOpenDish={() => {}} />);
    const scrollTo = spyScroll();
    askSomething();
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'instant' }));
  });

  test('quando compare il percorso il pannello torna in cima al percorso', () => {
    render(<AssistantSheet open onClose={() => {}} onOpenDish={() => {}} />);
    const scrollTo = spyScroll();
    answerPath({ hunger: 'Normale', wine: 'Fai tu', budget: 'Senza limiti' });
    expect(scrollTo).toHaveBeenCalled();
  });
});

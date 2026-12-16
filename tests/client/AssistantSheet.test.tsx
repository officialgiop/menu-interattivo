import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { AssistantSheet } from '../../src/client/AssistantSheet';
import { ClientApp } from '../../src/client/ClientApp';
import { FALLBACK_TEXT } from '../../src/assistant/freeQuestion';
import { NUDGE_LIMITS } from '../../src/assistant/nudges';
import { ALLERGEN_DISCLAIMER } from '../../src/domain/allergens';
import { getState, resetDemo, update } from '../../src/store/menuStore';
import { clearOrder, getOrder, toggleFavorite } from '../../src/store/orderStore';
const OPEN_NUDGE_DELAY_MS = 1500; // pausa di cortesia dopo l'apertura: i test la lasciano passare prima di toccare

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
  hunger: 'Un piatto solo' | 'Due o tre piatti' | 'Menu completo';
  allergens?: string[];
  diet?: 'Vegetariano' | 'Vegano';
  wine: 'Rosso' | 'Bianco' | 'Bollicine' | 'Scegli tu' | 'No, grazie';
  budget: 'Circa 30 €' | 'Circa 50 €' | 'Senza limiti';
}

function choose(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
}

/** Risponde alle quattro domande, una alla volta. */
function answerPath(c: PathChoice) {
  expect(screen.getByRole('heading', { name: 'Quanto vuoi mangiare?' })).toBeInTheDocument();
  choose(new RegExp(`^${c.hunger}`));
  expect(screen.getByRole('heading', { name: 'C’è qualcosa che non mangi?' })).toBeInTheDocument();
  const needs = [...(c.allergens ?? []), ...(c.diet ? [c.diet] : [])];
  if (needs.length === 0) {
    choose('Mangio tutto, continua');
  } else {
    for (const n of needs) choose(n);
    choose('Continua');
  }
  expect(screen.getByRole('heading', { name: 'Ti abbino un vino?' })).toBeInTheDocument();
  choose(new RegExp(`^${c.wine}`));
  expect(screen.getByRole('heading', { name: 'Quanto vuoi spendere?' })).toBeInTheDocument();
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
    choose(/^Due o tre piatti/);
    for (const label of ['Glutine', 'Latte e derivati', 'Frutta a guscio', 'Crostacei', 'Pesce', 'Uova', 'Vegetariano', 'Vegano', 'Mangio tutto, continua']) {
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
    answerPath({ hunger: 'Menu completo', allergens: ['Glutine'], wine: 'Rosso', budget: 'Senza limiti' });
    expect(screen.getByRole('heading', { name: 'Ecco cosa ti propongo' })).toBeInTheDocument();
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
    answerPath({ hunger: 'Menu completo', wine: 'Scegli tu', budget: 'Senza limiti' });
    const before = rowIds();
    fireEvent.click(within(pathRows()[1]).getByRole('button', { name: /^Cambia/ }));
    const after = rowIds();
    expect(after).toHaveLength(before.length);
    expect(after[1]).not.toBe(before[1]);
    expect(after.filter((id, i) => id !== before[i])).toHaveLength(1);
  });

  test('"♡ Salva tutto" mette in "La mia selezione" piatti e vino', () => {
    renderSheet();
    answerPath({ hunger: 'Due o tre piatti', wine: 'Rosso', budget: 'Senza limiti' });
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
    answerPath({ hunger: 'Menu completo', wine: 'Rosso', budget: 'Circa 30 €' });
    expect(screen.getByText('Il percorso più vicino al tuo budget')).toBeInTheDocument();
  });

  test('nessun piatto adatto: messaggio gentile', () => {
    renderSheet();
    answerPath({ hunger: 'Un piatto solo', diet: 'Vegano', wine: 'No, grazie', budget: 'Senza limiti' });
    expect(screen.getByText('Non trovo piatti adatti alle tue scelte: chiedi pure allo staff.')).toBeInTheDocument();
    expect(screen.queryAllByTestId('path-row')).toHaveLength(0);
  });

  test('"Ricomincia" torna alla prima domanda e non ripropone lo stesso percorso', () => {
    renderSheet();
    const choice: PathChoice = { hunger: 'Due o tre piatti', wine: 'Rosso', budget: 'Senza limiti' };
    answerPath(choice);
    const first = [...rowIds(), screen.getByTestId('path-wine').getAttribute('data-dish-id')].join('|');
    choose('Ricomincia');
    answerPath(choice);
    const second = [...rowIds(), screen.getByTestId('path-wine').getAttribute('data-dish-id')].join('|');
    expect(second).not.toBe(first);
  });

  test('un piatto del percorso diventa esaurito: il percorso si aggiorna e non lo cita più', () => {
    renderSheet();
    answerPath({ hunger: 'Due o tre piatti', wine: 'Rosso', budget: 'Senza limiti' });
    const gone = rowIds()[0]!;
    act(() => update(s => { s.dishes.find(d => d.id === gone)!.available = false; }));
    expect(rowIds()).not.toContain(gone);
    expect(pathRows().length).toBeGreaterThan(0);
  });

  test('escludendo i solfiti nessun calice nel percorso (C1)', () => {
    renderSheet();
    expect(screen.getByRole('heading', { name: 'Quanto vuoi mangiare?' })).toBeInTheDocument();
    choose(/^Due o tre piatti/);
    choose('Altri…');
    choose('Anidride solforosa e solfiti');
    choose('Continua');
    choose(/^Scegli tu/);
    choose('Senza limiti');
    expect(screen.getByRole('heading', { name: 'Ecco cosa ti propongo' })).toBeInTheDocument();
    expect(screen.queryByTestId('path-wine')).toBeNull();
    expect(screen.queryByText('Calice del Maître')).toBeNull();
    choose(/Salva tutto/);
    expect(getOrder().every(l => getState().dishes.find(d => d.id === l.dishId)!.wine === null)).toBe(true);
  });

  test('il calice del percorso dichiara un allergene escluso: il percorso si ricompone senza (C1)', () => {
    renderSheet();
    answerPath({ hunger: 'Due o tre piatti', allergens: ['Glutine'], wine: 'Rosso', budget: 'Senza limiti' });
    const wineId = screen.getByTestId('path-wine').getAttribute('data-dish-id')!;
    act(() => update(s => { s.dishes.find(d => d.id === wineId)!.allergens = ['solfiti', 'glutine']; }));
    expect(screen.queryByTestId('path-wine')?.getAttribute('data-dish-id')).not.toBe(wineId);
  });

  test('un piatto del percorso viene eliminato: niente schermo bianco, il percorso si ricompone (C3)', () => {
    render(<ClientApp />);
    choose('Sfoglia il menu');
    fireEvent.click(screen.getByRole('button', { name: 'Chiedi al Maître…' }));
    answerPath({ hunger: 'Menu completo', wine: 'Scegli tu', budget: 'Senza limiti' });
    const gone = rowIds()[0]!;
    act(() => update(s => { s.dishes = s.dishes.filter(d => d.id !== gone); }));
    expect(screen.getByRole('heading', { name: 'Ecco cosa ti propongo' })).toBeInTheDocument();
    expect(rowIds()).not.toContain(gone);
    expect(pathRows().length).toBeGreaterThan(0);
  });

  test('tocco su una riga del percorso porta al piatto', () => {
    const { onOpenDish } = renderSheet();
    answerPath({ hunger: 'Un piatto solo', wine: 'No, grazie', budget: 'Senza limiti' });
    const id = rowIds()[0]!;
    const name = getState().dishes.find(d => d.id === id)!.name;
    fireEvent.click(within(pathRows()[0]).getByRole('button', { name: new RegExp(name) }));
    expect(onOpenDish).toHaveBeenCalledWith(id);
  });
});

describe('Domanda libera', () => {
  function ask(text: string) {
    fireEvent.change(screen.getByRole('textbox', { name: 'Cerca un piatto o fai una domanda' }), { target: { value: text } });
    choose('Chiedi');
  }

  test('"ciao" → testo di ripiego e pulsante "Guidami" che apre il percorso', () => {
    renderSheet();
    choose(/^Due o tre piatti/);
    ask('ciao');
    expect(screen.getByText(FALLBACK_TEXT)).toBeInTheDocument();
    choose('Guidami');
    expect(screen.getByRole('heading', { name: 'Quanto vuoi mangiare?' })).toBeInTheDocument();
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
    choose('Sfoglia il menu');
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

  test('all\'apertura il Maître non consiglia nulla: il piatto del giorno è già in evidenza', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    advance(10 * 60_000);
    expect(note()).toBeNull();
  });

  test('il messaggio resta fisso finché non si scorre', () => {
    render(<ClientApp />);
    act(() => toggleFavorite(dish('Spaghetti alla carbonara').id));
    expect(note()).not.toBeNull();
    advance(10 * 60_000);
    expect(note()).not.toBeNull();
    fireEvent.scroll(screen.getByTestId('client-root'));
    expect(note()).toBeNull();
  });

  test('il messaggio sparisce cambiando pagina o categoria', () => {
    render(<ClientApp />);
    choose('Sfoglia il menu');
    act(() => toggleFavorite(dish('Spaghetti alla carbonara').id));
    expect(note()).not.toBeNull();
    choose(/^Secondi/);
    expect(note()).toBeNull();
  });

  test('✕ chiude la nota', () => {
    render(<ClientApp />);
    act(() => toggleFavorite(dish('Spaghetti alla carbonara').id));
    closeNote();
    expect(note()).toBeNull();
  });

  test('♡ su un dolce con vino: un consiglio, che non si ripete per lo stesso vino', () => {
    render(<ClientApp />);
    act(() => toggleFavorite(dish('Tiramisù della casa').id));
    expect(note()).toHaveTextContent('Con questo, un calice di Moscato');
    closeNote();
    act(() => toggleFavorite(dish('Tiramisù della casa').id));
    act(() => toggleFavorite(dish('Tiramisù della casa').id));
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

  test('tocco sul vino consigliato (♡ su un dolce): si apre la sua scheda, senza lasciare il piatto', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    advance(NUDGE_LIMITS.minGapMs);
    act(() => toggleFavorite(dish('Tiramisù della casa').id));
    fireEvent.click(within(note()!).getByRole('button', { name: /Con questo, un calice di Moscato/ }));
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByRole('heading', { name: /Moscato/ })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Salva nella mia selezione' })).toBeInTheDocument();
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
    expect(within(sheet).getByRole('button', { name: 'Salva nella mia selezione' })).toBeInTheDocument();
  });

  test('♡ su un secondo: il tocco sul contorno consigliato lo apre come scheda', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    act(() => toggleFavorite(dish('Tagliata di controfiletto con rucola e Grana').id));
    fireEvent.click(within(note()!).getByRole('button', { name: /Con questo, un contorno:/ }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Salva nella mia selezione' })).toBeInTheDocument();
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
    act(() => toggleFavorite(dish('Tiramisù della casa').id));
    expect(note()).toBeNull();
    advance(NUDGE_LIMITS.scrollQuietMs);
    expect(note()).toHaveTextContent('Con questo, un calice di');
  });

  test('con un pannello aperto il suggerimento aspetta la chiusura', () => {
    render(<ClientApp />);
    advance(OPEN_NUDGE_DELAY_MS);
    advance(NUDGE_LIMITS.minGapMs);
    choose('Sfoglia il menu');
    choose('Chiedi al Maître…');
    act(() => toggleFavorite(dish('Spaghetti alla carbonara').id));
    expect(note()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }));
    expect(note()).toHaveTextContent('Per proseguire, un secondo:');
  });

  test('nota nascosta da un filtro non ricompare quando il filtro si toglie', () => {
    render(<ClientApp />);
    act(() => toggleFavorite(dish('Spaghetti alla carbonara').id));
    expect(note()).toHaveTextContent('Per proseguire, un secondo:');
    fireEvent.click(screen.getByRole('button', { name: 'Vegetariano' }));
    expect(note()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Vegetariano' }));
    expect(note()).toBeNull();
    advance(NUDGE_LIMITS.minGapMs);
    expect(note()).toBeNull();
  });

  test('nota il cui piatto si esaurisce non ricompare quando torna disponibile', () => {
    render(<ClientApp />);
    act(() => toggleFavorite(dish('Spaghetti alla carbonara').id));
    const text = note()!.textContent!;
    const id = getState().dishes.find(d => text.includes(d.name) && d.name !== 'Spaghetti alla carbonara')!.id;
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
    fireEvent.change(screen.getByRole('textbox', { name: 'Cerca un piatto o fai una domanda' }), { target: { value: 'cosa mi consigli di leggero?' } });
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
    answerPath({ hunger: 'Due o tre piatti', wine: 'Scegli tu', budget: 'Senza limiti' });
    expect(scrollTo).toHaveBeenCalled();
  });
});

describe('Il Maître nella barra in basso', () => {
  test('chiede come può essere utile; un tocco apre domande guidate e testo libero', () => {
    render(<ClientApp />);
    choose('Sfoglia il menu');
    const bar = screen.getByRole('button', { name: 'Chiedi al Maître…' });
    expect(bar).toHaveTextContent('Come posso esserti utile…');
    fireEvent.click(bar);
    const sheet = screen.getByRole('dialog', { name: 'Chiedi al Maître' });
    expect(within(sheet).getByRole('heading', { name: 'Quanto vuoi mangiare?' })).toBeInTheDocument();
    expect(within(sheet).getByRole('textbox')).toBeInTheDocument();
  });
});

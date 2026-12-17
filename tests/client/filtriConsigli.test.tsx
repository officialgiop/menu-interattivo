import { beforeEach, describe, expect, test } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ClientApp, FILTERS_KEY } from '../../src/client/ClientApp';
import { answerQuestion } from '../../src/assistant/freeQuestion';
import { NO_FILTERS, recommendable } from '../../src/domain/selectors';
import { getState, resetDemo } from '../../src/store/menuStore';
import { clearOrder } from '../../src/store/orderStore';

const GLUTEN_FREE = { ...NO_FILTERS, glutenFree: true };
const byId = (id: string) => getState().dishes.find(d => d.id === id)!;
const safe = (id: string) => {
  const d = byId(id);
  return d.allergens !== null && !d.allergens.includes('glutine');
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetDemo();
  clearOrder();
});

/** Accende "senza glutine" come farebbe il cliente (il filtro resta salvato). */
function glutenFreeApp() {
  sessionStorage.setItem(FILTERS_KEY, JSON.stringify(GLUTEN_FREE));
  localStorage.setItem(FILTERS_KEY, JSON.stringify(GLUTEN_FREE));
  render(<ClientApp />);
}

describe('i filtri valgono anche nei consigli', () => {
  test('scheda della Battuta senza glutine: il Maître non consiglia la carbonara', () => {
    glutenFreeApp();
    fireEvent.click(screen.getByRole('button', { name: 'Sfoglia il menu' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Dettagli' })[0]);
    const sheet = screen.getByRole('dialog');
    expect(sheet).toHaveAttribute('aria-label', 'Battuta di Fassona al coltello');
    expect(within(sheet).queryByText(/carbonara/i)).toBeNull();
    expect(sheet).not.toHaveTextContent(/carbonara/i);
  });

  test('percorso guidato senza glutine: solo piatti senza glutine, anche senza dirlo nelle domande', () => {
    glutenFreeApp();
    fireEvent.click(screen.getByRole('button', { name: 'Sfoglia il menu' }));
    fireEvent.click(screen.getByRole('button', { name: /Chiedi al Maître/ }));
    for (const name of [/^Menu completo/, 'Mangio tutto, continua', /^Scegli tu/, 'Senza limiti']) {
      fireEvent.click(screen.getByRole('button', { name }));
    }
    const rows = screen.getAllByTestId('path-row');
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(safe(r.getAttribute('data-dish-id')!), r.textContent!).toBe(true);
  });

  test('domanda libera con il filtro acceso: nessun piatto con glutine', () => {
    for (const q of ['un primo', 'carbonara', 'cosa mi consigli di mare', 'un dolce']) {
      const a = answerQuestion(getState(), q, GLUTEN_FREE);
      for (const id of a.dishIds) expect(safe(id), `${q}: ${byId(id).name}`).toBe(true);
    }
  });

  test('gli allergeni di un piatto escluso si possono ancora chiedere', () => {
    const a = answerQuestion(getState(), 'allergeni della carbonara', GLUTEN_FREE);
    expect(a.text).toMatch(/glutine/i);
  });

  test('il filtro dieta non toglie i vini dai consigli, quello sugli allergeni sì', () => {
    const wines = (f: typeof NO_FILTERS) => recommendable(getState(), f).dishes.filter(d => d.wine !== null).length;
    expect(wines({ ...NO_FILTERS, vegan: true })).toBe(wines(NO_FILTERS));
    expect(wines({ ...NO_FILTERS, avoid: ['solfiti'] })).toBe(0);
  });
});

test('il Maître dice che sta restando senza glutine, e propone un altro primo al posto della carbonara', () => {
  localStorage.clear(); sessionStorage.clear(); resetDemo(); clearOrder();
  sessionStorage.setItem(FILTERS_KEY, JSON.stringify(GLUTEN_FREE));
  render(<ClientApp />);
  fireEvent.click(screen.getByRole('button', { name: 'Sfoglia il menu' }));
  fireEvent.click(screen.getAllByRole('button', { name: 'Dettagli' })[0]);
  expect(screen.getByTestId('maitre-note')).toHaveTextContent(/Restando senza glutine, con questo ti consiglio come primo .+ e un calice di /);
});

describe('offerte con un filtro acceso', () => {
  const warning = /include piatti esclusi dai tuoi filtri/i;
  const unsafeNames = () => getState().offers.filter(o => o.active)
    .flatMap(o => o.dishIds).filter(id => !safe(id)).map(id => byId(id).name);

  test('restano visibili nella home, con un avviso che nomina i piatti', () => {
    expect(unsafeNames().length).toBeGreaterThan(0);
    glutenFreeApp();
    const section = screen.getByRole('region', { name: 'Offerte' });
    expect(section).toHaveTextContent(warning);
    expect(section).toHaveTextContent(unsafeNames()[0]);
  });

  test('anche nella scheda Offerte', () => {
    glutenFreeApp();
    fireEvent.click(within(screen.getByRole('region', { name: 'Offerte' })).getAllByRole('button')[0]);
    expect(screen.getByRole('dialog')).toHaveTextContent(warning);
  });

  test('senza filtri nessun avviso', () => {
    render(<ClientApp />);
    expect(screen.getByRole('region', { name: 'Offerte' })).not.toHaveTextContent(warning);
  });
});

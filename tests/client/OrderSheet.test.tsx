import { beforeEach, describe, expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { OrderSheet } from '../../src/client/OrderSheet';
import { ClientApp } from '../../src/client/ClientApp';
import { getState, resetDemo, update } from '../../src/store/menuStore';
import { clearOrder, getOrder, setQty } from '../../src/store/orderStore';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetDemo();
  clearOrder();
});

const id = (name: string) => getState().dishes.find(d => d.name === name)!.id;
const CARBONARA = 'Spaghetti alla carbonara';
const TIRAMISU = 'Tiramisù della casa';
const TAGLIATA = 'Tagliata di controfiletto con rucola e Grana';

function renderSheet() {
  const onOpenDish = vi.fn();
  render(<OrderSheet open onClose={() => {}} onOpenDish={onOpenDish} />);
  return { onOpenDish };
}

const line = (name: string) => screen.getAllByTestId('order-line').find(l => l.textContent!.includes(name))!;

describe('La mia selezione', () => {
  test('lista vuota: messaggio gentile e tre piatti consigliati da aggiungere', () => {
    renderSheet();
    expect(screen.getByText('La tua lista è vuota')).toBeInTheDocument();
    const add = screen.getAllByRole('button', { name: /^Aggiungi .* alla selezione$/ });
    expect(add.length).toBeGreaterThan(0);
    expect(add.length).toBeLessThanOrEqual(3);
    fireEvent.click(add[0]);
    expect(getOrder()).toHaveLength(1);
    expect(screen.queryByText('La tua lista è vuota')).toBeNull();
  });

  test('"Mostra al cameriere": vista grande con quantità e senza comandi', () => {
    act(() => { setQty(id(CARBONARA), 2); });
    renderSheet();
    fireEvent.click(screen.getByRole('button', { name: 'Mostra al cameriere' }));
    const view = screen.getByTestId('waiter-view');
    expect(view).toHaveTextContent('2×');
    expect(view).toHaveTextContent(CARBONARA);
    expect(within(view).queryByRole('button', { name: /Aggiungi una porzione/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Torna alla selezione' }));
    expect(screen.getByTestId('order-total')).toBeInTheDocument();
  });

  test('gruppi per portata, totale indicativo e "Mostra al cameriere"', () => {
    act(() => { setQty(id(TIRAMISU), 1); setQty(id(CARBONARA), 2); setQty(id(TAGLIATA), 1); });
    renderSheet();
    const groups = screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent);
    expect(groups).toEqual(['Primi', 'Secondi', 'Dolci']);
    // 2 × 17 + 26 + 9
    expect(screen.getByTestId('order-total')).toHaveTextContent(/^69$/);
    expect(screen.getByText('Mostra al cameriere')).toBeInTheDocument();
  });

  test('quantità ±: aggiorna riga e totale; a zero la riga sparisce', () => {
    act(() => { setQty(id(CARBONARA), 1); });
    renderSheet();
    fireEvent.click(within(line(CARBONARA)).getByRole('button', { name: `Aggiungi una porzione di ${CARBONARA}` }));
    expect(within(line(CARBONARA)).getByText('2')).toBeInTheDocument();
    expect(screen.getByTestId('order-total')).toHaveTextContent(/^34$/);
    fireEvent.click(within(line(CARBONARA)).getByRole('button', { name: `Togli una porzione di ${CARBONARA}` }));
    fireEvent.click(within(line(CARBONARA)).getByRole('button', { name: `Togli una porzione di ${CARBONARA}` }));
    expect(getOrder()).toEqual([]);
    expect(screen.getByText('La tua lista è vuota')).toBeInTheDocument();
  });

  test('piatto esaurito: resta in lista come "Non più disponibile" ed è escluso dal totale', () => {
    act(() => { setQty(id(CARBONARA), 1); setQty(id(TIRAMISU), 1); });
    renderSheet();
    expect(screen.getByTestId('order-total')).toHaveTextContent(/^26$/);
    act(() => update(s => { s.dishes.find(d => d.name === TIRAMISU)!.available = false; }));
    const gone = line(TIRAMISU);
    expect(gone).toHaveTextContent('Non più disponibile');
    expect(gone).toHaveClass('is-unavailable');
    expect(screen.getByTestId('order-total')).toHaveTextContent(/^17$/);
    expect(within(gone).queryByRole('button', { name: /Aggiungi una porzione/ })).toBeNull();
    fireEvent.click(within(gone).getByRole('button', { name: `Togli ${TIRAMISU}` }));
    expect(getOrder().map(l => l.dishId)).toEqual([id(CARBONARA)]);
  });

  test('piatto eliminato dal menu: riga "Non più disponibile" senza nome inventato', () => {
    act(() => { setQty(id(CARBONARA), 1); setQty('d-sparito', 1); });
    renderSheet();
    const rows = screen.getAllByTestId('order-line');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveTextContent('Piatto non più in carta');
    expect(rows[1]).toHaveTextContent('Non più disponibile');
    expect(screen.getByTestId('order-total')).toHaveTextContent(/^17$/);
  });

  test('"Svuota" cancella la lista', () => {
    act(() => { setQty(id(CARBONARA), 1); });
    renderSheet();
    fireEvent.click(screen.getByRole('button', { name: 'Svuota' }));
    expect(getOrder()).toEqual([]);
    expect(screen.getByText('La tua lista è vuota')).toBeInTheDocument();
  });

  test('tocco sul nome porta al piatto', () => {
    act(() => { setQty(id(CARBONARA), 1); });
    const { onOpenDish } = renderSheet();
    fireEvent.click(within(line(CARBONARA)).getByRole('button', { name: CARBONARA }));
    expect(onOpenDish).toHaveBeenCalledWith(id(CARBONARA));
  });

  test('il pulsante in alto apre "La mia selezione" con il contatore', () => {
    act(() => { setQty(id(CARBONARA), 2); });
    render(<ClientApp />);
    fireEvent.click(screen.getByRole('button', { name: 'La mia selezione (2)' }));
    const sheet = screen.getByRole('dialog', { name: 'La mia selezione' });
    expect(sheet).toHaveTextContent(CARBONARA);
    expect(sheet).toHaveTextContent('Mostra al cameriere');
  });

  test('il contatore conta solo i piatti ancora disponibili, come il totale', () => {
    act(() => { setQty(id(CARBONARA), 2); setQty(id(TIRAMISU), 1); setQty('d-sparito', 1); });
    act(() => update(s => { s.dishes.find(d => d.name === TIRAMISU)!.available = false; }));
    render(<ClientApp />);
    expect(screen.getByRole('button', { name: 'La mia selezione (2)' })).toHaveTextContent('2');
    act(() => update(s => { s.dishes.find(d => d.name === TIRAMISU)!.available = true; }));
    expect(screen.getByRole('button', { name: 'La mia selezione (3)' })).toBeInTheDocument();
  });

  test('piatto di una categoria nascosta dalla lista: apre i dettagli, non entra nella categoria (I1)', () => {
    act(() => { setQty(id(CARBONARA), 1); });
    act(() => update(s => { s.categories.find(c => c.id === 'cat-primi')!.hidden = true; }));
    render(<ClientApp />);
    fireEvent.click(screen.getByRole('button', { name: 'La mia selezione (1)' }));
    fireEvent.click(within(line(CARBONARA)).getByRole('button', { name: CARBONARA }));
    expect(screen.getByRole('dialog', { name: CARBONARA })).toBeInTheDocument();
    expect(screen.queryByTestId('immersive')).toBeNull();
  });

  test('vino solo in bottiglia: niente "al calice" (M4)', () => {
    act(() => update(s => { const w = s.dishes.find(d => d.id === 'w-barolo')!.wine!; w.glassPrice = null; }));
    act(() => { setQty('w-barolo', 1); setQty('w-chianti', 1); });
    renderSheet();
    expect(line('Barolo')).not.toHaveTextContent('al calice');
    expect(line('Barolo')).toHaveTextContent('bottiglia');
    expect(line('Chianti')).toHaveTextContent('al calice');
  });
});

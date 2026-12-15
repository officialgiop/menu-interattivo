import { beforeEach, describe, expect, test } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ServicePanel } from '../../src/admin/ServicePanel';
import { AdminApp } from '../../src/admin/AdminApp';
import { getState, resetDemo, update } from '../../src/store/menuStore';

beforeEach(() => {
  localStorage.clear();
  resetDemo();
});

const CARBONARA = 'Spaghetti alla carbonara';
const LASAGNA = 'Lasagna della domenica';
const dish = (name: string) => getState().dishes.find(d => d.name === name)!;
const row = (name: string) => screen.getAllByTestId('service-row').find(r => r.textContent!.includes(name))!;

function openPrimi() {
  render(<ServicePanel />);
  fireEvent.click(screen.getByRole('tab', { name: 'Primi' }));
}

describe('Pannello Servizio', () => {
  test('un tocco sull\'interruttore: il piatto diventa esaurito (e torna disponibile)', () => {
    openPrimi();
    const sw = within(row(CARBONARA)).getByRole('switch');
    expect(sw).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(sw);
    expect(dish(CARBONARA).available).toBe(false);
    expect(within(row(CARBONARA)).getByRole('switch')).toHaveAttribute('aria-checked', 'false');
    expect(within(row(CARBONARA)).getByText('Esaurito')).toBeInTheDocument();
    fireEvent.click(within(row(CARBONARA)).getByRole('switch'));
    expect(dish(CARBONARA).available).toBe(true);
  });

  test('un tocco sulla stella: il piatto viene spinto', () => {
    openPrimi();
    expect(dish(LASAGNA).pushed).toBe(false);
    const star = within(row(LASAGNA)).getByRole('button', { name: 'Spingi' });
    expect(star).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(star);
    expect(dish(LASAGNA).pushed).toBe(true);
    expect(within(row(LASAGNA)).getByRole('button', { name: 'Spingi' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('prezzo "12,50" con Invio: salvato come 12.5', () => {
    openPrimi();
    fireEvent.click(within(row(LASAGNA)).getByRole('button', { name: /Modifica prezzo/ }));
    const input = within(row(LASAGNA)).getByRole('textbox', { name: 'Prezzo' });
    expect(input).toHaveAttribute('inputmode', 'decimal');
    fireEvent.change(input, { target: { value: '12,50' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(dish(LASAGNA).price).toBe(12.5);
    expect(within(row(LASAGNA)).getByRole('button', { name: /Modifica prezzo/ })).toHaveTextContent('12,50 €');
  });

  test('prezzo "abc": errore e nessun salvataggio', () => {
    openPrimi();
    fireEvent.click(within(row(LASAGNA)).getByRole('button', { name: /Modifica prezzo/ }));
    fireEvent.change(within(row(LASAGNA)).getByRole('textbox', { name: 'Prezzo' }), { target: { value: 'abc' } });
    fireEvent.click(within(row(LASAGNA)).getByRole('button', { name: 'Conferma prezzo' }));
    expect(within(row(LASAGNA)).getByRole('alert')).toHaveTextContent('Prezzo non valido');
    expect(dish(LASAGNA).price).toBe(16);
  });

  test('vino: il prezzo modificato è quello al calice', () => {
    render(<ServicePanel />);
    fireEvent.click(screen.getByRole('tab', { name: 'Vini' }));
    const first = screen.getAllByTestId('service-row')[0];
    const name = first.querySelector('.svc-name')!.textContent!;
    fireEvent.click(within(first).getByRole('button', { name: /Modifica prezzo/ }));
    fireEvent.change(within(first).getByRole('textbox', { name: 'Prezzo' }), { target: { value: '7.5' } });
    fireEvent.keyDown(within(first).getByRole('textbox', { name: 'Prezzo' }), { key: 'Enter' });
    const w = dish(name).wine!;
    expect(w.glassPrice ?? w.bottlePrice).toBe(7.5);
    expect(dish(name).price).toBeNull();
  });

  test('menu "…" → "Rendi piatto del giorno": unico piatto del giorno, badge ★', () => {
    openPrimi();
    expect(getState().dishes.filter(d => d.dailySpecial).length).toBe(1);
    fireEvent.click(within(row(LASAGNA)).getByRole('button', { name: 'Altre azioni' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rendi piatto del giorno' }));
    expect(getState().dishes.filter(d => d.dailySpecial).map(d => d.name)).toEqual([LASAGNA]);
    expect(within(row(LASAGNA)).getByLabelText('Piatto del giorno')).toBeInTheDocument();
  });

  test('ricerca per nome su tutte le categorie', () => {
    render(<ServicePanel />);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cerca un piatto' }), { target: { value: 'tiramis' } });
    expect(screen.getAllByTestId('service-row').map(r => r.querySelector('.svc-name')!.textContent))
      .toEqual(['Tiramisù della casa']);
  });

  test('le schede comprendono vini e bibite', () => {
    render(<ServicePanel />);
    expect(screen.getByRole('tab', { name: 'Vini' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Bibite' })).toBeInTheDocument();
  });
});

describe('AdminApp', () => {
  test('due schede: Servizio e Configurazione; su telefono si apre su Servizio', () => {
    window.innerWidth = 390;
    render(<AdminApp />);
    expect(screen.getByRole('tab', { name: 'Servizio' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Configurazione' })).toHaveAttribute('aria-selected', 'false');
  });

  test('su computer (≥ 900 px) si apre su Configurazione', () => {
    window.innerWidth = 1280;
    render(<AdminApp />);
    expect(screen.getByRole('tab', { name: 'Configurazione' })).toHaveAttribute('aria-selected', 'true');
    window.innerWidth = 1024;
  });
});

test('i piatti di una categoria nascosta restano in elenco con "Categoria nascosta" (M9)', () => {
  update(s => { s.categories.find(c => c.id === 'cat-primi')!.hidden = true; });
  openPrimi();
  expect(within(row(CARBONARA)).getByText('Categoria nascosta')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Secondi' }));
  expect(screen.queryByText('Categoria nascosta')).toBeNull();
});

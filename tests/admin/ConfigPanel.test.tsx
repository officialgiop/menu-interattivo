import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ConfigPanel } from '../../src/admin/ConfigPanel';
import { getState, resetDemo, update } from '../../src/store/menuStore';
import { SEED } from '../../src/data/seed';

beforeEach(() => {
  localStorage.clear();
  resetDemo();
});
afterEach(() => vi.unstubAllGlobals());

const goTo = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('ConfigPanel', () => {
  test('cambio nome del locale si riflette in identity.name', () => {
    render(<ConfigPanel />);
    goTo('Identità');
    fireEvent.change(screen.getByLabelText('Nome del locale'), { target: { value: 'Trattoria Nuova' } });
    expect(getState().identity.name).toBe('Trattoria Nuova');
    fireEvent.change(screen.getByLabelText('Colore principale'), { target: { value: '#aa3322' } });
    expect(getState().identity.accent).toBe('#aa3322');
  });

  test('etichetta dei piatti consigliati: si salva, e se svuotata torna quella predefinita', () => {
    render(<ConfigPanel />);
    goTo('Identità');
    const field = screen.getByLabelText('Etichetta dei piatti consigliati');
    fireEvent.change(field, { target: { value: '  La scelta di Marco ' } });
    expect(getState().identity.pushedLabel).toBe('La scelta di Marco');
    fireEvent.change(field, { target: { value: '   ' } });
    expect(getState().identity.pushedLabel).toBeUndefined();
  });

  test('informazioni per i clienti: si salvano e, se svuotate, spariscono', () => {
    render(<ConfigPanel />);
    goTo('Identità');
    fireEvent.change(screen.getByLabelText('Telefono'), { target: { value: ' +39 06 1234567 ' } });
    expect(getState().identity.info?.phone).toBe('+39 06 1234567');
    fireEvent.change(screen.getByLabelText('Orari'), { target: { value: 'Tutti i giorni 12–23' } });
    expect(getState().identity.info?.hours).toBe('Tutti i giorni 12–23');
    fireEvent.change(screen.getByLabelText('Telefono'), { target: { value: '  ' } });
    expect(getState().identity.info?.phone).toBeUndefined();
  });

  test('duplica crea " (copia)" con id diverso', () => {
    render(<ConfigPanel />);
    goTo('Piatti');
    const before = getState().dishes.length;
    fireEvent.click(screen.getByRole('button', { name: 'Duplica Spaghetti alla carbonara' }));
    const s = getState();
    expect(s.dishes.length).toBe(before + 1);
    const copy = s.dishes.find(d => d.name === 'Spaghetti alla carbonara (copia)')!;
    expect(copy.id).not.toBe('d-carbonara');
    expect(copy.dailySpecial).toBe(false);
  });

  test('elimina chiede conferma e ripulisce i riferimenti', () => {
    update(s => { s.offers.push({ id: 'o1', title: 'Menu', description: '', price: 20, dishIds: ['d-carbonara', 'd-tiramisu'], active: true }); });
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal('confirm', confirm);
    render(<ConfigPanel />);
    goTo('Piatti');
    const btn = screen.getByRole('button', { name: 'Elimina Spaghetti alla carbonara' });
    fireEvent.click(btn);
    expect(getState().dishes.some(d => d.id === 'd-carbonara')).toBe(true);
    fireEvent.click(btn);
    expect(getState().dishes.some(d => d.id === 'd-carbonara')).toBe(false);
    expect(getState().offers.find(o => o.id === 'o1')!.dishIds).toEqual(['d-tiramisu']);
  });

  test('sposta su/giù un piatto nella categoria', () => {
    render(<ConfigPanel />);
    goTo('Piatti');
    fireEvent.click(screen.getByRole('button', { name: 'Sposta giù Spaghettoni, burrata e guanciale croccante' }));
    const primi = getState().dishes.filter(d => d.categoryId === 'cat-primi').sort((a, b) => a.order - b.order);
    expect(primi[1].id).toBe('d-spaghettoni-burrata');
    expect(primi[0].id).toBe('d-carbonara');
  });

  test('filtro dei piatti per testo', () => {
    render(<ConfigPanel />);
    goTo('Piatti');
    fireEvent.change(screen.getByLabelText('Cerca un piatto'), { target: { value: 'tiramis' } });
    expect(screen.getByText('Tiramisù della casa')).toBeInTheDocument();
    expect(screen.queryByText('Spaghetti alla carbonara')).not.toBeInTheDocument();
  });

  test('categorie: rinomina, sposta, nascondi', () => {
    render(<ConfigPanel />);
    goTo('Categorie');
    const input = screen.getByLabelText('Nome della categoria Primi');
    fireEvent.change(input, { target: { value: 'Paste' } });
    fireEvent.blur(input);
    expect(getState().categories.find(c => c.id === 'cat-primi')!.name).toBe('Paste');
    fireEvent.click(screen.getByRole('switch', { name: 'Mostra Paste nel menu' }));
    expect(getState().categories.find(c => c.id === 'cat-primi')!.hidden).toBe(true);
    // i piatti restano nei dati
    expect(getState().dishes.some(d => d.categoryId === 'cat-primi')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Sposta su Secondi' }));
    const order = [...getState().categories].sort((a, b) => a.order - b.order).map(c => c.id);
    expect(order.indexOf('cat-secondi')).toBeLessThan(order.indexOf('cat-primi'));
  });

  test('offerte: crea con piatti selezionati', () => {
    render(<ConfigPanel />);
    goTo('Offerte');
    fireEvent.click(screen.getByRole('button', { name: 'Nuova offerta' }));
    fireEvent.change(screen.getByLabelText('Titolo'), { target: { value: 'Menu del giorno' } });
    fireEvent.change(screen.getByLabelText('Prezzo'), { target: { value: '22,50' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Spaghetti alla carbonara' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Tiramisù della casa' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salva offerta' }));
    const o = getState().offers.find(x => x.title === 'Menu del giorno')!;
    expect(o).toMatchObject({ price: 22.5, active: true });
    expect(o.dishIds.sort()).toEqual(['d-carbonara', 'd-tiramisu']);
  });

  test('ripristina demo: solo dopo conferma, riporta i piatti del SEED', () => {
    update(s => { s.dishes = s.dishes.slice(0, 3); });
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal('confirm', confirm);
    render(<ConfigPanel />);
    const btn = screen.getByRole('button', { name: 'Ripristina demo' });
    fireEvent.click(btn);
    expect(getState().dishes.length).toBe(3);
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Tutte le modifiche andranno perse'));
    fireEvent.click(btn);
    expect(getState().dishes.length).toBe(SEED.dishes.length);
  });

  test('sotto 900 px: schermate in sequenza con Indietro', () => {
    vi.stubGlobal('innerWidth', 390);
    render(<ConfigPanel />);
    expect(screen.queryByLabelText('Nome del locale')).not.toBeInTheDocument();
    goTo('Identità');
    expect(screen.getByLabelText('Nome del locale')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Indietro' }));
    expect(screen.queryByLabelText('Nome del locale')).not.toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Sezioni della configurazione' })).getAllByRole('button').length).toBeGreaterThanOrEqual(4);
  });
});

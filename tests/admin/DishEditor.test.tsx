import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { DishEditor } from '../../src/admin/DishEditor';
import { getState, resetDemo } from '../../src/store/menuStore';

beforeEach(() => {
  localStorage.clear();
  resetDemo();
});

const save = () => screen.getByRole('button', { name: 'Salva piatto' });

describe('DishEditor', () => {
  test('nuovo piatto senza allergeni dichiarati non si può salvare', () => {
    const before = getState().dishes.length;
    render(<DishEditor dishId={null} initialCategoryId="cat-primi" onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Gnocchi' } });
    fireEvent.change(screen.getByLabelText('Prezzo'), { target: { value: '14,5' } });
    expect(save()).toBeDisabled();
    expect(screen.getByText('Dichiara gli allergeni (anche "Nessuno")')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Nessuno' }));
    expect(save()).toBeEnabled();
    fireEvent.click(save());
    const s = getState();
    expect(s.dishes.length).toBe(before + 1);
    const d = s.dishes.find(x => x.name === 'Gnocchi')!;
    expect(d).toMatchObject({ price: 14.5, allergens: [], categoryId: 'cat-primi', available: true });
    expect(d.id).toMatch(/^d-/);
  });

  test('vino: mostra calice e bottiglia, nasconde il prezzo semplice', () => {
    render(<DishEditor dishId={null} initialCategoryId="cat-vini" onClose={() => {}} />);
    expect(screen.getByLabelText('Prezzo al calice')).toBeInTheDocument();
    expect(screen.getByLabelText('Prezzo alla bottiglia')).toBeInTheDocument();
    expect(screen.queryByLabelText('Prezzo')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Vermentino' } });
    fireEvent.change(screen.getByLabelText('Prezzo alla bottiglia'), { target: { value: '28' } });
    fireEvent.click(screen.getByRole('button', { name: 'Anidride solforosa e solfiti' }));
    fireEvent.click(save());
    const d = getState().dishes.find(x => x.name === 'Vermentino')!;
    expect(d.price).toBeNull();
    expect(d.wine).toMatchObject({ bottlePrice: 28, glassPrice: null });
  });

  test('abbinamento: la select dei vini elenca solo vini, i contorni solo contorni; salva wineId', () => {
    render(<DishEditor dishId="d-carbonara" onClose={() => {}} />);
    const wineSel = screen.getByLabelText('Vino consigliato') as HTMLSelectElement;
    const wines = getState().dishes.filter(d => d.wine);
    expect(wines.length).toBeGreaterThan(0);
    const values = Array.from(wineSel.options).map(o => o.value).filter(Boolean);
    expect(values.sort()).toEqual(wines.map(w => w.id).sort());
    const sideSel = screen.getByLabelText('Contorno consigliato') as HTMLSelectElement;
    const sideIds = getState().dishes.filter(d => d.categoryId === 'cat-contorni').map(d => d.id);
    expect(Array.from(sideSel.options).map(o => o.value).filter(Boolean).sort()).toEqual(sideIds.sort());

    fireEvent.change(wineSel, { target: { value: wines[0].id } });
    fireEvent.change(screen.getByLabelText('Perché si abbinano'), { target: { value: 'Sapidità e freschezza' } });
    fireEvent.click(save());
    expect(getState().dishes.find(d => d.id === 'd-carbonara')!.pairing)
      .toMatchObject({ wineId: wines[0].id, reason: 'Sapidità e freschezza' });
  });

  test('piatto del giorno: ne resta uno solo', () => {
    render(<DishEditor dishId="d-carbonara" onClose={() => {}} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Piatto del giorno' }));
    fireEvent.click(save());
    const specials = getState().dishes.filter(d => d.dailySpecial).map(d => d.id);
    expect(specials).toEqual(['d-carbonara']);
  });

  test('media: aggiungi da link, porta in prima posizione, rimuovi', () => {
    render(<DishEditor dishId="d-carbonara" onClose={() => {}} />);
    const start = getState().dishes.find(d => d.id === 'd-carbonara')!.media.length;
    fireEvent.change(screen.getByLabelText('Link a foto o video'), { target: { value: 'https://x.test/clip.mp4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi link' }));
    const list = screen.getByRole('list', { name: 'Foto e video' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(start + 1);
    fireEvent.click(within(list).getAllByRole('button', { name: /Porta in prima posizione/ }).at(-1)!);
    fireEvent.click(save());
    const media = getState().dishes.find(d => d.id === 'd-carbonara')!.media;
    expect(media[0]).toEqual({ kind: 'video', src: 'https://x.test/clip.mp4' });
    expect(media).toHaveLength(start + 1);
  });

  test('media: un link non valido viene rifiutato', () => {
    render(<DishEditor dishId="d-carbonara" onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Link a foto o video'), { target: { value: 'ciao' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi link' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Inserisci un link che inizi con http');
  });

  test('media: foto da file salvata in IndexedDB', async () => {
    render(<DishEditor dishId="d-carbonara" onClose={() => {}} />);
    const start = getState().dishes.find(d => d.id === 'd-carbonara')!.media.length;
    const file = new File(['x'], 'p.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Aggiungi foto o video da file'), { target: { files: [file] } });
    await waitFor(() => expect(within(screen.getByRole('list', { name: 'Foto e video' })).getAllByRole('listitem')).toHaveLength(start + 1));
    fireEvent.click(save());
    expect(getState().dishes.find(d => d.id === 'd-carbonara')!.media.some(m => m.src.startsWith('idb:'))).toBe(true);
  });

  test('onClose chiamato dopo il salvataggio', () => {
    const onClose = vi.fn();
    render(<DishEditor dishId="d-carbonara" onClose={onClose} />);
    fireEvent.click(save());
    expect(onClose).toHaveBeenCalled();
  });
});

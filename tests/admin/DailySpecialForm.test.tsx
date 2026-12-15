import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DailySpecialForm } from '../../src/admin/DailySpecialForm';
import { getState, resetDemo } from '../../src/store/menuStore';

beforeEach(() => {
  localStorage.clear();
  resetDemo();
});

function fillBasics(name = 'Tagliolini al tartufo', price = '24,50') {
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: name } });
  fireEvent.change(screen.getByLabelText('Prezzo'), { target: { value: price } });
}

describe('Piatto del giorno al volo', () => {
  test('senza allergeni: Salva disabilitato con il messaggio di validazione', () => {
    render(<DailySpecialForm onClose={() => {}} />);
    fillBasics();
    expect(screen.getByRole('button', { name: 'Salva piatto del giorno' })).toBeDisabled();
    expect(screen.getByText('Dichiara gli allergeni (anche "Nessuno")')).toBeInTheDocument();
    expect(screen.getByText('Da dichiarare')).toBeInTheDocument();
  });

  test('con "Nessuno": salva un piatto disponibile, unico piatto del giorno', () => {
    const onClose = vi.fn();
    const before = getState().dishes.length;
    render(<DailySpecialForm onClose={onClose} />);
    fillBasics();
    fireEvent.change(screen.getByLabelText('Categoria'), { target: { value: 'cat-primi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Nessuno' }));
    expect(screen.queryByText('Dichiara gli allergeni (anche "Nessuno")')).not.toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Salva piatto del giorno' });
    expect(save).toBeEnabled();
    fireEvent.click(save);

    const s = getState();
    expect(s.dishes.length).toBe(before + 1);
    const created = s.dishes.find(d => d.name === 'Tagliolini al tartufo')!;
    expect(created).toMatchObject({
      price: 24.5, allergens: [], dailySpecial: true, available: true, categoryId: 'cat-primi', wine: null,
    });
    expect(created.id).toMatch(/^d-/);
    const maxPrimi = Math.max(...s.dishes.filter(d => d.categoryId === 'cat-primi' && d !== created).map(d => d.order));
    expect(created.order).toBe(maxPrimi + 1);
    expect(s.dishes.filter(d => d.dailySpecial).map(d => d.id)).toEqual([created.id]);
    expect(onClose).toHaveBeenCalled();
  });

  test('categoria: solo cibo (niente vini né bibite)', () => {
    render(<DailySpecialForm onClose={() => {}} />);
    const options = Array.from((screen.getByLabelText('Categoria') as HTMLSelectElement).options).map(o => o.text);
    expect(options).toEqual(['Antipasti', 'Primi', 'Secondi', 'Contorni', 'Dolci']);
  });

  test('prezzo non valido: errore sotto il campo e Salva disabilitato', () => {
    render(<DailySpecialForm onClose={() => {}} />);
    fillBasics('Zuppa', 'abc');
    fireEvent.click(screen.getByRole('button', { name: 'Nessuno' }));
    expect(screen.getByText('Prezzo non valido')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salva piatto del giorno' })).toBeDisabled();
  });

  test('allergeni scelti nella griglia vengono salvati', () => {
    render(<DailySpecialForm onClose={() => {}} />);
    fillBasics();
    fireEvent.click(screen.getByRole('button', { name: 'Glutine' }));
    fireEvent.click(screen.getByRole('button', { name: 'Uova' }));
    expect(screen.getByRole('button', { name: 'Glutine' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Salva piatto del giorno' }));
    expect(getState().dishes.find(d => d.name === 'Tagliolini al tartufo')!.allergens).toEqual(['glutine', 'uova']);
  });

  test('foto da file: salvata in IndexedDB e associata al piatto', async () => {
    render(<DailySpecialForm onClose={() => {}} />);
    fillBasics();
    fireEvent.click(screen.getByRole('button', { name: 'Nessuno' }));
    const input = screen.getByLabelText(/foto/i) as HTMLInputElement;
    expect(input).toHaveAttribute('accept', 'image/*');
    expect(input).toHaveAttribute('capture', 'environment');
    fireEvent.change(input, { target: { files: [new File(['x'], 'piatto.png', { type: 'image/png' })] } });
    await waitFor(() => expect(screen.getByAltText('Anteprima foto')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Salva piatto del giorno' }));
    const media = getState().dishes.find(d => d.name === 'Tagliolini al tartufo')!.media;
    expect(media).toEqual([{ kind: 'image', src: expect.stringMatching(/^idb:/) }]);
  });

  test('senza crypto.randomUUID (http su rete locale): salva comunque con un id univoco', () => {
    vi.stubGlobal('crypto', { ...globalThis.crypto, randomUUID: undefined });
    try {
      render(<DailySpecialForm onClose={() => {}} />);
      fillBasics();
      fireEvent.click(screen.getByRole('button', { name: 'Nessuno' }));
      fireEvent.click(screen.getByRole('button', { name: 'Salva piatto del giorno' }));
    } finally {
      vi.unstubAllGlobals();
    }
    const created = getState().dishes.find(d => d.name === 'Tagliolini al tartufo')!;
    expect(created.id).toMatch(/^d-[a-z0-9]+$/);
    expect(getState().dishes.filter(d => d.id === created.id).length).toBe(1);
  });

  test('tocco sullo sfondo: chiude il modulo vuoto, non scarta uno già compilato', () => {
    const onClose = vi.fn();
    const { container, unmount } = render(<DailySpecialForm onClose={onClose} />);
    const backdrop = () => container.querySelector('.ds-backdrop')!;
    fireEvent.click(backdrop());
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();

    const onClose2 = vi.fn();
    const r = render(<DailySpecialForm onClose={onClose2} />);
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Zuppa' } });
    fireEvent.click(r.container.querySelector('.ds-backdrop')!);
    expect(onClose2).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }));
    expect(onClose2).toHaveBeenCalledTimes(1);
  });
});

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DemoPage } from '../../src/demo/DemoPage';
import { getState, update } from '../../src/store/menuStore';
import { getOrder, setQty } from '../../src/store/orderStore';
import { FILTERS_KEY } from '../../src/client/ClientApp';

afterEach(() => vi.restoreAllMocks());

it('mostra le due cornici con le etichette', () => {
  const { container } = render(<DemoPage />);
  const frames = container.querySelectorAll('iframe');
  expect(frames).toHaveLength(2);
  expect(frames[0].getAttribute('src')).toMatch(/#\/$/);
  expect(frames[1].getAttribute('src')).toMatch(/#\/admin$/);
  expect(screen.getByText('Il cliente')).toBeInTheDocument();
  expect(screen.getByText('Il ristoratore')).toBeInTheDocument();
  const link = screen.getByRole('link', { name: /Apri il menu a schermo intero/ });
  expect(link.getAttribute('href')).toMatch(/#\/$/);
  expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
});

it('Ripristina demo ripristina i dati solo dopo conferma', () => {
  update((d) => { d.identity.name = 'Modificato'; });
  vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
  render(<DemoPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Ripristina demo' }));
  expect(getState().identity.name).toBe('Modificato');
  vi.spyOn(window, 'confirm').mockReturnValueOnce(true);
  fireEvent.click(screen.getByRole('button', { name: 'Ripristina demo' }));
  expect(getState().identity.name).not.toBe('Modificato');
});

it('Ripristina demo azzera anche filtri del cliente e ordine e ricarica il telefono del cliente (I2)', () => {
  sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ glutenFree: true }));
  setQty('d-carbonara', 2);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { container } = render(<DemoPage />);
  const before = container.querySelectorAll('iframe')[0];
  const admin = container.querySelectorAll('iframe')[1];
  fireEvent.click(screen.getByRole('button', { name: 'Ripristina demo' }));
  expect(sessionStorage.getItem(FILTERS_KEY)).toBeNull();
  expect(getOrder()).toEqual([]);
  const after = container.querySelectorAll('iframe');
  expect(after[0]).not.toBe(before);
  expect(after[1]).toBe(admin);
});

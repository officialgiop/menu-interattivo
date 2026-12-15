import { afterEach, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ErrorBoundary } from '../../src/ErrorBoundary';

afterEach(() => vi.restoreAllMocks());

function Boom(): never { throw new Error('rotto'); }

test('un errore di rendering mostra un messaggio in italiano con "Ricarica" (C3)', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const reload = vi.fn();
  vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, reload } as Location);
  render(<ErrorBoundary><Boom /></ErrorBoundary>);
  expect(screen.getByRole('alert')).toHaveTextContent(/Qualcosa è andato storto/);
  fireEvent.click(screen.getByRole('button', { name: 'Ricarica' }));
  expect(reload).toHaveBeenCalled();
});

test('senza errori mostra i figli', () => {
  render(<ErrorBoundary><p>ok</p></ErrorBoundary>);
  expect(screen.getByText('ok')).toBeInTheDocument();
});

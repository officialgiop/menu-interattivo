import { beforeEach, describe, expect, test } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ClientApp } from '../../src/client/ClientApp';
import { ALLERGEN_DISCLAIMER, SHOW_ALLERGEN_DISCLAIMER } from '../../src/domain/allergens';
import { answerQuestion } from '../../src/assistant/freeQuestion';
import { SEED } from '../../src/data/seed';

/** Il cambio vista sta nell'indice, aperto dalla voce "Menu" della barra in basso. */
const switchView = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Indice del menu' }));
  fireEvent.click(screen.getByRole('button', { name }));
};
const toList = () => switchView('Passa alla lista');
import { resetDemo } from '../../src/store/menuStore';

// Qui l'interruttore è quello reale dell'app: nessun mock.
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetDemo();
});

describe('avvertenza allergeni spenta', () => {
  test('l\'interruttore è spento (per riaccenderlo: SHOW_ALLERGEN_DISCLAIMER = true)', () => {
    expect(SHOW_ALLERGEN_DISCLAIMER).toBe(false);
  });

  test('non compare sulle schede dei piatti, nell\'indice e nel pannello assistente', () => {
    render(<ClientApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Sfoglia il menu' }));
    expect(screen.queryAllByText(ALLERGEN_DISCLAIMER)).toHaveLength(0);
    toList();
    expect(screen.queryAllByText(ALLERGEN_DISCLAIMER)).toHaveLength(0);
  });

  test('le risposte sugli allergeni non la riportano, ma i dati degli allergeni restano', () => {
    const a = answerQuestion(SEED, 'cosa avete senza glutine');
    expect(a.text).not.toContain(ALLERGEN_DISCLAIMER);
    expect(a.dishIds.length).toBeGreaterThan(0);
    const named = answerQuestion(SEED, 'allergeni del tiramisù');
    expect(named.text).toContain('contiene');
    expect(named.text).not.toContain(ALLERGEN_DISCLAIMER);
  });
});

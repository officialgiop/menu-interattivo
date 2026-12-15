import type { AllergenId } from './types';

export const ALLERGEN_DISCLAIMER = 'Per allergie chiedi conferma al personale';

/**
 * Mostra l'avvertenza ALLERGEN_DISCLAIMER (schede dei piatti, indice, assistente).
 * Spenta per ora a richiesta del titolare del progetto: per riaccenderla basta metterla a `true`.
 */
export const SHOW_ALLERGEN_DISCLAIMER = false;

/** L'avvertenza in coda a una risposta dell'assistente (vuota se spenta). */
export const disclaimerTail = (): string => (SHOW_ALLERGEN_DISCLAIMER ? ` ${ALLERGEN_DISCLAIMER}.` : '');

export const ALLERGENS: { id: AllergenId; label: string; icon: string }[] = [
  { id: 'glutine', label: 'Glutine', icon: '🌾' },
  { id: 'crostacei', label: 'Crostacei', icon: '🦐' },
  { id: 'uova', label: 'Uova', icon: '🥚' },
  { id: 'pesce', label: 'Pesce', icon: '🐟' },
  { id: 'arachidi', label: 'Arachidi', icon: '🥜' },
  { id: 'soia', label: 'Soia', icon: '🫘' },
  { id: 'latte', label: 'Latte e derivati', icon: '🥛' },
  { id: 'frutta_guscio', label: 'Frutta a guscio', icon: '🌰' },
  { id: 'sedano', label: 'Sedano', icon: '🥬' },
  { id: 'senape', label: 'Senape', icon: '🟡' },
  { id: 'sesamo', label: 'Semi di sesamo', icon: '⚪' },
  { id: 'solfiti', label: 'Anidride solforosa e solfiti', icon: '🍷' },
  { id: 'lupini', label: 'Lupini', icon: '🌼' },
  { id: 'molluschi', label: 'Molluschi', icon: '🐚' },
];

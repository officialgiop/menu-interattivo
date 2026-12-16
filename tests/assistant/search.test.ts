import { describe, expect, test } from 'vitest';
import { answerQuestion } from '../../src/assistant/freeQuestion';
import { SEED } from '../../src/data/seed';

const names = (q: string) => answerQuestion(SEED, q).dishIds.map(id => SEED.dishes.find(d => d.id === id)!.name);

describe('«Cerca o chiedi al Maître»: la ricerca per nome', () => {
  test.each(['fassona', 'tagliere', 'tiramisù', 'vellutata'])('%s trova il piatto', q => {
    expect(names(q).join(' ').toLowerCase()).toContain(q);
  });
});

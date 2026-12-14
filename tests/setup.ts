import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Senza `globals: true` Testing Library non smonta da sola i componenti tra un test e l'altro.
afterEach(() => cleanup());

// jsdom/Node: createObjectURL non accetta i Blob clonati da fake-indexeddb → stub sempre.
let n = 0;
URL.createObjectURL = () => `blob:test/${++n}`;
URL.revokeObjectURL = () => {};

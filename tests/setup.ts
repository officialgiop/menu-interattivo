import '@testing-library/jest-dom/vitest';

// jsdom/Node: createObjectURL non accetta i Blob clonati da fake-indexeddb → stub sempre.
let n = 0;
URL.createObjectURL = () => `blob:test/${++n}`;
URL.revokeObjectURL = () => {};

/** Identificativo casuale. `crypto.randomUUID` esiste solo in contesti sicuri: su http in rete locale manca. */
export function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

/** Id corto con prefisso (`d-`, `o-`…) per piatti e offerte. */
export function newId(prefix: string): string {
  return `${prefix}-${randomId().slice(0, 8)}`;
}

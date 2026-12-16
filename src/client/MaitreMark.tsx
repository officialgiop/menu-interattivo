/** Il segno del Maître: il papillon, nel tondo color accento. */
export function MaitreMark() {
  return (
    <span className="maitre-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <path d="M3 7.5l7 3.1v2.8l-7 3.1zM21 7.5l-7 3.1v2.8l7 3.1z" />
        <rect x="10" y="9.6" width="4" height="4.8" rx="1.4" />
      </svg>
    </span>
  );
}

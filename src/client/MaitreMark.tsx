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

/** Il ritratto del Maître nel pannello: un disegno, non la foto di una persona vera. */
export function MaitrePortrait() {
  return (
    <span className="maitre-portrait" aria-hidden="true">
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="60" fill="#2a221a" />
        {/* giacca, camicia e papillon */}
        <path d="M17 120c2-22 15-32 30-36h26c15 4 28 14 30 36z" fill="#14100d" />
        <path d="M46 84l14 36 14-36-8-3H54z" fill="#f5efe6" />
        <path d="M46 84l-6 10 8 3-4 7 16 16zM74 84l6 10-8 3 4 7-16 16z" fill="#211b16" />
        <path d="M47 85l13 4.5L73 85v10l-13-4.5L47 95z" fill="var(--accent)" />
        <rect x="56.5" y="86.5" width="7" height="7" rx="2" fill="var(--accent)" />
        {/* collo e viso */}
        <path d="M52 68h16v14c-3 4-13 4-16 0z" fill="#d9a67e" />
        <ellipse cx="38.5" cy="52" rx="4" ry="6" fill="#e8b98f" />
        <ellipse cx="81.5" cy="52" rx="4" ry="6" fill="#e8b98f" />
        <path d="M39 44c0-15 9-23 21-23s21 8 21 23v9c0 15-10 24-21 24s-21-9-21-24z" fill="#eec39b" />
        {/* capelli pettinati di lato, brizzolati alle tempie */}
        <path d="M38 50c-4-22 8-34 25-34 14 0 22 9 19 31-2-9-4-13-8-16-9 6-22 7-31 3-3 4-4 9-5 16z" fill="#3a2c22" />
        <path d="M39 49l1-9 3-4v9zM81 49l-1-9-3-4v9z" fill="#b9b0a4" />
        {/* occhi sorridenti, sopracciglia, naso, baffi, sorriso */}
        <g fill="none" stroke="#3a2c22" strokeWidth="2.2" strokeLinecap="round">
          <path d="M46 46c3-2 7-2 10 0M64 46c3-2 7-2 10 0" />
          <path d="M48 53c2-2 4-2 6 0M66 53c2-2 4-2 6 0" />
          <path d="M60 52v9l-3 1.5" stroke="#c99470" />
          <path d="M54 70c4 3 8 3 12 0" />
        </g>
        <path d="M60 64.5c-3-2.5-8-2-12 2 5 1 9 1 12-1 3 2 7 2 12 1-4-4-9-4.500-12-2z" fill="#3a2c22" />
      </svg>
    </span>
  );
}

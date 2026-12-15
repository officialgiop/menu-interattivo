import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

const EXIT_MS = 220;
const DRAG_CLOSE_PX = 90;

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Titolo visibile diverso da quello letto dagli screen reader (es. una riga sopra il nome). */
  eyebrow?: string;
  /** Un altro pannello è aperto sopra a questo: resta com'è (scorrimento compreso) ma non risponde finché non torna in cima. */
  covered?: boolean;
  /** Pannello aperto sopra un altro: più basso, così quello sotto si intravede. */
  stacked?: boolean;
}

type Phase = 'open' | 'closing' | 'closed';

/**
 * Pannello dal basso: si chiude toccando fuori, con ✕, con Esc o trascinando giù la maniglia.
 * Alla chiusura resta visibile per una breve uscita con il contenuto che aveva.
 */
export function Sheet({ open, onClose, title, children, eyebrow, covered = false, stacked = false }: SheetProps) {
  const [phase, setPhase] = useState<Phase>(open ? 'open' : 'closed');
  if (open && phase !== 'open') setPhase('open');
  if (!open && phase === 'open') setPhase('closing');

  // Durante l'uscita il chiamante ha già tolto il contenuto: si mostra l'ultimo.
  const last = useRef<{ title: string; eyebrow?: string; children: ReactNode }>({ title, eyebrow, children });
  if (open) last.current = { title, eyebrow, children };

  useEffect(() => {
    if (phase !== 'closing') return;
    const t = setTimeout(() => setPhase('closed'), EXIT_MS);
    return () => clearTimeout(t);
  }, [phase]);

  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const coveredRef = useRef(covered);
  coveredRef.current = covered;

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !coveredRef.current) closeRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, [open]);

  // Trascinamento verso il basso dalla maniglia/intestazione.
  const drag = useRef<{ y: number; dy: number } | null>(null);
  const onPointerDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    drag.current = { y: e.clientY, dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!drag.current || !panel.current) return;
    drag.current.dy = Math.max(0, e.clientY - drag.current.y);
    panel.current.style.transition = 'none';
    panel.current.style.transform = `translateY(${drag.current.dy}px)`;
  };
  const onPointerEnd = () => {
    if (!drag.current || !panel.current) return;
    const { dy } = drag.current;
    drag.current = null;
    panel.current.style.transition = '';
    panel.current.style.transform = '';
    if (dy > DRAG_CLOSE_PX) onClose();
  };

  if (phase === 'closed') return null;
  const shown = open ? { title, eyebrow, children } : last.current;
  const closing = phase === 'closing';

  return (
    <div
      className={`sheet-layer${closing ? ' is-closing' : ''}${stacked ? ' is-stacked' : ''}`}
      aria-hidden={closing || covered || undefined}
      inert={closing || covered}
    >
      <div className="sheet-backdrop" onClick={onClose} />
      <div
        ref={panel}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={shown.title}
        tabIndex={-1}
      >
        <div
          className="sheet__head"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <span className="sheet__handle" aria-hidden="true" />
          <div className="sheet__titles">
            {shown.eyebrow && <span className="eyebrow">{shown.eyebrow}</span>}
            <h2 className="sheet__title">{shown.title}</h2>
          </div>
          <button type="button" className="icon-btn sheet__close" aria-label="Chiudi" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div className="sheet__body">{shown.children}</div>
      </div>
    </div>
  );
}

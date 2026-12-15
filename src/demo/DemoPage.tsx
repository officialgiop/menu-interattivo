import { useEffect, useState } from 'react';
import { FILTERS_KEY } from '../client/ClientApp';
import { resetDemo } from '../store/menuStore';
import { clearOrder } from '../store/orderStore';
import './demo.css';

const PHONE_W = 390;
const PHONE_H = 844;
const BEZEL = 12;
const STACK_BELOW = 900;
/** Spazio verticale riservato a etichetta, pulsanti e margini. */
const CHROME_H = 190;

function computeScale(): number {
  if (typeof window === 'undefined') return 1;
  const fitW = (window.innerWidth - 32 - BEZEL * 2) / PHONE_W;
  if (window.innerWidth < STACK_BELOW) return Math.min(1, fitW);
  const fitH = (window.innerHeight - CHROME_H - BEZEL * 2) / PHONE_H;
  return Math.max(0.3, Math.min(1, fitH, fitW));
}

function Phone({ label, src, title, scale }: { label: string; src: string; title: string; scale: number }) {
  return (
    <figure className="demo-phone">
      <figcaption>{label}</figcaption>
      <div className="demo-frame" style={{ width: PHONE_W * scale + BEZEL * 2, height: PHONE_H * scale + BEZEL * 2 }}>
        <div className="demo-screen" style={{ width: PHONE_W * scale, height: PHONE_H * scale }}>
          <iframe
            src={src}
            title={title}
            width={PHONE_W}
            height={PHONE_H}
            style={{ transform: `scale(${scale})` }}
          />
        </div>
      </div>
    </figure>
  );
}

export function DemoPage() {
  const [scale, setScale] = useState(computeScale);
  const [reloadKey, setReloadKey] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const onResize = () => setScale(computeScale());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  function restore() {
    if (!window.confirm('Ripristinare la demo? Le modifiche fatte al menu e la lista "La mia selezione" andranno perse.')) return;
    resetDemo();
    clearOrder();
    // I filtri del cliente stanno nella sessionStorage, condivisa con le cornici della stessa origine.
    try { sessionStorage.removeItem(FILTERS_KEY); } catch { /* sessione non disponibile */ }
    setReloadKey((k) => k + 1); // ricarica il telefono del cliente: filtri e assistente ripartono da zero
    setDone(true);
    window.setTimeout(() => setDone(false), 2500);
  }

  return (
    <div className="demo-page">
      <div className="demo-stage">
        <Phone key={reloadKey} label="Il cliente" src="#/" title="Menu del cliente" scale={scale} />
        <Phone label="Il ristoratore" src="#/admin" title="Pannello del ristoratore" scale={scale} />
      </div>
      <div className="demo-actions">
        <button type="button" className="demo-reset" onClick={restore}>Ripristina demo</button>
        <a href="#/" target="_blank" rel="noopener">Apri il menu a schermo intero</a>
        <span className="demo-done" role="status">{done ? 'Demo ripristinata' : ''}</span>
      </div>
    </div>
  );
}

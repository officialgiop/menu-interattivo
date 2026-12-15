import { useState } from 'react';
import { ConfigPanel } from './ConfigPanel';
import { ServicePanel } from './ServicePanel';
import './admin.css';

type AdminTab = 'servizio' | 'configurazione';

/** Sotto i 900 px (telefono in sala) si apre su Servizio, altrimenti su Configurazione. */
function initialTab(): AdminTab {
  return typeof window !== 'undefined' && window.innerWidth < 900 ? 'servizio' : 'configurazione';
}

export function AdminApp() {
  const [tab, setTab] = useState<AdminTab>(initialTab);
  return (
    <div className="admin">
      <header className="admin-bar">
        <span className="admin-brand">Pannello</span>
        <nav className="admin-tabs" role="tablist" aria-label="Sezioni del pannello">
          <button type="button" role="tab" aria-selected={tab === 'servizio'} onClick={() => setTab('servizio')}>Servizio</button>
          <button type="button" role="tab" aria-selected={tab === 'configurazione'} onClick={() => setTab('configurazione')}>Configurazione</button>
        </nav>
      </header>
      <main className="admin-main">
        {tab === 'servizio' ? <ServicePanel /> : <ConfigPanel />}
      </main>
    </div>
  );
}

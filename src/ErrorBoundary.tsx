import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State { failed: boolean }

/** Ultima rete: un errore imprevisto non lascia mai uno schermo bianco durante la demo. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Errore di rendering', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" style={{
        minHeight: '100dvh', display: 'grid', placeContent: 'center', gap: 16, padding: 24,
        textAlign: 'center', background: '#14100c', color: '#f5efe6', fontFamily: 'system-ui, sans-serif',
      }}>
        <p style={{ margin: 0, fontSize: 18 }}>Qualcosa è andato storto.</p>
        <p style={{ margin: 0, opacity: 0.75 }}>Ricarica la pagina per continuare.</p>
        <button type="button" onClick={() => window.location.reload()} style={{
          justifySelf: 'center', minHeight: 44, padding: '0 24px', border: 0, borderRadius: 999,
          background: '#e3b873', color: '#17110b', fontSize: 16, fontWeight: 600, cursor: 'pointer',
        }}>
          Ricarica
        </button>
      </div>
    );
  }
}

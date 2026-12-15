import { useId, useState } from 'react';
import { DEFAULT_PUSHED_LABEL } from '../domain/format';
import { saveMedia } from '../store/media';
import { update } from '../store/menuStore';
import { useMediaUrl, useMenu } from '../store/useMenu';

/** Nome del locale, logo e colore principale: si salvano mentre si scrive. */
export function IdentityEditor() {
  const { identity } = useMenu();
  const ids = useId();
  const [name, setName] = useState(identity.name);
  const [pushedLabel, setPushedLabel] = useState(identity.pushedLabel ?? '');
  const [error, setError] = useState<string | null>(null);
  const logoUrl = useMediaUrl(identity.logo);

  async function onLogo(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const ref = await saveMedia(file);
      update(s => { s.identity.logo = ref; });
    } catch {
      setError('Non è stato possibile salvare il logo, riprova');
    }
  }

  return (
    <section className="editor" aria-label="Identità">
      <h2>Identità del locale</h2>
      <div className="card">
        <div className="field">
          <label htmlFor={`${ids}-name`}>Nome del locale</label>
          <input
            id={`${ids}-name`} type="text" autoComplete="off" value={name}
            aria-invalid={name.trim() === '' ? true : undefined}
            onChange={e => {
              setName(e.target.value);
              const v = e.target.value.trim();
              if (v) update(s => { s.identity.name = v; });
            }}
          />
          {name.trim() === '' && <p className="field-error">Il nome non può restare vuoto</p>}
        </div>

        <div className="field">
          <label htmlFor={`${ids}-pushed`}>Etichetta dei piatti consigliati</label>
          <input
            id={`${ids}-pushed`} type="text" autoComplete="off" maxLength={40} value={pushedLabel}
            placeholder={DEFAULT_PUSHED_LABEL}
            onChange={e => {
              setPushedLabel(e.target.value);
              const v = e.target.value.trim();
              update(s => { if (v) s.identity.pushedLabel = v; else delete s.identity.pushedLabel; });
            }}
          />
          <p className="hint">Compare sui piatti che segni come «Da consigliare». Se la lasci vuota si legge «{DEFAULT_PUSHED_LABEL}».</p>
        </div>

        <div className="field">
          <span className="field-label">Logo</span>
          <div className="logo-row">
            <span className="logo-preview">{logoUrl ? <img src={logoUrl} alt="Logo attuale" /> : <span aria-hidden="true">Nessun logo</span>}</span>
            <label className="btn-secondary file-btn">
              {identity.logo ? 'Cambia logo' : 'Scegli il logo'}
              <input className="visually-hidden" type="file" accept="image/*" aria-label="Logo da file"
                onChange={e => { void onLogo(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            {identity.logo && (
              <button type="button" className="btn-small danger" onClick={() => update(s => { s.identity.logo = null; })}>Togli il logo</button>
            )}
          </div>
          {error && <p className="field-error" role="alert">{error}</p>}
        </div>

        <div className="field">
          <label htmlFor={`${ids}-color`}>Colore principale</label>
          <div className="color-row">
            <input id={`${ids}-color`} type="color" value={identity.accent}
              onChange={e => update(s => { s.identity.accent = e.target.value; })} />
            <span className="swatch-text">{identity.accent}</span>
          </div>
          <p className="hint">Si usa per i dettagli del menu dei clienti (pulsanti, evidenziazioni).</p>
        </div>
      </div>
    </section>
  );
}

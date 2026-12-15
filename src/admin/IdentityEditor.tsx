import { useId, useState } from 'react';
import { DEFAULT_PUSHED_LABEL } from '../domain/format';
import { saveMedia } from '../store/media';
import { update } from '../store/menuStore';
import { useMediaUrl, useMenu } from '../store/useMenu';
import type { VenueInfo } from '../domain/types';

const INFO_FIELDS: { key: keyof VenueInfo; label: string; hint?: string; multiline?: boolean; type?: string }[] = [
  { key: 'address', label: 'Indirizzo', hint: 'I clienti lo toccano per aprire la mappa.' },
  { key: 'phone', label: 'Telefono', type: 'tel', hint: 'Compare come pulsante «Chiama».' },
  { key: 'hours', label: 'Orari', multiline: true, hint: 'Una riga per fascia, per esempio «Lun–Ven 12:00–15:00».' },
  { key: 'wifiName', label: 'Nome del Wi-Fi' },
  { key: 'wifiPassword', label: 'Password del Wi-Fi', hint: 'I clienti possono copiarla con un tocco.' },
];

/** Nome del locale, logo e colore principale: si salvano mentre si scrive. */
export function IdentityEditor() {
  const { identity } = useMenu();
  const ids = useId();
  const [name, setName] = useState(identity.name);
  const [pushedLabel, setPushedLabel] = useState(identity.pushedLabel ?? '');
  const [info, setInfo] = useState<VenueInfo>(identity.info ?? {});
  const [error, setError] = useState<string | null>(null);
  const setInfoField = (key: keyof VenueInfo, value: string) => {
    setInfo(i => ({ ...i, [key]: value }));
    const v = value.trim();
    update(s => {
      const next = { ...(s.identity.info ?? {}) };
      if (v) next[key] = v; else delete next[key];
      if (Object.keys(next).length > 0) s.identity.info = next; else delete s.identity.info;
    });
  };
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

        <h3 className="card-subtitle">Informazioni per i clienti</h3>
        <p className="hint">Compaiono nella home, nel blocco «Il locale». Lascia vuoto ciò che non vuoi mostrare.</p>
        {INFO_FIELDS.map(f => (
          <div className="field" key={f.key}>
            <label htmlFor={`${ids}-${f.key}`}>{f.label}</label>
            {f.multiline
              ? <textarea id={`${ids}-${f.key}`} rows={3} value={info[f.key] ?? ''} onChange={e => setInfoField(f.key, e.target.value)} />
              : <input id={`${ids}-${f.key}`} type={f.type ?? 'text'} autoComplete="off" value={info[f.key] ?? ''} onChange={e => setInfoField(f.key, e.target.value)} />}
            {f.hint && <p className="hint">{f.hint}</p>}
          </div>
        ))}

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

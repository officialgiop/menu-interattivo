import { useId, useState } from 'react';
import type { MediaRef } from '../domain/types';
import { saveMedia } from '../store/media';
import { useMediaUrl } from '../store/useMenu';

interface Props {
  value: MediaRef[];
  onChange: (value: MediaRef[]) => void;
}

const VIDEO_URL = /\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/i;

function Thumb({ item }: { item: MediaRef }) {
  const url = useMediaUrl(item);
  if (item.kind === 'video') return <span className="media-thumb is-video" aria-hidden="true">🎬</span>;
  return url
    ? <img className="media-thumb" src={url} alt="" />
    : <span className="media-thumb" aria-hidden="true">🖼️</span>;
}

/** Foto e video di un piatto: aggiungi da file o da link, rimuovi, porta in prima posizione. */
export function MediaEditor({ value, onChange }: Props) {
  const ids = useId();
  const [link, setLink] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function addFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const ref = await saveMedia(file);
      onChange([...value, ref]);
    } catch {
      setError('Non è stato possibile salvare il file, riprova');
    } finally {
      setBusy(false);
    }
  }

  function addLink() {
    const url = link.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) {
      setError('Inserisci un link che inizi con http:// o https://');
      return;
    }
    setError(null);
    onChange([...value, { kind: VIDEO_URL.test(url) ? 'video' : 'image', src: url }]);
    setLink('');
  }

  return (
    <div className="media-editor">
      {value.length === 0
        ? <p className="hint">Nessuna foto o video: nel menu comparirà uno sfondo con il nome del piatto.</p>
        : (
          <ul className="media-list" aria-label="Foto e video">
            {value.map((m, i) => (
              <li key={`${m.src}-${i}`} className="media-item">
                <Thumb item={m} />
                <span className="media-name">
                  {m.kind === 'video' ? 'Video' : 'Foto'} {i + 1}{i === 0 && <strong className="media-first"> · principale</strong>}
                </span>
                {i > 0 && (
                  <button type="button" className="btn-small" onClick={() => onChange([m, ...value.filter((_, j) => j !== i)])}
                    aria-label={`Porta in prima posizione ${m.kind === 'video' ? 'il video' : 'la foto'} ${i + 1}`}>
                    Porta in prima posizione
                  </button>
                )}
                <button type="button" className="btn-small danger" onClick={() => onChange(value.filter((_, j) => j !== i))}
                  aria-label={`Rimuovi ${m.kind === 'video' ? 'il video' : 'la foto'} ${i + 1}`}>
                  Rimuovi
                </button>
              </li>
            ))}
          </ul>
        )}

      <label className="btn-secondary file-btn">
        {busy ? 'Caricamento…' : '+ Aggiungi foto o video dal dispositivo'}
        <input
          className="visually-hidden" type="file" accept="image/*,video/*"
          aria-label="Aggiungi foto o video da file"
          onChange={e => { void addFile(e.target.files?.[0]); e.target.value = ''; }}
        />
      </label>

      <div className="link-row">
        <input
          id={`${ids}-link`} type="text" inputMode="url" placeholder="https://…" value={link}
          aria-label="Link a foto o video"
          onChange={e => setLink(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }}
        />
        <button type="button" className="btn-secondary" onClick={addLink}>Aggiungi link</button>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}

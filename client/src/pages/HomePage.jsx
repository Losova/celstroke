import { useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import Icon from '../components/Icon.jsx';
import { uploadVideo } from '../lib/api.js';

export function Copy({ value, children }) {
  const [label, setLabel] = useState('');
  return (
    <>
      <button
        type="button"
        className="btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setLabel('Copied');
            setTimeout(() => setLabel(''), 1800);
          } catch {
            window.prompt('Copy this link', value);
          }
        }}
      >
        <Icon name={label ? 'check' : 'link'} />
        {label || children}
      </button>
    </>
  );
}
export default function HomePage({ config }) {
  const [file, setFile] = useState(null),
    [title, setTitle] = useState(''),
    [result, setResult] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const local = config.storageMode === 'local';
  function choose(f) {
    if (!f) return;
    if (!/\.mp4$/i.test(f.name) || f.size > 524288000 || !f.size) {
      setError('Choose a nonempty MP4 up to 500 MiB.');
      setFile(null);
      return;
    }
    setError('');
    setFile(f);
    setTitle(
      f.name
        .replace(/\.mp4$/i, '')
        .replace(/[_-]+/g, ' ')
        .slice(0, 120)
    );
  }
  async function submit(e) {
    e.preventDefault();
    if (!file || busy || !title.trim()) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try {
      setResult(
        await uploadVideo({
          ...data,
          title: title.trim(),
          file,
          acceptedTerms: data.terms === 'on',
          dueAt: data.dueAt ? new Date(data.dueAt).toISOString() : ''
        })
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <AppShell
      context={local ? 'Desktop workspace' : 'Studio workspace'}
      actions={
        <Link className="btn" to="/sample">
          Try sample
        </Link>
      }
    >
      <section className="setup">
        <div className="kicker">
          <span className="lamp" />
          {local ? 'Local storage' : 'Studio storage'}
        </div>
        <h1>{result ? result.project.title : 'New review'}</h1>
        <p>
          {local
            ? 'The clip and both links work on this computer only.'
            : 'Anyone with the reviewer link can see the clip, client name and feedback.'}
        </p>
        {result ? (
          <div className="links">
            <h2>Reviewer link</h2>
            <p>For notes, drawings and approval.</p>
            <a className="btn primary" href={result.shareUrl}>
              Open review
            </a>
            <Copy value={result.shareUrl}>Copy reviewer link</Copy>
            <hr />
            <h2>Private owner link</h2>
            <p>
              Save this link before leaving. It controls export, translation and
              deletion.
            </p>
            <a className="btn" href={result.ownerUrl}>
              Open owner tools
            </a>
            <Copy value={result.ownerUrl}>Copy owner link</Copy>
            <hr />
            <button
              onClick={() => {
                setResult(null);
                setFile(null);
                setTitle('');
              }}
            >
              Start another review
            </button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <label
              className="drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                choose(e.dataTransfer.files[0]);
              }}
            >
              <Icon name="upload" size={26} />
              <strong>{file ? file.name : 'Choose or drop an MP4'}</strong>
              <small>
                {file
                  ? (file.size / 1048576).toFixed(1) +
                    ' MiB · Select to replace'
                  : local
                    ? 'Up to 500 MiB'
                    : 'Your storage provider’s upload limit applies'}
              </small>
              <input
                className="sr-only"
                type="file"
                accept="video/mp4"
                onChange={(e) => choose(e.target.files[0])}
              />
            </label>
            <label>
              Project title
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                placeholder="Shot name"
              />
            </label>
            <details>
              <summary>Version, deadline and branding</summary>
              <div className="fields">
                <label>
                  Version
                  <input
                    name="versionLabel"
                    placeholder="Version 1"
                    maxLength={40}
                  />
                </label>
                <label>
                  Due date
                  <input type="datetime-local" name="dueAt" />
                </label>
                <label>
                  Client name
                  <input name="clientName" maxLength={120} />
                </label>
                <label>
                  Studio name
                  <input name="brandName" maxLength={120} />
                </label>
                <label>
                  Accent
                  <input
                    type="color"
                    name="brandAccent"
                    defaultValue="#cef68a"
                  />
                </label>
              </div>
            </details>
            {config.requiresPassword && (
              <label>
                Studio upload password
                <input
                  type="password"
                  required
                  name="uploadPassword"
                  autoComplete="off"
                />
              </label>
            )}
            <label
              className="rights"
              key={file?.name + ':' + file?.lastModified}
            >
              <input type="checkbox" name="terms" required />
              <span>
                I have permission to share this clip, its audio and details. I
                agree to the{' '}
                <a href="/terms.html" target="_blank" rel="noreferrer">
                  terms
                </a>{' '}
                and have read the{' '}
                <a href="/privacy.html" target="_blank" rel="noreferrer">
                  privacy notice
                </a>
                .
              </span>
            </label>
            {error && <p role="alert">{error}</p>}
            <button
              className="btn primary"
              disabled={!file || !title.trim() || busy}
            >
              {busy ? 'Creating review…' : 'Create review'}
            </button>
          </form>
        )}
      </section>
    </AppShell>
  );
}

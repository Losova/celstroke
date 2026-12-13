import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import AnnotationPlayer from '../components/AnnotationPlayer.jsx';
import Icon from '../components/Icon.jsx';
import { mergeAnnotations, mergeNotes } from '../lib/time.js';
import { downloadProjectReport } from '../lib/report.js';

const notes0 = [
  {
    id: 'a',
    author: 'Animation',
    timestampSeconds: 1.25,
    noteText: 'Give the cabin a little more weight as it starts to swing.'
  },
  {
    id: 'b',
    author: 'Direction',
    timestampSeconds: 3,
    noteText: 'Hold this silhouette for a beat before the birds cross the sun.'
  },
  {
    id: 'c',
    author: 'Lighting',
    timestampSeconds: 7.5,
    noteText: 'Catch a warm reflection on the right window here.'
  }
];
const marks0 = [
  {
    id: 'ring',
    annotationType: 'circle',
    timestampMs: 3000,
    timestampBucket: 12,
    canvasWidth: 1600,
    canvasHeight: 900,
    payload: {
      type: 'Circle',
      originX: 'center',
      originY: 'center',
      left: 1183,
      top: 215,
      radius: 83,
      fill: 'transparent',
      stroke: '#f8ffe0',
      strokeWidth: 4
    }
  }
];
export default function Preview({ canUpload }) {
  const [file, setFile] = useState(null);
  const [notes, setNotes] = useState(notes0);
  const [annotations, setAnnotations] = useState(marks0);
  const [rev, setRev] = useState(0);
  const [error, setError] = useState('');
  const picker = useRef(null);
  const title = file?.name || 'Last car home';
  const dirty =
    notes.some((n) => n.author === 'You') ||
    annotations.some((a) => a.sessionId);
  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(file.url);
    },
    [file]
  );
  function change(next) {
    if (next && !/\.mp4$/i.test(next.name)) {
      setError('Choose an MP4 file.');
      return;
    }
    if (
      dirty &&
      !window.confirm(
        'Discard this tab’s notes and drawings? Export a PDF first if you want to keep your notes.'
      )
    )
      return;
    setError('');
    setFile(
      next
        ? {
            name: next.name.replace(/\.mp4$/i, ''),
            url: URL.createObjectURL(next)
          }
        : null
    );
    setNotes(next ? [] : notes0);
    setAnnotations(next ? [] : marks0);
    setRev((n) => n + 1);
  }
  const preview = {
    notes,
    annotations,
    async persistNote(n) {
      const note = {
        ...n,
        author: 'You',
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString()
      };
      setNotes((v) => mergeNotes(v, note));
      return note;
    },
    async persistAnnotation(a) {
      const mark = {
        ...a,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        timestampBucket: Math.round(a.timestampMs / 250)
      };
      setAnnotations((v) => mergeAnnotations(v, mark));
    },
    async removeAnnotation(id) {
      setAnnotations((v) => v.filter((m) => m.id !== id));
    },
    deleteNote(id) {
      setNotes((v) => v.filter((n) => n.id !== id));
    }
  };
  return (
    <AppShell
      context="Review room"
      actions={
        <>
          {canUpload && (
            <Link to="/new" className="btn">
              New review
            </Link>
          )}
          <input
            hidden
            type="file"
            ref={picker}
            accept="video/mp4"
            aria-label="Local MP4"
            onChange={(e) => {
              if (e.target.files[0]) change(e.target.files[0]);
              e.target.value = '';
            }}
          />
          <button className="btn" onClick={() => picker.current.click()}>
            <Icon name="film" />
            Open MP4
          </button>
          <button
            className="btn primary"
            onClick={() =>
              downloadProjectReport({ project: { title }, annotations, notes })
            }
          >
            <Icon name="download" />
            Export PDF
          </button>
        </>
      }
    >
      <div className="heading">
        <div>
          <div className="kicker">
            <span className="lamp" />
            {file ? 'Local clip' : 'Sample review'} <i />{' '}
            {file ? 'Private to this tab' : 'Shot 07  /  24 fps'}
          </div>
          <h1>{title}</h1>
        </div>
        <button className="quiet" onClick={() => change(null)}>
          <Icon name="reset" />
          {file ? 'Return to sample' : 'Reset sample'}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <AnnotationPlayer
        key={rev}
        preview={preview}
        sample={!file}
        isOwner
        videoUrl={file?.url || import.meta.env.BASE_URL + 'last-car.mp4'}
      />
      <div className="hintrow">
        <span>
          Your clip and edits stay in this tab. Export notes before closing.
        </span>
        <span>
          <kbd>Space</kbd> Play / pause <kbd>←</kbd>
          <kbd>→</kbd> Step 1/24 s
        </span>
      </div>
    </AppShell>
  );
}

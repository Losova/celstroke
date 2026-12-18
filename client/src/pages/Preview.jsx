import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import AnnotationPlayer from '../components/AnnotationPlayer.jsx';
import Icon from '../components/Icon.jsx';
import { mergeAnnotations, mergeNotes } from '../lib/time.js';
import { downloadProjectReport } from '../lib/report.js';

import { blankCard, hasCard } from '../lib/critique.js';
import { Exchange } from '../components/Critique.jsx';
import '../critique.css';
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
  const [classroom, setClassroom] = useState(import.meta.env.VITE_SCHOOL === 'true');
  const [alias, setAlias] = useState('');
  const [brief, setBrief] = useState('');
  const [card, setCard] = useState(blankCard);
  const [received, setReceived] = useState([]);
  const [duration, setDuration] = useState(0);
  const [changed, setChanged] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const dirty = changed || drafting || !!brief || hasCard(card);
  const author = classroom ? alias.trim() || 'Peer' : 'You';
  const cards = hasCard(card)
    ? [{ ...card, author: alias.trim() || 'Peer' }, ...received]
    : received;
  useEffect(() => {
    if (!dirty) return;
    function warn(e) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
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
            source: next,
            url: URL.createObjectURL(next)
          }
        : null
    );
    setDrafting(false);
    setChanged(false);
    setBrief('');
    setCard(blankCard());
    setReceived([]);
    setDuration(0);
    setAlias('');
    setNotes(next ? [] : notes0);
    setAnnotations(next ? [] : marks0);
    setRev((n) => n + 1);
  }
  const preview = {
    notes,
    annotations,
    classroom,
    brief,
    card,
    received,
    cards,
    file: file?.source,
    duration,
    setDuration,
    setDrafting,
    updateCard(patch) {
      setCard((old) => ({ ...old, ...patch }));
    },
    merge(merged, peerCards, goal) {
      setNotes(merged);
      setReceived(peerCards);
      setChanged(true);
      if (goal || peerCards.length) setClassroom(true);
      if (!brief) setBrief(goal);
    },
    resolve(id) {
      setNotes((v) =>
        v.map((n) => (n.id === id ? { ...n, resolved: !n.resolved } : n))
      );
      setChanged(true);
    },
    async persistNote(n) {
      if (notes.length >= 500) {
        setError(
          'This review has 500 notes. Save the feedback and start a fresh review.'
        );
        throw new Error('Note limit');
      }
      setChanged(true);
      const note = {
        ...n,
        author,
        mine: true,
        kind: n.kind || 'Note',
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString()
      };
      setNotes((v) => mergeNotes(v, note));
      return note;
    },
    async persistAnnotation(a) {
      setChanged(true);
      const mark = {
        ...a,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        timestampBucket: Math.round(a.timestampMs / 250)
      };
      setAnnotations((v) => mergeAnnotations(v, mark));
    },
    async removeAnnotation(id) {
      setChanged(true);
      setAnnotations((v) => v.filter((m) => m.id !== id));
    },
    deleteNote(id) {
      setChanged(true);
      setError('');
      setNotes((v) => v.filter((n) => n.id !== id));
    }
  };
  return (
    <AppShell
      context={classroom ? 'Classroom' : 'Review room'}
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
              downloadProjectReport({
                project: { title },
                annotations,
                notes,
                cards,
                brief
              })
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
        <div className="sessionTools">
          <Exchange room={preview} />
          <button className="quiet" onClick={() => change(null)}>
            <Icon name="reset" />
            {file ? 'Return to sample' : 'Reset sample'}
          </button>
        </div>
      </div>
      <section className="critiqueBar" aria-label="Review mode">
        <div className="modes">
          {['Studio', 'Classroom'].map((mode, i) => (
            <button
              key={mode}
              aria-pressed={classroom === !!i}
              onClick={() => setClassroom(!!i)}
            >
              {mode}
            </button>
          ))}
        </div>
        {classroom ? (
          <>
            <input
              aria-label="Reviewer alias"
              placeholder="Alias (optional)"
              maxLength={32}
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
            />
            <input
              aria-label="Critique brief"
              maxLength={180}
              value={brief}
              placeholder="Critique brief · What should we watch for?"
              onChange={(e) => setBrief(e.target.value)}
            />
          </>
        ) : (
          <small>
            Switch to Classroom for peer feedback and a shot rubric.
          </small>
        )}
        <span className="summaryCount">
          {notes.filter((n) => n.resolved).length} of {notes.length} resolved
        </span>
      </section>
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
          Your clip stays in this tab. Save notes before closing. Drawings are
          temporary.
        </span>
        <span>
          <kbd>Space</kbd> Play / pause <kbd>←</kbd>
          <kbd>→</kbd> Step <kbd>I</kbd> <kbd>O</kbd> Loop points
        </span>
      </div>
    </AppShell>
  );
}

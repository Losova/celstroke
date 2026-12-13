import { useRef, useState } from 'react';
import {
  criteria,
  levels,
  clipKey,
  readPack,
  mergeNew
} from '../lib/critique.js';
import { sortNotes } from '../lib/time.js';

export function Rubric({ room }) {
  const { card, updateCard } = room;
  const count = card.scores.filter(Boolean).length;
  return (
    <div className="rubric">
      <h3>
        Shot critique <span>{count} / 4 rated</span>
      </h3>
      <p>Rate what you can see. Leave the rest blank.</p>
      {criteria.map(([name, prompt], i) => (
        <label key={name}>
          <b>{name}</b>
          <select
            aria-label={name}
            value={card.scores[i]}
            onChange={(e) =>
              updateCard({
                scores: card.scores.map((s, j) =>
                  j === i ? Number(e.target.value) : s
                )
              })
            }
          >
            {levels.map((s, j) => (
              <option key={s} value={j}>
                {j ? j + ' · ' : ''}
                {s}
              </option>
            ))}
          </select>
          <small>{prompt}</small>
        </label>
      ))}
      <label>
        Next pass
        <textarea
          rows="3"
          maxLength={600}
          placeholder="One thing to try in the next cut…"
          value={card.next}
          onChange={(e) => updateCard({ next: e.target.value })}
        />
      </label>
      {room.received.map((c) => (
        <details key={c.id}>
          <summary>{c.author} · Peer rubric</summary>
          {criteria.map(([name], i) => (
            <p key={name}>
              {name} · {levels[c.scores[i]]}
            </p>
          ))}
          <p>{c.next}</p>
        </details>
      ))}
    </div>
  );
}

export function Exchange({ room }) {
  const dialog = useRef(null),
    picker = useRef(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  async function transfer(file) {
    setBusy(true);
    setStatus('');
    try {
      const clip = await clipKey(room.file);
      if (file) {
        if (file.size > 5000000)
          throw new Error('Choose a feedback file under 5 MB.');
        if (!room.duration)
          throw new Error('Wait for the video to load before importing.');
        const incoming = readPack(
          JSON.parse(await file.text()),
          clip,
          room.duration
        );
        // Restore sample decisions on a fresh tab while keeping local decisions.
        const notes = mergeNew(
          room.notes.map((n) => {
            if (n.resolved !== undefined) return n;
            const saved = incoming.notes.find((item) => item.id === n.id);
            return saved ? { ...n, resolved: saved.resolved } : n;
          }),
          incoming.notes
        );
        const cards = mergeNew(
          room.received,
          incoming.cards.filter((c) => c.id !== room.card.id)
        );
        if (notes.length > 500 || cards.length > 99)
          throw new Error(
            'Too many notes or rubrics. Start a fresh review first.'
          );
        room.merge(sortNotes(notes), cards, incoming.brief);
        setStatus(
          'Added ' +
            (notes.length - room.notes.length) +
            (notes.length - room.notes.length === 1
              ? ' note and '
              : ' notes and ') +
            (cards.length - room.received.length) +
            (cards.length - room.received.length === 1
              ? ' rubric.'
              : ' rubrics.') +
            ' Existing entries kept.'
        );
      } else {
        const pack = {
          format: 'celstroke-notes-1',
          clip,
          notes: room.notes.map(
            ({
              id,
              author,
              timestampSeconds,
              noteText,
              kind = 'Note',
              resolved = false
            }) => ({ id, author, timestampSeconds, noteText, kind, resolved })
          ),
          cards: room.cards,
          brief: room.brief
        };
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(pack)], { type: 'application/json' })
        );
        const link = document.createElement('a');
        link.href = url;
        link.download = 'celstroke-notes.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        setStatus('Feedback file ready. Share it separately from the clip.');
      }
    } catch (e) {
      setStatus(
        e instanceof SyntaxError
          ? 'Invalid notes file. Choose Celstroke JSON.'
          : e.message
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="quiet exchange"
        onClick={() => {
          setStatus('');
          dialog.current.showModal();
        }}
      >
        Exchange notes
      </button>
      <dialog
        className="pack"
        ref={dialog}
        aria-label="Exchange feedback"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <h2>Exchange feedback</h2>
        <p>
          Save a file for later or send it to a classmate. To combine reviews,
          open the same clip and import each file once. Existing entries win
          when IDs match.
        </p>
        <p>
          Includes all {room.notes.length} notes, aliases, the brief and{' '}
          {room.cards.length} rubrics, including imported feedback. Excludes
          videos and drawings. Check for private information before sharing.
        </p>
        <input
          hidden
          type="file"
          accept=".json,application/json"
          ref={picker}
          aria-label="Feedback file"
          onChange={(e) => {
            const f = e.target.files[0];
            e.target.value = '';
            if (f) transfer(f);
          }}
        />
        <div>
          <button
            className="btn primary"
            disabled={busy}
            onClick={() => transfer()}
          >
            Save notes file
          </button>
          <button
            className="btn"
            disabled={busy}
            onClick={() => picker.current.click()}
          >
            Import notes
          </button>
          <button
            className="quiet"
            disabled={busy}
            onClick={() => dialog.current.close()}
          >
            Close
          </button>
        </div>
        <p role="status">{busy ? 'Reading clip…' : status}</p>
      </dialog>
    </>
  );
}

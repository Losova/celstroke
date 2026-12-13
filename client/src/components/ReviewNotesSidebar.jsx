import { useState, useRef } from 'react';
import { formatTimestampBadge, formatTimestampMs } from '../lib/time.js';
import Icon from './Icon.jsx';

export default function ReviewNotesSidebar({
  annotations,
  currentTimestampMs: ms,
  deletingAnnotationId,
  isOwner,
  notes,
  notesLoading,
  noteSavePending,
  onDeleteAnnotation,
  onSeek,
  onSubmitNote,
  onTranslate,
  openAiConfigured,
  translatingNoteId,
  onFocus,
  preview,
  onDeleteNote
}) {
  const [draft, setDraft] = useState('');
  const [tab, setTab] = useState('notes');
  const list = useRef(null);
  async function submit(e) {
    e.preventDefault();
    if (!draft.trim() || noteSavePending) return;
    try {
      const note = await onSubmitNote(draft.trim());
      setDraft('');
      setTab('notes');
      requestAnimationFrame(() =>
        document
          .getElementById('note-' + note?.id)
          ?.scrollIntoView({ block: 'nearest' })
      );
    } catch {
      /* Preserve a failed draft. */
    }
  }
  return (
    <aside className="feedback">
      <div className="tabs">
        <button aria-pressed={tab === 'notes'} onClick={() => setTab('notes')}>
          Notes <b>{notes.length}</b>
        </button>
        <button aria-pressed={tab === 'marks'} onClick={() => setTab('marks')}>
          Drawings <b>{annotations.length}</b>
        </button>
      </div>
      <div className="feed" ref={list}>
        {tab === 'notes' ? (
          notesLoading ? (
            <p className="empty">Loading notes…</p>
          ) : notes.length === 0 ? (
            <p className="empty">
              Pause on a moment and add the first note below.
            </p>
          ) : (
            notes.map((note, i) => (
              <article
                id={'note-' + note.id}
                key={note.id}
                className={
                  Math.abs(ms - note.timestampSeconds * 1000) < 125
                    ? 'current'
                    : ''
                }
              >
                <div className="byline">
                  <span className="avatar">
                    {note.author?.slice(0, 1) || '·'}
                  </span>
                  {note.author || 'Note ' + String(i + 1).padStart(2, '0')}
                  <button
                    className="time"
                    title={formatTimestampMs(note.timestampSeconds * 1000)}
                    onClick={() => onSeek(note.timestampSeconds)}
                  >
                    {formatTimestampBadge(note.timestampSeconds)}
                  </button>
                  {preview && note.author === 'You' && (
                    <button
                      aria-label="Delete my note"
                      onClick={() => onDeleteNote(note.id)}
                    >
                      <Icon name="close" size={14} />
                    </button>
                  )}
                </div>
                <p>{note.noteText}</p>
                {note.aiTranslation ? (
                  <details open>
                    <summary>
                      Direction · <span>{note.aiTranslation.tone}</span>
                    </summary>
                    <p>{note.aiTranslation.summary}</p>
                    <ul>
                      {note.aiTranslation.actions.map((v, k) => (
                        <li key={k}>{v}</li>
                      ))}
                    </ul>
                  </details>
                ) : (
                  isOwner &&
                  openAiConfigured && (
                    <button
                      className="link"
                      disabled={!!translatingNoteId}
                      onClick={() => onTranslate(note).catch(() => {})}
                    >
                      {translatingNoteId === note.id
                        ? 'Translating…'
                        : 'Translate'}
                    </button>
                  )
                )}
              </article>
            ))
          )
        ) : annotations.length === 0 ? (
          <p className="empty">
            Use the pen, circle or arrow on a paused shot. Each drawing links
            back to its timestamp.
          </p>
        ) : (
          annotations.map((a) => (
            <article key={a.id} className="byline">
              <Icon name={a.annotationType} />
              {a.annotationType}
              <button
                className="time"
                onClick={() => onSeek(a.timestampMs / 1000)}
              >
                {formatTimestampMs(a.timestampMs)}
              </button>
              {isOwner && (
                <button
                  disabled={deletingAnnotationId === a.id}
                  onClick={() => onDeleteAnnotation(a.id).catch(() => {})}
                  aria-label="Remove drawing"
                >
                  <Icon name="close" />
                </button>
              )}
            </article>
          ))
        )}
      </div>
      <form onSubmit={submit} className="composer">
        <textarea
          aria-label="Review note"
          placeholder={'Add a note at ' + formatTimestampBadge(ms / 1000) + '…'}
          value={draft}
          rows={2}
          maxLength={2000}
          disabled={noteSavePending}
          onFocus={onFocus}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing)
              submit(e);
          }}
        />
        <div>
          <span className="time">{formatTimestampMs(ms)}</span>
          <button
            className="primary"
            disabled={!draft.trim() || noteSavePending}
          >
            {noteSavePending ? 'Saving…' : 'Add note'}
            <Icon name="send" size={15} />
          </button>
        </div>
      </form>
    </aside>
  );
}

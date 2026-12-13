import { useState } from 'react';
import ReviewNotesSidebar from './ReviewNotesSidebar.jsx';
import VideoReviewStage from './VideoReviewStage.jsx';
import { useAnnotationCanvas } from '../hooks/useAnnotationCanvas.js';
import { useReviewData } from '../hooks/useReviewData.js';
import { getOrCreateReviewSessionId } from '../lib/reviewSession.js';

export default function AnnotationPlayer({
  preview,
  sample = false,
  annotationBucketMs = 250,
  isOwner,
  openAiConfigured,
  remoteTranslation,
  ownerToken,
  shareId,
  videoUrl
}) {
  const [sessionId] = useState(() =>
    preview ? 'preview' : getOrCreateReviewSessionId()
  );
  const stored = useReviewData({ ownerToken, shareId, remoteTranslation });
  const r = preview || stored;
  const c = useAnnotationCanvas({
    annotationBucketMs,
    annotations: r.annotations,
    onPersistAnnotation: (annotation) =>
      r.persistAnnotation({ ...annotation, sessionId })
  });
  function pause() {
    c.videoRef.current?.pause();
  }
  function seek(time) {
    pause();
    c.seekVideo(time);
  }
  function submit(noteText, kind) {
    return r.persistNote({
      noteText,
      ...(preview ? { kind } : {}),
      sessionId,
      timestampSeconds: Number(
        (c.videoRef.current?.currentTime || 0).toFixed(3)
      )
    });
  }
  const last = r.annotations
    .filter((a) => a.sessionId === sessionId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const errors = [
    r.annotationsError,
    r.notesError,
    c.canvasError,
    r.annotationSaveError,
    r.annotationDeleteError,
    r.noteSaveError,
    r.noteTranslationError
  ].filter(Boolean);
  return (
    <>
      <div className="desk">
        <VideoReviewStage
          controller={c}
          onDuration={preview?.setDuration}
          videoUrl={videoUrl}
          notes={r.notes}
          annotations={r.annotations}
          sample={sample}
          undo={
            isOwner && last
              ? () => r.removeAnnotation(last.id).catch(() => {})
              : null
          }
        />
        <ReviewNotesSidebar
          annotations={r.annotations}
          currentTimestampMs={c.currentTimestampMs}
          deletingAnnotationId={r.deletingAnnotationId}
          isOwner={isOwner}
          noteSavePending={r.pendingNoteSaves > 0}
          notes={r.notes}
          notesLoading={r.notesLoading}
          onDeleteAnnotation={r.removeAnnotation}
          onFocus={pause}
          onSeek={seek}
          onSubmitNote={submit}
          onTranslate={r.translateReviewNote}
          openAiConfigured={openAiConfigured}
          translatingNoteId={r.translatingNoteId}
          preview={preview}
          onDeleteNote={r.deleteNote}
        />
      </div>
      {errors.map((e, i) => (
        <p role="alert" key={i}>
          {e}
        </p>
      ))}
      {!!r.pendingAnnotationSaves && (
        <small role="status">Saving drawing…</small>
      )}
    </>
  );
}

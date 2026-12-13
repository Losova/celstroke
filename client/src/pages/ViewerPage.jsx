import { useState, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import AnnotationPlayer from '../components/AnnotationPlayer.jsx';
import { Copy } from './HomePage.jsx';
import {
  deleteReview,
  fetchAnnotations,
  fetchNotes,
  fetchProject,
  updateProjectStatus
} from '../lib/api.js';
import { downloadProjectReport } from '../lib/report.js';

export default function ViewerPage({ config }) {
  const { shareId, ownerToken: old } = useParams(),
    { pathname, hash } = useLocation();
  const token = pathname.startsWith('/o/') ? old || hash.slice(1) : '';
  const [project, setProject] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let current = true;
    fetchProject(shareId, { ownerToken: token })
      .then((p) => {
        if (current) setProject(p);
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [shareId, token]);
  const owner = !!project?.isOwner;
  async function act(task) {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await task();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function status(value) {
    act(async () => {
      const updated = await updateProjectStatus(
        shareId,
        value,
        owner ? token : ''
      );
      setProject({ ...project, ...updated, isOwner: owner });
    });
  }
  function report() {
    act(async () => {
      const [notes, annotations] = await Promise.all([
        fetchNotes(shareId),
        fetchAnnotations(shareId)
      ]);
      downloadProjectReport({ notes, annotations, project });
    });
  }
  function remove() {
    if (
      window.confirm(
        'Delete this review, video, notes and drawings permanently? This cannot be undone. Exported copies and backups may remain.'
      )
    ) {
      act(async () => {
        await deleteReview(shareId, token);
        window.location.replace('/');
      });
    }
  }
  if (!project)
    return (
      <AppShell>
        <div className="setup">
          <h2>{error || 'Opening review…'}</h2>
          {error && (
            <Link className="btn" to="/">
              Go home
            </Link>
          )}
        </div>
      </AppShell>
    );
  return (
    <AppShell
      context={owner ? 'Owner workspace' : 'Client review'}
      actions={
        !project.expired && (
          <>
            <Copy value={project.shareUrl}>Copy review link</Copy>
            {owner && (
              <button disabled={busy} className="btn primary" onClick={report}>
                Export Report
              </button>
            )}
          </>
        )
      }
    >
      {error && <p role="alert">{error}</p>}
      {project.expired ? (
        <h1>Review expired</h1>
      ) : (
        <>
          <div className="heading">
            <div>
              <div className="kicker">
                <span
                  className="lamp"
                  style={{ background: project.brandAccent }}
                />
                {project.brandName || 'Review'} <i />
                {project.versionLabel || 'Version 1'} <i />
                {(project.status || 'in review').replaceAll('_', ' ')}
              </div>
              <h1>{project.title}</h1>
              <small>
                {[
                  project.clientName,
                  project.dueAt &&
                    'Due ' + new Date(project.dueAt).toLocaleString()
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </div>
            {!project.isLegacy && (
              <div className="actions">
                {project.status === 'final_delivered' ? (
                  owner && (
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() => status('in_review')}
                    >
                      Reopen
                    </button>
                  )
                ) : (
                  <>
                    <button
                      className="btn"
                      disabled={busy || project.status === 'changes_requested'}
                      onClick={() => status('changes_requested')}
                    >
                      Request changes
                    </button>
                    <button
                      className="btn"
                      disabled={busy || project.status === 'approved'}
                      onClick={() => status('approved')}
                    >
                      Approve
                    </button>
                    {owner && (
                      <button
                        className="btn"
                        disabled={busy}
                        onClick={() => status('final_delivered')}
                      >
                        Final delivery
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
          {token && !owner && (
            <p role="alert">
              This owner link is invalid. You have reviewer access only.
            </p>
          )}
          <AnnotationPlayer
            shareId={shareId}
            annotationBucketMs={config.annotationBucketMs}
            isOwner={owner}
            videoUrl={project.playbackUrl}
            ownerToken={owner ? token : ''}
            remoteTranslation={config.remoteTranslation}
            openAiConfigured={config.openAiConfigured}
          />
          <div className="hintrow">
            <span>
              Everyone with this link can read feedback and mark a decision.{' '}
              {config.remoteTranslation
                ? 'The owner may send notes to OpenAI for translation. '
                : ''}
              Contributing means agreeing to the{' '}
              <a href="/terms.html" target="_blank" rel="noreferrer">
                terms
              </a>
              .{' '}
              <a href="/privacy.html" target="_blank" rel="noreferrer">
                Privacy and deletion
              </a>
            </span>
          </div>
        </>
      )}
      {owner && (
        <button disabled={busy} className="danger" onClick={remove}>
          Delete review permanently
        </button>
      )}
    </AppShell>
  );
}

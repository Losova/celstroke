import { useEffect, useState, useRef } from 'react';
import { formatTimestampMs } from '../lib/time.js';
import Icon from './Icon.jsx';

export default function VideoReviewStage({
  controller: c,
  videoUrl,
  notes,
  annotations,
  undo,
  sample
}) {
  const { videoRef, activeTool, currentTimestampMs: ms, isPaused } = c;
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState('');
  const stage = useRef(null);
  function seek(time) {
    videoRef.current.pause();
    c.seekVideo(Math.max(0, Math.min(duration, time)));
  }
  function toggle() {
    const video = videoRef.current;
    if (!video.paused) return video.pause();
    c.setActiveTool('none');
    video.play().catch((e) => {
      if (e.name !== 'AbortError')
        setError('Playback failed. Try an H.264 MP4 or reopen the clip.');
    });
  }
  function step(dir) {
    seek(videoRef.current.currentTime + dir / 24);
  }
  useEffect(() => {
    function keyboard(e) {
      if (
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.target.closest('button,input,textarea,select,a,[contenteditable]')
      )
        return;
      if (e.code === 'Space') {
        e.preventDefault();
        toggle();
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        step(e.key === 'ArrowLeft' ? -1 : 1);
      }
      if (e.key === 'Escape') c.setActiveTool('none');
    }
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  });
  const progress = duration ? (100 * ms) / (duration * 1000) : 0;
  return (
    <section className="stage" ref={stage} aria-label="Video review">
      <div className="screen" ref={c.canvasContainerRef}>
        <video
          poster={sample ? import.meta.env.BASE_URL + "last-car.jpg" : undefined}
          ref={videoRef}
          src={videoUrl}
          playsInline
          preload="auto"
          onClick={toggle}
          aria-label="Review clip"
          onLoadedMetadata={(e) => {
            setDuration(e.target.duration);
            if (sample) e.target.currentTime = 3;
            c.syncTimeFromVideo();
          }}
          onError={() =>
            setError(
              'This clip could not be loaded. Check the link or try an H.264 MP4.'
            )
          }
          onPause={() => {
            c.setIsPaused(true);
            c.syncTimeFromVideo();
          }}
          onPlay={() => {
            setError('');
            c.setIsPaused(false);
            c.setActiveTool('none');
          }}
          onSeeked={() => c.syncTimeFromVideo()}
        />
        <div
          className="overlay"
          style={{
            pointerEvents: isPaused && activeTool !== 'none' ? 'auto' : 'none'
          }}
        >
          <canvas ref={c.canvasRef} />
        </div>
        {error && (
          <p className="videoError" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="transport">
        <div className="track" style={{ '--progress': progress + '%' }}>
          <input
            aria-label="Seek through video"
            type="range"
            min="0"
            max={duration || 1}
            step=".001"
            value={Math.min(ms / 1000, duration)}
            onChange={(e) => seek(+e.target.value)}
          />
          {duration > 0 &&
            [...notes, ...annotations].map((item) => {
              const time = item.timestampSeconds ?? item.timestampMs / 1000;
              return (
                <button
                  key={item.id}
                  className={item.payload ? 'pin drawing' : 'pin'}
                  title={
                    formatTimestampMs(time * 1000) +
                    ' · ' +
                    (item.noteText || item.annotationType)
                  }
                  aria-label={'Go to ' + formatTimestampMs(time * 1000)}
                  style={{ left: Math.min(100, (time / duration) * 100) + '%' }}
                  onClick={() => seek(time)}
                />
              );
            })}
        </div>
        <div className="controls">
          <button
            title="Back 1/24 second (←)"
            aria-label="Step back"
            onClick={() => step(-1)}
          >
            <Icon name="prev" />
          </button>
          <button
            className="play"
            aria-label={isPaused ? 'Play' : 'Pause'}
            title="Play or pause (Space)"
            onClick={toggle}
          >
            <Icon name={isPaused ? 'play' : 'pause'} size={20} />
          </button>
          <button
            title="Forward 1/24 second (→)"
            aria-label="Step forward"
            onClick={() => step(1)}
          >
            <Icon name="next" />
          </button>
          <span className="counter">
            {formatTimestampMs(ms)}{' '}
            <i>/ {formatTimestampMs(duration * 1000)}</i>
          </span>
          <select
            aria-label="Playback speed"
            value={rate}
            onChange={(e) => {
              setRate(+e.target.value);
              videoRef.current.playbackRate = +e.target.value;
            }}
          >
            {[0.25, 0.5, 0.75, 1, 1.5, 2].map((n) => (
              <option value={n} key={n}>
                {n}×
              </option>
            ))}
          </select>
          {!sample && (
            <button
              aria-label={muted ? 'Unmute' : 'Mute'}
              onClick={() => {
                videoRef.current.muted = !muted;
                setMuted(!muted);
              }}
            >
              <Icon name={muted ? 'mute' : 'sound'} />
            </button>
          )}
          <button
            aria-label="Full screen"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : (stage.current.requestFullscreen?.() ??
                  videoRef.current.webkitEnterFullscreen?.())
            }
          >
            <Icon name="expand" />
          </button>
        </div>
      </div>
      <div className="tools">
        {[
          ['none', 'View'],
          ['pen', 'Pen'],
          ['circle', 'Circle'],
          ['arrow', 'Arrow']
        ].map(([key, text]) => (
          <button
            key={key}
            aria-pressed={activeTool === key}
            onClick={() => {
              videoRef.current.pause();
              c.setActiveTool(activeTool === key ? 'none' : key);
            }}
          >
            <Icon name={key} />
            {text}
          </button>
        ))}
        {undo && (
          <button
            title="Undo your last drawing"
            aria-label="Undo last drawing"
            onClick={undo}
          >
            <Icon name="undo" />
          </button>
        )}
        <small>
          {activeTool === 'none'
            ? 'Select a tool to draw'
            : activeTool === 'circle'
              ? 'Drag from the center'
              : 'Drag on the frame'}
        </small>
      </div>
    </section>
  );
}

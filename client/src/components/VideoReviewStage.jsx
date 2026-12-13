import { useEffect, useState, useRef } from 'react';
import { formatTimestampMs } from '../lib/time.js';
import Icon from './Icon.jsx';

export default function VideoReviewStage({
  controller: c,
  videoUrl,
  notes,
  annotations,
  undo,
  sample,
  onDuration
}) {
  const { videoRef, activeTool, currentTimestampMs: ms, isPaused } = c;
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState('');
  const stage = useRef(null);
  const [fps, setFps] = useState(24);
  const [from, setFrom] = useState(0),
    [to, setTo] = useState(null);
  const [loop, setLoop] = useState(false);
  const end = to ?? duration;
  const [compare, setCompare] = useState(null),
    [wipe, setWipe] = useState(50);
  const second = useRef(null),
    picker = useRef(null);
  const [compareError, setCompareError] = useState('');
  function point(start) {
    const t = videoRef.current.currentTime;
    videoRef.current.pause();
    if (start) {
      if (t > duration - 0.05) return;
      setFrom(t);
      if (end <= t + 0.05) setTo(null);
    } else {
      if (t < 0.05) return;
      setTo(t);
      if (t <= from + 0.05) setFrom(0);
    }
    setLoop(false);
  }
  function restart() {
    const video = videoRef.current;
    if (video) {
      video.currentTime = from;
      video.play().catch(() => setError('Press play to resume.'));
    }
  }
  useEffect(() => {
    if (loop && !isPaused && ms >= end * 1000 && !videoRef.current.seeking)
      restart();
  }, [ms, loop, end, isPaused]);
  useEffect(
    () => () => {
      if (compare) URL.revokeObjectURL(compare.url);
    },
    [compare]
  );
  function syncComparison() {
    const other = second.current,
      main = videoRef.current;
    if (!main || !other || !other.readyState) return;
    const target = Math.min(main.currentTime, other.duration);
    if (Math.abs(other.currentTime - target) > (main.paused ? 0.001 : 0.075))
      other.currentTime = target;
    other.playbackRate = main.playbackRate;
    if (main.paused || main.currentTime >= other.duration) other.pause();
    else if (other.paused)
      other.play().catch((e) => {
        if (e.name !== 'AbortError')
          setCompareError('Comparison playback unavailable. Try another MP4.');
      });
  }
  useEffect(() => {
    syncComparison();
  }, [ms, isPaused, rate, compare]);
  function seek(time) {
    videoRef.current.pause();
    c.seekVideo(Math.max(0, Math.min(duration, time)));
  }
  function toggle() {
    const video = videoRef.current;
    if (!video.paused) return video.pause();
    c.setActiveTool('none');
    if (loop && (video.currentTime < from || video.currentTime >= end))
      video.currentTime = from;
    video.play().catch((e) => {
      if (e.name !== 'AbortError')
        setError('Playback failed. Try an H.264 MP4 or reopen the clip.');
    });
  }
  function step(dir) {
    seek(videoRef.current.currentTime + dir / fps);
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
      if (duration && e.code === 'KeyI') point(true);
      if (duration && e.code === 'KeyO') point(false);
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
          poster={
            sample ? import.meta.env.BASE_URL + 'last-car.jpg' : undefined
          }
          ref={videoRef}
          src={videoUrl}
          playsInline
          preload="auto"
          onClick={toggle}
          aria-label="Review clip"
          onLoadedMetadata={(e) => {
            setDuration(e.target.duration);
            onDuration?.(e.target.duration);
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
          onEnded={() => {
            if (loop) restart();
          }}
          onSeeked={() => c.syncTimeFromVideo()}
        />
        {compare && (
          <>
            <video
              className="cutB"
              ref={second}
              src={compare.url}
              muted
              playsInline
              preload="auto"
              aria-label="Comparison clip"
              onLoadedData={syncComparison}
              onError={() => {
                setCompareError('Cannot decode comparison. Try an H.264 MP4.');
                setCompare(null);
              }}
              style={{ clipPath: 'inset(0 0 0 ' + wipe + '%)' }}
            />
            <div className="wipeLine" style={{ left: wipe + '%' }} />
            <span className="cutLabel">A</span>
            <span className="cutLabel right">B</span>
          </>
        )}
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
      {compare && (
        <div className="wipeControl">
          <span>A</span>
          <input
            type="range"
            aria-label="Comparison split"
            min={0}
            max={100}
            value={wipe}
            onChange={(e) => setWipe(+e.target.value)}
          />
          <span title={compare.name}>B · {compare.name}</span>
        </div>
      )}
      {compareError && <p role="alert">{compareError}</p>}
      <div className="transport">
        <div className="track" style={{ '--progress': progress + '%' }}>
          {duration > 0 && (loop || to !== null || from > 0) && (
            <div
              className="loopRange"
              style={{
                left: (100 * from) / duration + '%',
                width: (100 * (end - from)) / duration + '%'
              }}
            />
          )}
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
            title={`Back 1/${fps} second (←)`}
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
            title={`Forward 1/${fps} second (→)`}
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
      <div className="loopStrip">
        <button
          disabled={!duration || ms > duration * 1000 - 50}
          onClick={() => point(true)}
          title="Set loop start (I)"
        >
          In <span>{formatTimestampMs(Math.round(from * 1000))}</span>
        </button>
        <button
          disabled={ms < 50}
          onClick={() => point(false)}
          title="Set loop end (O)"
        >
          Out <span>{formatTimestampMs(Math.round(end * 1000))}</span>
        </button>
        <button
          disabled={!duration}
          aria-pressed={loop}
          onClick={() => {
            if (!loop) {
              c.setActiveTool('none');
              restart();
            }
            setLoop(!loop);
          }}
        >
          <Icon name="reset" size={14} />
          {loop ? 'Loop on' : 'Loop'}
        </button>
        {(to !== null || from > 0) && (
          <button
            aria-label="Clear loop points"
            onClick={() => {
              setFrom(0);
              setTo(null);
              setLoop(false);
            }}
          >
            <Icon name="close" size={14} />
          </button>
        )}
        <select
          value={fps}
          aria-label="Frame step rate"
          onChange={(e) => setFps(Number(e.target.value))}
        >
          {[12, 24, 25, 30, 48, 50, 60].map((n) => (
            <option key={n} value={n}>
              {n} fps
            </option>
          ))}
        </select>
        <input
          hidden
          ref={picker}
          type="file"
          aria-label="Comparison MP4"
          accept="video/mp4"
          onChange={(e) => {
            const file = e.target.files[0];
            e.target.value = '';
            if (!file) return;
            if (!/\.mp4$/i.test(file.name)) {
              setCompareError('Choose an MP4 for comparison.');
              return;
            }
            setCompareError('');
            setCompare({ url: URL.createObjectURL(file), name: file.name });
            setWipe(50);
          }}
        />
        <button
          className="compare"
          aria-pressed={!!compare}
          title="Compare a local MP4 from the same start time"
          onClick={() => {
            videoRef.current.pause();
            setCompareError('');
            if (compare) setCompare(null);
            else picker.current.click();
          }}
        >
          {compare ? 'Close comparison' : 'Compare cuts'}
        </button>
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

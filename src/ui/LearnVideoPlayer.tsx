import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import {
  IconClose,
  IconMaximize,
  IconMinimize,
  IconPause,
  IconPlay,
  IconVolume,
  IconVolumeMute,
} from "./icons";

const RATES = [0.75, 1, 1.25, 1.5, 2] as const;

function formatClock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export type LearnVideoPlayerProps = {
  src: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
};

export function LearnVideoPlayer(props: LearnVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [controls, setControls] = useState(true);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const seekingRef = useRef(false);

  const bumpControls = useCallback(() => {
    setControls(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      const el = videoRef.current;
      if (el && !el.paused) setControls(false);
    }, 2800);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.muted = muted;
    video.playbackRate = rate;
  }, [volume, muted, rate]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onTime = () => {
      if (!seekingRef.current) setCurrent(video.currentTime);
    };
    const onMeta = () => {
      setDuration(video.duration || 0);
      setReady(true);
    };
    const onProgress = () => {
      try {
        if (video.buffered.length) {
          setBuffered(video.buffered.end(video.buffered.length - 1));
        }
      } catch { /* ignore */ }
    };
    const onError = () => setError("No se pudo cargar el vídeo. Comprueba la conexión o el archivo.");
    const onEnded = () => {
      setPlaying(false);
      setControls(true);
    };
    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("timeupdate", onTime);
    video.addEventListener("loadedmetadata", onMeta);
    video.addEventListener("durationchange", onMeta);
    video.addEventListener("progress", onProgress);
    video.addEventListener("error", onError);
    video.addEventListener("ended", onEnded);
    const tryPlay = video.play();
    if (tryPlay && typeof tryPlay.catch === "function") {
      tryPlay.catch(() => {
        setPlaying(false);
        setControls(true);
      });
    }
    bumpControls();
    return () => {
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("timeupdate", onTime);
      video.removeEventListener("loadedmetadata", onMeta);
      video.removeEventListener("durationchange", onMeta);
      video.removeEventListener("progress", onProgress);
      video.removeEventListener("error", onError);
      video.removeEventListener("ended", onEnded);
      video.pause();
      window.clearTimeout(hideTimer.current);
    };
  }, [props.src, bumpControls]);

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
    bumpControls();
  }, [bumpControls]);

  const seekTo = useCallback((ratio: number) => {
    const video = videoRef.current;
    if (!video || !video.duration) return;
    const next = Math.max(0, Math.min(1, ratio)) * video.duration;
    video.currentTime = next;
    setCurrent(next);
  }, []);

  const onSeekPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / Math.max(1, rect.width);
    seekTo(ratio);
  };

  const toggleFullscreen = useCallback(async () => {
    const shell = shellRef.current;
    if (!shell) return;
    try {
      if (!document.fullscreenElement) await shell.requestFullscreen();
      else await document.exitFullscreen();
    } catch { /* ignore */ }
    bumpControls();
  }, [bumpControls]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const video = videoRef.current;
      if (!video) return;
      if (event.key === "Escape") {
        if (document.fullscreenElement) {
          void document.exitFullscreen();
          return;
        }
        props.onClose();
        return;
      }
      if (event.key === " " || event.key === "k") {
        event.preventDefault();
        togglePlay();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        video.currentTime = Math.min(video.duration || 0, video.currentTime + 5);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        video.currentTime = Math.max(0, video.currentTime - 5);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setVolume((v) => Math.min(1, Math.round((v + 0.05) * 100) / 100));
        setMuted(false);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setVolume((v) => Math.max(0, Math.round((v - 0.05) * 100) / 100));
      } else if (event.key === "m") {
        setMuted((m) => !m);
      } else if (event.key === "f") {
        void toggleFullscreen();
      }
      bumpControls();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bumpControls, props.onClose, toggleFullscreen, togglePlay]);

  const progress = duration > 0 ? (current / duration) * 100 : 0;
  const bufferPct = duration > 0 ? (buffered / duration) * 100 : 0;

  return createPortal(
    <div className="learn-player-back" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) props.onClose(); }}>
      <div
        className={`learn-player-shell${controls || !playing ? " show-ui" : ""}${fullscreen ? " is-fs" : ""}`}
        ref={shellRef}
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        onMouseMove={bumpControls}
        onMouseLeave={() => { if (playing) setControls(false); }}
      >
        <header className="learn-player-top">
          <div className="learn-player-titles">
            <strong>{props.title}</strong>
            {props.subtitle ? <span>{props.subtitle}</span> : null}
          </div>
          <button className="learn-player-icon-btn" type="button" onClick={props.onClose} aria-label="Cerrar reproductor" title="Cerrar (Esc)">
            <IconClose size={18} />
          </button>
        </header>

        <div className="learn-player-stage" onClick={togglePlay} role="presentation">
          <video
            ref={videoRef}
            className="learn-player-video"
            src={props.src}
            playsInline
            preload="auto"
            onContextMenu={(e) => e.preventDefault()}
          />
          {!ready && !error && <div className="learn-player-loading">Cargando vídeo…</div>}
          {error && <div className="learn-player-error">{error}</div>}
          {!playing && ready && !error && (
            <button className="learn-player-big-play" type="button" onClick={(e) => { e.stopPropagation(); togglePlay(); }} aria-label="Reproducir">
              <IconPlay size={28} />
            </button>
          )}
        </div>

        <div className="learn-player-controls" onClick={(e) => e.stopPropagation()}>
          <div
            className="learn-player-seek"
            role="slider"
            aria-label="Posición"
            aria-valuemin={0}
            aria-valuemax={Math.floor(duration)}
            aria-valuenow={Math.floor(current)}
            tabIndex={0}
            onPointerDown={(e) => {
              seekingRef.current = true;
              onSeekPointer(e);
              const target = e.currentTarget;
              const move = (ev: PointerEvent) => {
                const rect = target.getBoundingClientRect();
                seekTo((ev.clientX - rect.left) / Math.max(1, rect.width));
              };
              const up = () => {
                seekingRef.current = false;
                window.removeEventListener("pointermove", move);
                window.removeEventListener("pointerup", up);
              };
              window.addEventListener("pointermove", move);
              window.addEventListener("pointerup", up);
            }}
          >
            <span className="learn-player-buffer" style={{ width: `${bufferPct}%` }} />
            <span className="learn-player-progress" style={{ width: `${progress}%` }} />
            <span className="learn-player-knob" style={{ left: `${progress}%` }} />
          </div>

          <div className="learn-player-bar">
            <div className="learn-player-left">
              <button className="learn-player-icon-btn" type="button" onClick={togglePlay} aria-label={playing ? "Pausar" : "Reproducir"}>
                {playing ? <IconPause size={18} /> : <IconPlay size={18} />}
              </button>
              <span className="learn-player-time">
                {formatClock(current)} <em>/</em> {formatClock(duration)}
              </span>
            </div>

            <div className="learn-player-right">
              <div className="learn-player-volume">
                <button
                  className="learn-player-icon-btn"
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted || volume === 0 ? "Activar sonido" : "Silenciar"}
                >
                  {muted || volume === 0 ? <IconVolumeMute size={17} /> : <IconVolume size={17} />}
                </button>
                <input
                  className="learn-player-vol-range"
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setVolume(next);
                    setMuted(next === 0);
                  }}
                  aria-label="Volumen"
                />
              </div>

              <label className="learn-player-rate">
                <span className="sr-only">Velocidad</span>
                <select
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  aria-label="Velocidad de reproducción"
                >
                  {RATES.map((value) => (
                    <option key={value} value={value}>{value}x</option>
                  ))}
                </select>
              </label>

              <button
                className="learn-player-icon-btn"
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={fullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
              >
                {fullscreen ? <IconMinimize size={17} /> : <IconMaximize size={17} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

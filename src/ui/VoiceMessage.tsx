import { useEffect, useMemo, useRef, useState } from "react";
import type { Attachment } from "../types";
import { IconPause, IconPlay } from "./icons";

export const VOICE_MAX_MS = 90_000;
const TARGET_RATE = 16000;

export function formatVoiceTime(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

export function isAudioFile(file: Attachment) {
  return file.mime.startsWith("audio/") || /\.(webm|ogg|mp3|wav|m4a)$/i.test(file.name);
}

function writeString(view: DataView, offset: number, value: string) {
  for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
}

/** Codifica PCM mono float32 (-1..1) a WAV 16-bit. */
export function encodeWav(samples: Float32Array, sampleRate: number) {
  const dataSize = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, "data");
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i] || 0));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

function downsample(buffer: Float32Array, fromRate: number, toRate: number) {
  if (fromRate === toRate) return buffer;
  const ratio = fromRate / toRate;
  const length = Math.max(1, Math.round(buffer.length / ratio));
  const result = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(buffer.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j += 1) {
      sum += buffer[j] || 0;
      count += 1;
    }
    result[i] = count ? sum / count : buffer[start] || 0;
  }
  return result;
}

function mergeFloat32(chunks: Float32Array[]) {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function rmsOf(samples: Float32Array) {
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i] || 0;
    sum += v * v;
  }
  return Math.sqrt(sum / samples.length);
}

function blobToAttachment(blob: Blob, name: string): Promise<Attachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer el audio"));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      if (!dataUrl.startsWith("data:audio/")) {
        reject(new Error("Formato de audio inválido"));
        return;
      }
      resolve({
        id: `voz-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name,
        mime: blob.type || "audio/wav",
        dataUrl,
      });
    };
    reader.readAsDataURL(blob);
  });
}

type Phase = "idle" | "recording" | "review" | "error";

export function VoiceRecorder(props: { onCancel: () => void; onSend: (file: Attachment) => void }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [heard, setHeard] = useState(false);
  const [levels, setLevels] = useState<number[]>(() => Array.from({ length: 28 }, () => 0.16));
  const [peakRms, setPeakRms] = useState(0);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const chunksRef = useRef<Float32Array[]>([]);
  const sampleRateRef = useRef(TARGET_RATE);
  const blobRef = useRef<Blob | null>(null);
  const previewUrlRef = useRef("");
  const startedAt = useRef(0);
  const timerRef = useRef(0);
  const peakRef = useRef(0);
  const startingRef = useRef(false);

  const teardown = () => {
    window.clearInterval(timerRef.current);
    try { processorRef.current?.disconnect(); } catch { /* ignore */ }
    try { sourceRef.current?.disconnect(); } catch { /* ignore */ }
    processorRef.current = null;
    sourceRef.current = null;
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => undefined);
      ctxRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => {
      try { track.stop(); } catch { /* ignore */ }
    });
    streamRef.current = null;
  };

  useEffect(() => () => {
    teardown();
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  const stop = () => {
    window.clearInterval(timerRef.current);
    const inputRate = sampleRateRef.current || TARGET_RATE;
    const merged = mergeFloat32(chunksRef.current);
    teardown();

    if (merged.length < inputRate * 0.25) {
      setPhase("error");
      setError("Grabación demasiado corta. Habla al menos medio segundo.");
      return;
    }

    const pcm = downsample(merged, inputRate, TARGET_RATE);
    const level = rmsOf(pcm);
    if (level < 0.008 && peakRef.current < 0.012) {
      setPhase("error");
      setError("No se detectó voz. Revisa el micrófono en Windows (Configuración → Privacidad → Micrófono) y que Finext Community tenga permiso.");
      return;
    }

    const blob = encodeWav(pcm, TARGET_RATE);
    blobRef.current = blob;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = URL.createObjectURL(blob);
    previewUrlRef.current = url;
    setPreviewUrl(url);
    setPeakRms(Math.max(level, peakRef.current));
    setPhase("review");
  };

  const start = async () => {
    if (startingRef.current) return;
    startingRef.current = true;
    setError("");
    setHeard(false);
    peakRef.current = 0;
    setPeakRms(0);
    chunksRef.current = [];
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Este equipo no permite capturar el micrófono.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      const track = stream.getAudioTracks()[0];
      if (!track || track.readyState !== "live") {
        stream.getTracks().forEach((item) => item.stop());
        throw new Error("El micrófono no está activo.");
      }
      try { track.enabled = true; } catch { /* ignore */ }
      streamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      ctxRef.current = ctx;
      if (ctx.state === "suspended") await ctx.resume();
      sampleRateRef.current = ctx.sampleRate || TARGET_RATE;

      const source = ctx.createMediaStreamSource(stream);
      sourceRef.current = source;
      // bufferSize 4096: compatible y estable en Electron/Chromium
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      processor.onaudioprocess = (event) => {
        const input = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(input.length);
        copy.set(input);
        chunksRef.current.push(copy);
        const level = rmsOf(copy);
        if (level > peakRef.current) peakRef.current = level;
        if (level > 0.02) setHeard(true);
        const step = Math.max(1, Math.floor(copy.length / 28));
        const nextLevels = Array.from({ length: 28 }, (_, index) => {
          const sample = copy[index * step] || 0;
          return Math.max(0.12, Math.min(1, Math.abs(sample) * 3.5));
        });
        setLevels(nextLevels);
      };

      const mute = ctx.createGain();
      mute.gain.value = 0;
      source.connect(processor);
      processor.connect(mute);
      mute.connect(ctx.destination);

      startedAt.current = Date.now();
      setElapsed(0);
      setPhase("recording");
      timerRef.current = window.setInterval(() => {
        const ms = Date.now() - startedAt.current;
        setElapsed(ms);
        if (ms >= VOICE_MAX_MS) stop();
      }, 200);
    } catch (err) {
      teardown();
      setPhase("error");
      const name = err && typeof err === "object" && "name" in err ? String((err as { name: string }).name) : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
        setError("Micrófono bloqueado. En Windows: Configuración → Privacidad → Micrófono → permite el acceso a las apps de escritorio, y reinicia Finext Community.");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setError("No hay micrófono conectado o habilitado.");
      } else {
        setError(err instanceof Error ? err.message : "No se pudo iniciar la grabación");
      }
    } finally {
      startingRef.current = false;
    }
  };

  const reset = () => {
    teardown();
    blobRef.current = null;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = "";
    setPreviewUrl("");
    setElapsed(0);
    setError("");
    setHeard(false);
    setPeakRms(0);
    setPhase("idle");
  };

  const send = async () => {
    const blob = blobRef.current;
    if (!blob || blob.size < 1000) {
      setPhase("error");
      setError("No hay audio para enviar.");
      return;
    }
    if (blob.size > 3_200_000) {
      setPhase("error");
      setError("El audio es demasiado largo. Graba menos de 90 segundos.");
      return;
    }
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const file = await blobToAttachment(blob, `mensaje-voz-${stamp}.wav`);
      props.onSend(file);
    } catch (err) {
      setPhase("error");
      setError(err instanceof Error ? err.message : "No se pudo preparar el audio");
    }
  };

  return (
    <div className="voice-recorder" role="dialog" aria-label="Mensaje de voz">
      <div className="voice-recorder-head">
        <strong>Mensaje de voz</strong>
        <span className="meta">/vm · WAV · máx. 90 s</span>
      </div>
      <div className={`voice-wave ${phase === "recording" ? "live" : ""}`} aria-hidden>
        {levels.map((level, index) => (
          <i key={index} style={{ height: `${12 + level * 28}px` }} />
        ))}
      </div>
      <div className="voice-recorder-meta">
        {phase === "recording" && (
          <span className={heard ? "voice-live" : "voice-warn"}>
            {heard ? `Grabando · ${formatVoiceTime(elapsed)}` : `Grabando · ${formatVoiceTime(elapsed)} · habla más cerca del micrófono`}
          </span>
        )}
        {phase === "review" && (
          <span>Listo · {formatVoiceTime(elapsed)} · {Math.max(1, Math.round((blobRef.current?.size || 0) / 1024))} KB · nivel {(peakRms * 100).toFixed(0)}%</span>
        )}
        {phase === "idle" && <span>Pulsa grabar y habla cerca del micrófono</span>}
        {(phase === "error" || (error && phase !== "recording")) && <span className="voice-error">{error || "Error de micrófono"}</span>}
      </div>
      {phase === "review" && previewUrl && (
        <audio className="voice-preview-audio" src={previewUrl} controls preload="auto" />
      )}
      <div className="voice-recorder-actions">
        <button className="ghost-btn" type="button" onClick={props.onCancel}>Cancelar</button>
        {phase !== "recording" && phase !== "review" && (
          <button className="primary-btn voice-record-btn" type="button" onClick={() => void start()}>Grabar mensaje</button>
        )}
        {phase === "recording" && (
          <button className="primary-btn voice-stop-btn" type="button" onClick={stop}>Detener</button>
        )}
        {phase === "review" && (
          <>
            <button className="ghost-btn" type="button" onClick={reset}>Volver a grabar</button>
            <button className="primary-btn" type="button" onClick={() => void send()}>Enviar voz</button>
          </>
        )}
      </div>
    </div>
  );
}

export function VoicePlayer({ file }: { file: Attachment }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const bars = useMemo(() => {
    let seed = 0;
    for (const ch of file.id + file.name) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    return Array.from({ length: 32 }, (_, index) => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const wave = 0.25 + ((seed % 100) / 100) * 0.75;
      const envelope = 0.45 + 0.55 * Math.sin((index / 32) * Math.PI);
      return Math.max(0.15, Math.min(1, wave * envelope));
    });
  }, [file.id, file.name]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setCurrent(audio.currentTime * 1000);
    const onMeta = () => setDuration((Number.isFinite(audio.duration) ? audio.duration : 0) * 1000);
    const onEnd = () => setPlaying(false);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("durationchange", onMeta);
    audio.addEventListener("ended", onEnd);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("durationchange", onMeta);
      audio.removeEventListener("ended", onEnd);
    };
  }, [file.dataUrl]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else {
      audio.pause();
      setPlaying(false);
    }
  };

  const progress = duration > 0 ? Math.min(1, current / duration) : 0;
  const activeBars = Math.floor(progress * bars.length);

  return (
    <div className="voice-player">
      <audio ref={audioRef} src={file.dataUrl} preload="metadata" />
      <button type="button" className="voice-play" onClick={toggle} aria-label={playing ? "Pausar" : "Reproducir"}>
        {playing ? <IconPause size={14} /> : <IconPlay size={14} />}
      </button>
      <div className="voice-player-wave" aria-hidden>
        {bars.map((level, index) => (
          <i key={index} className={index <= activeBars ? "on" : ""} style={{ height: `${10 + level * 22}px` }} />
        ))}
      </div>
      <span className="voice-player-time">{formatVoiceTime(playing || current > 0 ? current : duration || 0)}</span>
    </div>
  );
}

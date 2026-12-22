import { useEffect, useState } from "react";
import * as pdfjs from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { Attachment } from "../types";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

const thumbCache = new Map<string, string>();
const inflight = new Map<string, Promise<string | null>>();

function isImage(file: { mime: string; name: string }) {
  return file.mime.startsWith("image/") || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(file.name);
}

function isPdf(file: { mime: string; name: string }) {
  return /pdf/i.test(file.mime) || /\.pdf$/i.test(file.name);
}

function isText(file: { mime: string; name: string }) {
  return (
    file.mime.startsWith("text/")
    || /markdown|json|xml/i.test(file.mime)
    || /\.(md|txt|csv|json|log|xml|html?|css|js|ts|tsx|jsx)$/i.test(file.name)
  );
}

function isVideo(file: { mime: string; name: string }) {
  return file.mime.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
}

function cacheKey(file: { id?: string; name: string; dataUrl: string }) {
  return `${file.id || file.name}|${file.dataUrl.length}|${file.dataUrl.slice(0, 64)}|${file.dataUrl.slice(-32)}`;
}

function dataUrlToUint8(dataUrl: string) {
  const match = /^data:([^;,]+)?(?:;charset=[^;,]+)?(;base64)?,(.*)$/i.exec(dataUrl);
  if (!match) return null;
  const base64 = Boolean(match[2]);
  const payload = match[3] || "";
  if (!base64) {
    const text = decodeURIComponent(payload);
    return new TextEncoder().encode(text);
  }
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function decodeTextPreview(dataUrl: string, max = 420) {
  try {
    const match = /^data:([^;,]+)?(?:;charset=[^;,]+)?(;base64)?,(.*)$/i.exec(dataUrl);
    if (!match) return "";
    const base64 = Boolean(match[2]);
    const payload = match[3] || "";
    const raw = base64
      ? new TextDecoder("utf-8", { fatal: false }).decode(Uint8Array.from(atob(payload), (ch) => ch.charCodeAt(0)))
      : decodeURIComponent(payload);
    return raw.replace(/\r/g, "").slice(0, max);
  } catch {
    return "";
  }
}

async function renderPdfThumb(dataUrl: string, width = 360): Promise<string | null> {
  const bytes = dataUrlToUint8(dataUrl);
  if (!bytes?.length) return null;
  const loading = pdfjs.getDocument({ data: bytes.slice() });
  const pdf = await loading.promise;
  try {
    const page = await pdf.getPage(1);
    const unscaled = page.getViewport({ scale: 1 });
    const scale = width / Math.max(unscaled.width, 1);
    const viewport = page.getViewport({ scale: Math.min(Math.max(scale, 0.35), 2.2) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const task = page.render({ canvasContext: ctx, viewport });
    await task.promise;
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    await pdf.destroy().catch(() => undefined);
  }
}

function renderTextThumb(dataUrl: string, fileName: string): string | null {
  const text = decodeTextPreview(dataUrl);
  if (!text.trim()) return null;
  const canvas = document.createElement("canvas");
  canvas.width = 360;
  canvas.height = 280;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#e8eaed";
  ctx.fillRect(0, 0, canvas.width, 34);
  ctx.fillStyle = "#1d1c1d";
  ctx.font = "700 13px Lato, Segoe UI, sans-serif";
  ctx.fillText(fileName.slice(0, 42), 12, 22);
  ctx.fillStyle = "#3f3f46";
  ctx.font = "12px Consolas, ui-monospace, monospace";
  const lines = text.split("\n").slice(0, 14);
  let y = 56;
  for (const line of lines) {
    ctx.fillText(line.slice(0, 48), 12, y);
    y += 15;
  }
  return canvas.toDataURL("image/jpeg", 0.86);
}

function renderVideoThumb(dataUrl: string): Promise<string | null> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    let settled = false;
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      video.removeAttribute("src");
      video.load();
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(null), 5000);
    video.onloadeddata = () => {
      try {
        video.currentTime = Math.min(0.2, (video.duration || 1) * 0.05);
      } catch {
        finish(null);
      }
    };
    video.onseeked = () => {
      try {
        const canvas = document.createElement("canvas");
        const w = video.videoWidth || 320;
        const h = video.videoHeight || 180;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return finish(null);
        ctx.drawImage(video, 0, 0, w, h);
        window.clearTimeout(timer);
        finish(canvas.toDataURL("image/jpeg", 0.82));
      } catch {
        window.clearTimeout(timer);
        finish(null);
      }
    };
    video.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
    video.src = dataUrl;
  });
}

export async function buildFileThumbnail(file: { id?: string; name: string; mime: string; dataUrl: string }): Promise<string | null> {
  if (!file.dataUrl) return null;
  if (isImage(file)) return file.dataUrl;
  const key = cacheKey(file);
  const cached = thumbCache.get(key);
  if (cached) return cached;
  const pending = inflight.get(key);
  if (pending) return pending;

  const work = (async () => {
    try {
      let thumb: string | null = null;
      if (isPdf(file)) thumb = await renderPdfThumb(file.dataUrl);
      else if (isText(file)) thumb = renderTextThumb(file.dataUrl, file.name);
      else if (isVideo(file)) thumb = await renderVideoThumb(file.dataUrl);
      if (thumb) thumbCache.set(key, thumb);
      return thumb;
    } catch {
      return null;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, work);
  return work;
}

function extLabel(name: string) {
  return (name.split(".").pop() || "FILE").slice(0, 5).toUpperCase();
}

export function FileThumb({
  file,
  className = "",
  alt,
}: {
  file: Pick<Attachment, "name" | "mime" | "dataUrl"> & { id?: string };
  className?: string;
  alt?: string;
}) {
  const [thumb, setThumb] = useState<string | null>(() => {
    if (isImage(file)) return file.dataUrl;
    return thumbCache.get(cacheKey(file)) || null;
  });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    if (isImage(file)) {
      setThumb(file.dataUrl);
      setFailed(false);
      return;
    }
    const cached = thumbCache.get(cacheKey(file));
    if (cached) {
      setThumb(cached);
      setFailed(false);
      return;
    }
    setThumb(null);
    setFailed(false);
    void buildFileThumbnail(file).then((next) => {
      if (!alive) return;
      if (next) setThumb(next);
      else setFailed(true);
    });
    return () => { alive = false; };
  }, [file.id, file.name, file.mime, file.dataUrl]);

  if (thumb) {
    return (
      <span className={`file-thumb-real ${className}`.trim()}>
        <img src={thumb} alt={alt || file.name} draggable={false} />
        {isPdf(file) && <span className="file-thumb-badge">PDF</span>}
      </span>
    );
  }

  return (
    <span className={`file-thumb-fallback ${failed ? "is-failed" : "is-loading"} ${className}`.trim()} aria-hidden>
      <span className="file-thumb-fallback-ext">{extLabel(file.name)}</span>
      <span className="file-thumb-fallback-name">{file.name}</span>
    </span>
  );
}

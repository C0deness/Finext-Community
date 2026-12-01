import { useEffect, useMemo, useState } from "react";
import type { Attachment } from "../types";
import { IconClose } from "./icons";

function decodeDataUrl(dataUrl: string) {
  try {
    const match = /^data:([^;,]+)?(?:;charset=[^;,]+)?(;base64)?,(.*)$/i.exec(dataUrl);
    if (!match) return "";
    const base64 = Boolean(match[2]);
    const payload = match[3] || "";
    if (base64) {
      const binary = atob(payload);
      const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
      return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    }
    return decodeURIComponent(payload);
  } catch {
    return "";
  }
}

function isImage(file: Attachment) {
  return file.mime.startsWith("image/") || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(file.name);
}

function isText(file: Attachment) {
  return (
    file.mime.startsWith("text/")
    || file.mime.includes("markdown")
    || file.mime.includes("json")
    || /\.(md|txt|csv|json|log|xml|html?|css|js|ts|tsx|jsx)$/i.test(file.name)
  );
}

function isPdf(file: Attachment) {
  return file.mime.includes("pdf") || /\.pdf$/i.test(file.name);
}

function downloadAttachment(file: Attachment) {
  const anchor = document.createElement("a");
  anchor.href = file.dataUrl;
  anchor.download = file.name;
  anchor.click();
}

export function FilePreviewModal({ file, onClose }: { file: Attachment | null; onClose: () => void }) {
  const text = useMemo(() => (file && isText(file) ? decodeDataUrl(file.dataUrl) : ""), [file]);

  useEffect(() => {
    if (!file) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [file, onClose]);

  if (!file) return null;

  return (
    <div className="modal-back file-preview-back" onMouseDown={onClose}>
      <div className="modal file-preview-modal" onMouseDown={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label={file.name}>
        <header className="file-preview-head">
          <div>
            <h2>{file.name}</h2>
            <p className="modal-lead">{file.mime || "archivo"} · doble clic abre la vista previa</p>
          </div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Cerrar"><IconClose size={16} /></button>
        </header>

        <div className="file-preview-body">
          {isImage(file) && <img src={file.dataUrl} alt={file.name} />}
          {isText(file) && (
            <pre className={/\.md$/i.test(file.name) || file.mime.includes("markdown") ? "file-preview-text md" : "file-preview-text"}>
              {text || "(archivo vacío)"}
            </pre>
          )}
          {isPdf(file) && (
            <iframe className="file-preview-frame" title={file.name} src={file.dataUrl} />
          )}
          {!isImage(file) && !isText(file) && !isPdf(file) && (
            <div className="rail-empty" style={{ maxWidth: "100%" }}>
              <strong>Sin vista previa nativa</strong>
              <p>Este tipo de archivo no se puede previsualizar aquí. Descárgalo para abrirlo en tu equipo.</p>
            </div>
          )}
        </div>

        <div className="modal-actions">
          <button className="ghost-btn" type="button" onClick={onClose}>Cerrar</button>
          <button className="primary-btn" type="button" onClick={() => downloadAttachment(file)}>Descargar</button>
        </div>
      </div>
    </div>
  );
}

export function useFilePreview() {
  const [file, setFile] = useState<Attachment | null>(null);
  return {
    file,
    openPreview: (next: Attachment) => setFile(next),
    closePreview: () => setFile(null),
    previewModal: <FilePreviewModal file={file} onClose={() => setFile(null)} />,
  };
}

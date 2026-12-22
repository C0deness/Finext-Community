import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { Attachment, CommunityState, SignDocument, SignSigner, User } from "../types";
import { FileThumb } from "./FileThumb";
import {
  IconCheck,
  IconClose,
  IconDeny,
  IconEye,
  IconFiles,
  IconPlus,
  IconSearch,
  IconSign,
  IconTrash,
  IconUpload,
  IconUser,
  IconWait,
} from "./icons";

type Props = {
  state: CommunityState;
  me: User;
  channelId: string | null;
  focusDocId?: string | null;
  onFocusConsumed?: () => void;
  onCreate: (payload: {
    title: string;
    channelId: string | null;
    fileName: string;
    mime: string;
    dataUrl: string;
    note: string;
    messageId: string | null;
    signers: { userId?: string; email: string; name: string }[];
  }) => void;
  onSign: (id: string, signerId: string, signatureDataUrl: string) => void;
  onDecline: (id: string, signerId: string) => void;
  onCancel: (id: string) => void;
  onDelete: (id: string) => void;
  onToast: (text: string) => void;
  onOpenChannel?: (id: string) => void;
};

type Filter = "mine" | "pending" | "sent" | "completed" | "all";

const FILTERS: { id: Filter; label: string; icon: ReactNode }[] = [
  { id: "mine", label: "Míos", icon: <IconUser size={14} /> },
  { id: "pending", label: "Por firmar", icon: <IconWait size={14} /> },
  { id: "sent", label: "Enviados", icon: <IconUpload size={14} /> },
  { id: "completed", label: "Completados", icon: <IconCheck size={14} /> },
  { id: "all", label: "Todos", icon: <IconFiles size={14} /> },
];

function statusLabel(status: SignDocument["status"]) {
  if (status === "sent") return "Enviado";
  if (status === "completed") return "Completado";
  if (status === "cancelled") return "Cancelado";
  return "Borrador";
}

function mySigner(doc: SignDocument, me: User) {
  const email = String(me.email || "").toLowerCase();
  return (doc.signers || []).find((item) => item.userId === me.id || (email && item.email === email)) || null;
}

function progressOf(doc: SignDocument) {
  const total = doc.signers.length || 1;
  const done = doc.signers.filter((item) => item.status === "signed").length;
  return { done, total };
}

function formatRelative(ts: number) {
  const diff = Date.now() - ts;
  if (diff < 60_000) return "ahora";
  if (diff < 3_600_000) return `hace ${Math.floor(diff / 60_000)} min`;
  if (diff < 86_400_000) return `hace ${Math.floor(diff / 3_600_000)} h`;
  if (diff < 7 * 86_400_000) return `hace ${Math.floor(diff / 86_400_000)} d`;
  return new Date(ts).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}

function hashHue(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h % 360;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] || ""}${parts[1]![0] || ""}`.toUpperCase();
}

function isPdf(doc: { mime: string; fileName: string }) {
  return /pdf/i.test(doc.mime) || /\.pdf$/i.test(doc.fileName);
}

async function readFile(file: File): Promise<Attachment> {
  if (file.size > 4_000_000) throw new Error("El archivo supera 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const mime = file.type || (/\.pdf$/i.test(file.name) ? "application/pdf" : "application/octet-stream");
  return {
    id: `sign-file-${Date.now()}`,
    name: file.name,
    mime,
    dataUrl: `data:${mime};base64,${btoa(binary)}`,
  };
}

function DocPreview({ doc }: { doc: { title: string; mime: string; fileName: string; dataUrl: string } }) {
  if (isPdf(doc)) return <iframe title={doc.title} src={doc.dataUrl} />;
  return <img src={doc.dataUrl} alt={doc.title} />;
}

function SignaturePad({ onChange }: { onChange: (dataUrl: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1d1c1d";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
  }, []);

  const point = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const emit = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onChange(canvas.toDataURL("image/png"));
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    onChange("");
  };

  return (
    <div className="sign-pad">
      <div className="sign-pad-label">
        <span>Tu firma manuscrita</span>
        <button className="vault-icon-btn" type="button" onClick={clear}>Limpiar</button>
      </div>
      <canvas
        ref={canvasRef}
        className="sign-pad-canvas"
        onPointerDown={(event) => {
          drawing.current = true;
          last.current = point(event);
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!drawing.current || !last.current) return;
          const ctx = canvasRef.current?.getContext("2d");
          if (!ctx) return;
          const next = point(event);
          ctx.beginPath();
          ctx.moveTo(last.current.x, last.current.y);
          ctx.lineTo(next.x, next.y);
          ctx.stroke();
          last.current = next;
        }}
        onPointerUp={() => {
          drawing.current = false;
          last.current = null;
          emit();
        }}
        onPointerLeave={() => {
          drawing.current = false;
          last.current = null;
        }}
      />
      <p className="meta">Firma con el ratón o el dedo. Se guarda con tu usuario Finext y la hora actual.</p>
    </div>
  );
}

export function SignPanel(props: Props) {
  const docs = props.state.signatures || [];
  const [filter, setFilter] = useState<Filter>("mine");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [signDoc, setSignDoc] = useState<SignDocument | null>(null);
  const [signature, setSignature] = useState("");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<Attachment | null>(null);
  const [pickedMessageId, setPickedMessageId] = useState<string | null>(null);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = props.focusDocId;
    if (!id) return;
    const doc = docs.find((item) => item.id === id);
    if (!doc) {
      props.onFocusConsumed?.();
      return;
    }
    setSelectedId(doc.id);
    setFilter("pending");
    const signer = mySigner(doc, props.me);
    if (doc.status === "sent" && signer?.status === "pending") {
      setSignDoc(doc);
      setSignature("");
    }
    props.onFocusConsumed?.();
  }, [props.focusDocId, docs, props.me]);

  const channelFiles = useMemo(() => {
    if (!props.channelId) return [] as { messageId: string; file: Attachment }[];
    return props.state.messages
      .filter((message) => message.channelId === props.channelId && !message.deleted)
      .flatMap((message) => (message.attachments || [])
        .filter((item) => /pdf|image\//i.test(item.mime) || /\.(pdf|png|jpe?g)$/i.test(item.name))
        .map((item) => ({ messageId: message.id, file: item })))
      .slice(0, 40);
  }, [props.state.messages, props.channelId]);

  const people = useMemo(
    () => props.state.users.filter((user) => user.role !== "system" && user.id !== props.me.id),
    [props.state.users, props.me.id],
  );

  const counts = useMemo(() => {
    const map: Record<Filter, number> = { mine: 0, pending: 0, sent: 0, completed: 0, all: docs.length };
    for (const doc of docs) {
      const mine = doc.createdBy === props.me.id || Boolean(mySigner(doc, props.me));
      const signer = mySigner(doc, props.me);
      if (mine) map.mine += 1;
      if (signer && signer.status === "pending" && doc.status === "sent") map.pending += 1;
      if (doc.status === "sent" && doc.createdBy === props.me.id) map.sent += 1;
      if (doc.status === "completed") map.completed += 1;
    }
    return map;
  }, [docs, props.me]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs
      .filter((doc) => {
        const mine = doc.createdBy === props.me.id || Boolean(mySigner(doc, props.me));
        if (filter === "mine") return mine;
        if (filter === "pending") {
          const signer = mySigner(doc, props.me);
          return Boolean(signer && signer.status === "pending" && doc.status === "sent");
        }
        if (filter === "sent") return doc.status === "sent" && doc.createdBy === props.me.id;
        if (filter === "completed") return doc.status === "completed";
        return true;
      })
      .filter((doc) => {
        if (!q) return true;
        return `${doc.title} ${doc.fileName} ${doc.id} ${doc.signers.map((item) => item.name).join(" ")}`.toLowerCase().includes(q);
      })
      .slice()
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [docs, filter, query, props.me]);

  useEffect(() => {
    if (selectedId && !visible.some((item) => item.id === selectedId)) {
      setSelectedId(visible[0]?.id || null);
    }
  }, [visible, selectedId]);

  const selected = visible.find((item) => item.id === selectedId) || null;
  const selectedSigner = selected ? mySigner(selected, props.me) : null;
  const canSign = Boolean(selectedSigner && selectedSigner.status === "pending" && selected?.status === "sent");
  const selectedProg = selected ? progressOf(selected) : null;

  const resetCreate = () => {
    setCreateOpen(false);
    setTitle("");
    setNote("");
    setFile(null);
    setPickedMessageId(null);
    setSelectedUsers([]);
    setError("");
    setBusy(false);
  };

  const submitCreate = () => {
    if (!file) {
      setError("Elige un PDF o imagen para firmar.");
      return;
    }
    if (!selectedUsers.length) {
      setError("Selecciona al menos un firmante del equipo.");
      return;
    }
    const signers = selectedUsers.map((id) => {
      const user = props.state.users.find((item) => item.id === id)!;
      return { userId: user.id, email: String(user.email || "").toLowerCase(), name: user.name };
    }).filter((item) => item.email || item.userId);
    if (!signers.length) {
      setError("Los firmantes necesitan correo Finext.");
      return;
    }
    setBusy(true);
    props.onCreate({
      title: title.trim() || file.name,
      channelId: null,
      fileName: file.name,
      mime: file.mime,
      dataUrl: file.dataUrl,
      note: note.trim(),
      messageId: pickedMessageId,
      signers,
    });
    resetCreate();
    props.onToast("Solicitud privada enviada a los firmantes");
  };

  const submitSign = () => {
    if (!signDoc || !signature) {
      setError("Dibuja tu firma antes de confirmar.");
      return;
    }
    const signer = mySigner(signDoc, props.me);
    if (!signer) {
      setError("No estás entre los firmantes de este documento.");
      return;
    }
    props.onSign(signDoc.id, signer.id, signature);
    setSignDoc(null);
    setSignature("");
    setError("");
    props.onToast("Documento firmado");
  };

  return (
    <section className="panel sign-panel">
      <header className="vault-top">
        <div className="vault-top-brand">
          <span className="vault-mark" aria-hidden><IconSign size={20} /></span>
          <div>
            <h2>Firmas</h2>
            <p>{counts.pending} por firmar · {counts.completed} completados · privado entre firmantes</p>
          </div>
        </div>
        <div className="vault-top-actions">
          <button className="primary-btn" type="button" onClick={() => setCreateOpen(true)}>
            <IconPlus size={15} /> Nueva solicitud
          </button>
        </div>
      </header>

      <div className="vault-workspace sign-workspace">
        <aside className="vault-nav">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`vault-nav-item${filter === item.id ? " active" : ""}`}
              onClick={() => setFilter(item.id)}
            >
              <span className="vault-nav-ico" style={{ background: "var(--primary-soft)", color: "var(--primary)" }}>{item.icon}</span>
              <span className="vault-nav-label">{item.label}</span>
              <span className="vault-nav-count">{counts[item.id]}</span>
            </button>
          ))}
        </aside>

        <div className="vault-main">
          <div className="vault-searchbar">
            <span className="vault-search-ico" aria-hidden><IconSearch size={16} /></span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar título, archivo, firmante o ID…"
            />
            {query ? (
              <button type="button" className="vault-icon-btn" onClick={() => setQuery("")}>Limpiar</button>
            ) : null}
          </div>

          <div className="vault-split">
            <div className="vault-list">
              {!visible.length ? (
                <div className="vault-empty">
                  <IconFiles size={28} />
                  <strong>Sin documentos</strong>
                  <p>{query || filter !== "mine" ? "Prueba otro filtro o búsqueda." : "Envía un PDF a firmar al equipo."}</p>
                  <button className="primary-btn" type="button" onClick={() => setCreateOpen(true)}>Nueva solicitud</button>
                </div>
              ) : (
                visible.map((doc) => {
                  const prog = progressOf(doc);
                  const active = doc.id === selectedId;
                  const signer = mySigner(doc, props.me);
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      className={`vault-row${active ? " active" : ""}`}
                      onClick={() => setSelectedId(doc.id)}
                    >
                      <span className="vault-row-av sign-doc-thumb">
                        <FileThumb file={{ id: doc.id, name: doc.fileName, mime: doc.mime, dataUrl: doc.dataUrl }} />
                      </span>
                      <span className="vault-row-body">
                        <strong>{doc.title}</strong>
                        <em>{doc.fileName} · {prog.done}/{prog.total} firmas</em>
                      </span>
                      <span className={`sign-badge ${doc.status}`}>{statusLabel(doc.status)}</span>
                      {signer?.status === "pending" && doc.status === "sent" ? (
                        <span className="sign-row-flag">Tu turno</span>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>

            <div className="vault-detail">
              {!selected || !selectedProg ? (
                <div className="vault-detail-empty">
                  <div className="vault-gate-icon lock" aria-hidden><IconSign size={26} /></div>
                  <strong>Selecciona un documento</strong>
                  <p>Aquí verás el archivo, el progreso de firmas y las acciones.</p>
                </div>
              ) : (
                <>
                  <div className="vault-detail-head">
                    <span className="vault-row-av lg sign-doc-thumb">
                      <FileThumb file={{ id: selected.id, name: selected.fileName, mime: selected.mime, dataUrl: selected.dataUrl }} />
                    </span>
                    <div className="vault-detail-titles">
                      <h3>{selected.title}</h3>
                      <p>
                        <span className={`sign-badge ${selected.status}`}>{statusLabel(selected.status)}</span>
                        <span className="meta">Actualizado {formatRelative(selected.updatedAt)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="vault-detail-fields">
                    <div className="vault-field-card">
                      <span className="vault-label">Archivo</span>
                      <div className="vault-value-row">
                        <code>{selected.fileName}</code>
                        <span className="meta">{selected.id}</span>
                      </div>
                    </div>
                    <div className="vault-field-card">
                      <span className="vault-label">Progreso</span>
                      <div className="sign-progress"><i style={{ width: `${(selectedProg.done / selectedProg.total) * 100}%` }} /></div>
                      <div className="meta" style={{ marginTop: 6 }}>{selectedProg.done} de {selectedProg.total} firmas recogidas</div>
                    </div>
                    <div className="vault-field-card">
                      <span className="vault-label">Visibilidad</span>
                      <div className="vault-value-row">
                        <strong>Privado</strong>
                        <span className="meta">Solo iniciador y firmantes</span>
                      </div>
                    </div>
                    {selected.note ? (
                      <div className="vault-field-card">
                        <span className="vault-label">Nota</span>
                        <p className="vault-notes">{selected.note}</p>
                      </div>
                    ) : null}
                    <div className="vault-field-card">
                      <span className="vault-label">Firmantes</span>
                      <div className="sign-signers detail">
                        {selected.signers.map((item) => (
                          <div key={item.id} className={`sign-person ${item.status}`}>
                            <span className="vault-person-av" style={{ background: `hsl(${hashHue(item.name)} 55% 42%)` }}>
                              {initials(item.name)}
                            </span>
                            <span className="vault-person-meta">
                              <strong>{item.name}</strong>
                              <em>
                                {item.status === "signed"
                                  ? `Firmado ${item.signedAt ? formatRelative(item.signedAt) : ""}`
                                  : item.status === "declined"
                                    ? "Rechazado"
                                    : "Pendiente"}
                              </em>
                            </span>
                            {item.status === "signed" ? <IconCheck size={14} /> : item.status === "declined" ? <IconDeny size={14} /> : <IconWait size={14} />}
                          </div>
                        ))}
                      </div>
                    </div>
                    {selected.signers.some((item) => item.signatureDataUrl) ? (
                      <div className="vault-field-card">
                        <span className="vault-label">Firmas capturadas</span>
                        <div className="sign-captured">
                          {selected.signers.filter((item) => item.signatureDataUrl).map((item) => (
                            <figure key={item.id}>
                              <img src={item.signatureDataUrl!} alt={`Firma de ${item.name}`} />
                              <figcaption>{item.name}</figcaption>
                            </figure>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <div className="vault-detail-actions">
                    <button className="ghost-btn" type="button" onClick={() => setSignDoc(selected)}>
                      <IconEye size={15} /> Ver documento
                    </button>
                    {canSign && (
                      <button className="primary-btn" type="button" onClick={() => { setSignDoc(selected); setSignature(""); setError(""); }}>
                        <IconSign size={15} /> Firmar ahora
                      </button>
                    )}
                    {canSign && selectedSigner && (
                      <button className="ghost-btn danger" type="button" onClick={() => props.onDecline(selected.id, selectedSigner.id)}>
                        <IconDeny size={15} /> Rechazar
                      </button>
                    )}
                    {selected.createdBy === props.me.id && selected.status === "sent" && (
                      <button className="ghost-btn" type="button" onClick={() => props.onCancel(selected.id)}>Cancelar envío</button>
                    )}
                    {(selected.createdBy === props.me.id || /owner|admin/i.test(props.me.role || "")) && (
                      <button
                        className="ghost-btn danger"
                        type="button"
                        onClick={() => {
                          if (window.confirm(`¿Eliminar «${selected.title}»?`)) props.onDelete(selected.id);
                        }}
                      >
                        <IconTrash size={15} /> Eliminar
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {createOpen && (
        <div className="modal-back" onMouseDown={resetCreate}>
          <form
            className="modal vault-modal sign-modal"
            onMouseDown={(event) => event.stopPropagation()}
            onSubmit={(event) => { event.preventDefault(); submitCreate(); }}
          >
            <h2>Nueva solicitud de firma</h2>
            <p className="modal-lead">PDF o imagen · solo tú y los firmantes · aviso privado por mensaje directo.</p>
            <label className="field">
              Título
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contrato comercial" autoFocus />
            </label>
            <div className="sign-file-box">
              <button className="ghost-btn" type="button" onClick={() => fileRef.current?.click()}>
                <IconUpload size={14} /> Subir PDF/imagen
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg"
                hidden
                onChange={(event) => {
                  const next = event.target.files?.[0];
                  if (!next) return;
                  setBusy(true);
                  void readFile(next).then((item) => {
                    setFile(item);
                    setPickedMessageId(null);
                    if (!title) setTitle(item.name.replace(/\.[^.]+$/, ""));
                    setBusy(false);
                  }).catch((err) => {
                    setError(err instanceof Error ? err.message : "No se pudo leer el archivo");
                    setBusy(false);
                  });
                }}
              />
              {file ? <span className="sign-file-name">{file.name}</span> : <span className="meta">Ningún archivo seleccionado</span>}
            </div>
            {channelFiles.length > 0 && (
              <div className="sign-channel-files">
                <div className="vault-section-head">
                  <h4>Archivos del canal</h4>
                  <span>{channelFiles.length}</span>
                </div>
                <div className="sign-channel-list">
                  {channelFiles.map((item) => (
                    <button
                      key={`${item.messageId}-${item.file.id}`}
                      type="button"
                      className={pickedMessageId === item.messageId && file?.id === item.file.id ? "on" : ""}
                      onClick={() => {
                        setFile(item.file);
                        setPickedMessageId(item.messageId);
                        if (!title) setTitle(item.file.name.replace(/\.[^.]+$/, ""));
                      }}
                    >
                      <span className="vault-row-av sign-doc-thumb" style={{ width: 36, height: 36, borderRadius: 8 }}>
                        <FileThumb file={item.file} />
                      </span>
                      <span className="vault-row-body">
                        <strong>{item.file.name}</strong>
                        <em>{item.file.id.slice(0, 12)}</em>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="sign-people">
              <div className="vault-section-head">
                <h4>Firmantes</h4>
                <span>{selectedUsers.length} seleccionados</span>
              </div>
              <div className="vault-access-list">
                {people.map((user) => {
                  const on = selectedUsers.includes(user.id);
                  return (
                    <label key={user.id} className={`vault-person${on ? " on" : ""}`}>
                      <span className="vault-person-av" style={{ background: `hsl(${hashHue(user.id)} 55% 42%)` }}>
                        {initials(user.name)}
                      </span>
                      <span className="vault-person-meta">
                        <strong>{user.name}</strong>
                        <em>{user.email || "sin correo"}</em>
                      </span>
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={(e) => {
                          setSelectedUsers((curr) => (
                            e.target.checked ? [...curr, user.id] : curr.filter((id) => id !== user.id)
                          ));
                        }}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
            <label className="field">
              Nota para firmantes
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Revisad cláusulas 3 y 4 antes de firmar…" />
            </label>
            {error && <p className="vault-error">{error}</p>}
            <div className="modal-actions">
              <button className="ghost-btn" type="button" onClick={resetCreate}>Cancelar</button>
              <button className="primary-btn" type="submit" disabled={busy}>{busy ? "Preparando…" : "Enviar a firmar"}</button>
            </div>
          </form>
        </div>
      )}

      {signDoc && (
        <div className="modal-back" onMouseDown={() => { setSignDoc(null); setError(""); }}>
          <div className="modal vault-modal sign-modal wide" onMouseDown={(event) => event.stopPropagation()}>
            <div className="sign-modal-head">
              <div>
                <h2>{mySigner(signDoc, props.me)?.status === "pending" && signDoc.status === "sent" ? `Firmar «${signDoc.title}»` : signDoc.title}</h2>
                <p className="meta">{signDoc.fileName} · {statusLabel(signDoc.status)}</p>
              </div>
              <button className="icon-btn" type="button" onClick={() => { setSignDoc(null); setError(""); }} aria-label="Cerrar"><IconClose size={16} /></button>
            </div>
            <div className="sign-preview">
              <DocPreview doc={signDoc} />
            </div>
            {mySigner(signDoc, props.me)?.status === "pending" && signDoc.status === "sent" ? (
              <>
                <SignaturePad onChange={setSignature} />
                {error && <p className="vault-error">{error}</p>}
                <div className="modal-actions">
                  <button className="ghost-btn" type="button" onClick={() => { setSignDoc(null); setError(""); }}>Cancelar</button>
                  <button className="ghost-btn danger" type="button" onClick={() => {
                    const signer = mySigner(signDoc, props.me);
                    if (signer) props.onDecline(signDoc.id, signer.id);
                    setSignDoc(null);
                  }}>Rechazar</button>
                  <button className="primary-btn" type="button" disabled={!signature} onClick={submitSign}>
                    <IconSign size={15} /> Confirmar firma
                  </button>
                </div>
              </>
            ) : (
              <>
                {signDoc.signers.some((item: SignSigner) => item.signatureDataUrl) && (
                  <div className="sign-captured">
                    {signDoc.signers.filter((item) => item.signatureDataUrl).map((item) => (
                      <figure key={item.id}>
                        <img src={item.signatureDataUrl!} alt={`Firma de ${item.name}`} />
                        <figcaption>{item.name}</figcaption>
                      </figure>
                    ))}
                  </div>
                )}
                <div className="modal-actions">
                  <button className="primary-btn" type="button" onClick={() => setSignDoc(null)}>Cerrar</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

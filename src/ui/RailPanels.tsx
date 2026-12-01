import { useMemo, useState } from "react";
import { formatDay, formatTime } from "../text";
import type { Attachment, Channel, CommunityState, Message, Reminder, User } from "../types";
import { FilePreviewModal } from "./FilePreview";
import { IconBell, IconLater, IconPaperclip, IconStar } from "./icons";

export type ActivityFilter = "all" | "mentions" | "threads" | "reactions";
export type FilesFilter = "all" | "images" | "docs" | "other";
export type LaterFilter = "saved" | "reminders" | "done";

export type ActivityItem = {
  id: string;
  kind: "mention" | "thread" | "reaction";
  message: Message;
  at: number;
  label: string;
};

export function mentionsMe(text: string, me: User) {
  const value = text.toLowerCase();
  const name = me.name.toLowerCase();
  return (
    value.includes(`@${name}`)
    || value.includes("@canal")
    || value.includes("@aquí")
    || value.includes("@aqui")
    || value.includes("@here")
    || value.includes("@channel")
  );
}

export function collectActivity(state: CommunityState, me: User): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const message of state.messages) {
    if (message.deleted) continue;
    const channel = state.channels.find((item) => item.id === message.channelId);
    if (!channel?.memberIds.includes(me.id)) continue;

    if (message.userId === me.id) {
      const foreign = message.reactions.filter((reaction) => reaction.userIds.some((id) => id !== me.id));
      if (!foreign.length) continue;
      const who = foreign
        .flatMap((reaction) => reaction.userIds.filter((id) => id !== me.id).map((id) => ({ emoji: reaction.emoji, id })))
        .slice(0, 4)
        .map(({ emoji, id }) => `${emoji} ${state.users.find((user) => user.id === id)?.name || "alguien"}`)
        .join(" · ");
      items.push({
        id: `react-${message.id}`,
        kind: "reaction",
        message,
        at: message.editedAt || message.createdAt,
        label: who || "Nueva reacción",
      });
      continue;
    }

    if (mentionsMe(message.text, me)) {
      items.push({
        id: `mention-${message.id}`,
        kind: "mention",
        message,
        at: message.createdAt,
        label: "Te mencionaron",
      });
    }

    if (message.parentId) {
      const parent = state.messages.find((item) => item.id === message.parentId);
      if (parent && parent.userId === me.id && !parent.deleted) {
        items.push({
          id: `thread-${message.id}`,
          kind: "thread",
          message,
          at: message.createdAt,
          label: "Respondió a tu hilo",
        });
      }
    }
  }
  return items.sort((a, b) => b.at - a.at);
}

function titleOf(channel: Channel, users: User[], meId: string) {
  if (channel.displayName?.trim()) return channel.displayName.trim();
  if (channel.kind === "channel") return `${channel.private ? "privado · " : "#"}${channel.name}`;
  const others = users.filter((user) => channel.memberIds.includes(user.id) && user.id !== meId);
  return others.map((user) => user.name).join(", ") || channel.name;
}

function kindBadge(kind: ActivityItem["kind"]) {
  if (kind === "mention") return "Mención";
  if (kind === "thread") return "Hilo";
  return "Reacción";
}

export function ActivityPanel(props: {
  state: CommunityState;
  me: User;
  filter: ActivityFilter;
  onOpen: (message: Message) => void;
  onSave: (id: string) => void;
  onRemind: (message: Message) => void;
  onMarkRead: () => void;
}) {
  const all = useMemo(() => collectActivity(props.state, props.me), [props.state, props.me]);
  const items = all.filter((item) => props.filter === "all" || (
    props.filter === "mentions" ? item.kind === "mention"
      : props.filter === "threads" ? item.kind === "thread"
        : item.kind === "reaction"
  )).slice(0, 120);
  const unreadAt = props.state.reads[`${props.me.id}:activity`] ?? 0;
  const unread = items.filter((item) => item.at > unreadAt).length;

  return (
    <section className="panel rail-panel">
      <header className="rail-panel-head">
        <div>
          <h2>Actividad</h2>
          <p className="lead">Menciones, respuestas a tus hilos y reacciones a tus mensajes.</p>
        </div>
        <div className="rail-panel-actions">
          {unread > 0 && <span className="meta">{unread} sin leer</span>}
          <button className="ghost-btn" type="button" onClick={props.onMarkRead}>Marcar todo leído</button>
        </div>
      </header>
      <div className="cards">
        {!items.length && (
          <div className="rail-empty">
            <div className="rail-empty-icon" aria-hidden><IconBell size={28} /></div>
            <strong>Sin actividad todavía</strong>
            <p>Aquí verás menciones a @{props.me.name}, respuestas a tus hilos y reacciones a tus mensajes.</p>
          </div>
        )}
        {items.map((item) => {
          const user = props.state.users.find((entry) => entry.id === item.message.userId);
          const channel = props.state.channels.find((entry) => entry.id === item.message.channelId);
          const unreadItem = item.at > unreadAt;
          const saved = props.state.saved.some((entry) => entry.userId === props.me.id && entry.messageId === item.message.id);
          return (
            <article key={item.id} className={unreadItem ? "card unread-card activity-card" : "card activity-card"}>
              <button type="button" className="activity-main" onClick={() => props.onOpen(item.message)}>
                <div className="activity-top">
                  <span className={`activity-badge kind-${item.kind}`}>{kindBadge(item.kind)}</span>
                  <span className="meta">{item.label}{unreadItem ? " · nuevo" : ""}</span>
                </div>
                <strong>{user?.name || "Alguien"}</strong>
                <div className="activity-body">{item.message.text || "(sin texto)"}</div>
                {item.kind === "reaction" && item.message.reactions.length > 0 && (
                  <div className="activity-reactions">
                    {item.message.reactions.map((reaction) => (
                      <span key={reaction.emoji}>{reaction.emoji} {reaction.userIds.length}</span>
                    ))}
                  </div>
                )}
                <div className="meta">
                  {channel ? titleOf(channel, props.state.users, props.me.id) : ""} · {formatDay(item.at)} {formatTime(item.at)}
                </div>
              </button>
              <div className="activity-actions">
                <button className="ghost-btn" type="button" onClick={() => props.onOpen(item.message)}>Abrir</button>
                <button className="ghost-btn" type="button" onClick={() => props.onSave(item.message.id)}>{saved ? "Quitar guardado" : "Guardar"}</button>
                <button className="ghost-btn" type="button" onClick={() => props.onRemind(item.message)}>Recordar</button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function fileKind(file: Attachment): FilesFilter {
  if (file.mime.startsWith("image/")) return "images";
  if (
    file.mime.includes("pdf")
    || file.mime.includes("word")
    || file.mime.includes("sheet")
    || file.mime.includes("excel")
    || file.mime.includes("presentation")
    || file.mime.includes("text/")
    || /\.(pdf|docx?|xlsx?|pptx?|txt|csv)$/i.test(file.name)
  ) return "docs";
  return "other";
}

function downloadAttachment(file: Attachment) {
  const anchor = document.createElement("a");
  anchor.href = file.dataUrl;
  anchor.download = file.name;
  anchor.click();
}

async function readLocalFiles(list: FileList | File[] | null) {
  if (!list) return [] as Attachment[];
  const files = Array.from(list).slice(0, 8);
  const out: Attachment[] = [];
  for (const file of files) {
    if (file.size > 4_000_000) continue;
    const buffer = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    for (const byte of buffer) binary += String.fromCharCode(byte);
    out.push({
      id: `p-${file.name}-${file.size}-${Date.now()}`,
      name: file.name,
      mime: file.type || "application/octet-stream",
      dataUrl: `data:${file.type || "application/octet-stream"};base64,${btoa(binary)}`,
    });
  }
  return out;
}

export function FilesPanel(props: {
  state: CommunityState;
  me: User;
  filter: FilesFilter;
  channels: Channel[];
  onOpen: (message: Message) => void;
  onUpload: (channelId: string, files: Attachment[], note: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [channelId, setChannelId] = useState("all");
  const [uploadChannel, setUploadChannel] = useState(props.channels.find((item) => item.kind === "channel")?.id || props.channels[0]?.id || "");
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState<Attachment | null>(null);

  const files = useMemo(() => {
    const q = query.trim().toLowerCase();
    return props.state.messages
      .filter((message) => !message.deleted && props.state.channels.some((channel) => channel.id === message.channelId && channel.memberIds.includes(props.me.id)))
      .flatMap((message) => message.attachments.map((file) => ({ file, message })))
      .filter(({ file, message }) => {
        if (props.filter !== "all" && fileKind(file) !== props.filter) return false;
        if (channelId !== "all" && message.channelId !== channelId) return false;
        if (!q) return true;
        const author = props.state.users.find((user) => user.id === message.userId)?.name || "";
        return `${file.name} ${author} ${message.text}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.message.createdAt - a.message.createdAt);
  }, [props.state, props.me.id, props.filter, channelId, query]);

  const upload = async (list: FileList | null) => {
    if (!uploadChannel) return;
    const attachments = await readLocalFiles(list);
    if (!attachments.length) return;
    props.onUpload(uploadChannel, attachments, note.trim());
    setNote("");
  };

  return (
    <section className="panel rail-panel">
      <header className="rail-panel-head">
        <div>
          <h2>Archivos</h2>
          <p className="lead">Adjuntos de tus canales y mensajes directos. Sube, busca, previsualiza y descarga.</p>
        </div>
      </header>

      <div className="files-toolbar">
        <input className="search-input" placeholder="Buscar por nombre, autor o texto" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select value={channelId} onChange={(e) => setChannelId(e.target.value)} aria-label="Canal">
          <option value="all">Todos los canales</option>
          {props.channels.map((channel) => (
            <option key={channel.id} value={channel.id}>{titleOf(channel, props.state.users, props.me.id)}</option>
          ))}
        </select>
      </div>

      <div className="files-upload card">
        <strong>Subir archivo</strong>
        <div className="files-upload-row">
          <select value={uploadChannel} onChange={(e) => setUploadChannel(e.target.value)} aria-label="Destino">
            {props.channels.map((channel) => (
              <option key={channel.id} value={channel.id}>{titleOf(channel, props.state.users, props.me.id)}</option>
            ))}
          </select>
          <input className="search-input" placeholder="Nota opcional" value={note} onChange={(e) => setNote(e.target.value)} />
          <label className="primary-btn files-upload-btn">
            Elegir archivos
            <input type="file" hidden multiple onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
          </label>
        </div>
      </div>

      <div className="cards files-grid">
        {!files.length && (
          <div className="rail-empty">
            <div className="rail-empty-icon" aria-hidden><IconPaperclip size={28} /></div>
            <strong>No hay archivos en este filtro</strong>
            <p>Adjunta desde el compositor o usa «Elegir archivos» arriba para compartirlos en un canal.</p>
          </div>
        )}
        {files.map(({ file, message }) => {
          const channel = props.state.channels.find((item) => item.id === message.channelId);
          const author = props.state.users.find((user) => user.id === message.userId);
          const image = file.mime.startsWith("image/");
          return (
            <article
              key={`${message.id}-${file.id}`}
              className="card file-card"
              title="Doble clic para vista previa"
              onDoubleClick={() => setPreview(file)}
            >
              {image ? (
                <button type="button" className="file-thumb" onDoubleClick={(event) => { event.stopPropagation(); setPreview(file); }}>
                  <img src={file.dataUrl} alt={file.name} />
                </button>
              ) : (
                <button type="button" className="file-thumb file-thumb-doc" onDoubleClick={(event) => { event.stopPropagation(); setPreview(file); }}>
                  {file.name.split(".").pop()?.toUpperCase() || "FILE"}
                </button>
              )}
              <div className="file-meta">
                <strong title={file.name}>{file.name}</strong>
                <div className="meta">{author?.name} · {channel ? titleOf(channel, props.state.users, props.me.id) : ""} · {formatDay(message.createdAt)} · doble clic = vista previa</div>
                <div className="activity-actions">
                  <button className="ghost-btn" type="button" onClick={() => props.onOpen(message)}>Abrir mensaje</button>
                  <button className="ghost-btn" type="button" onClick={() => setPreview(file)}>Vista previa</button>
                  <button className="ghost-btn" type="button" onClick={() => downloadAttachment(file)}>Descargar</button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <FilePreviewModal file={preview} onClose={() => setPreview(null)} />
    </section>
  );
}

export function LaterPanel(props: {
  state: CommunityState;
  me: User;
  filter: LaterFilter;
  onOpen: (message: Message) => void;
  onDone: (id: string) => void;
  onSnooze: (id: string, at: number) => void;
  onDeleteReminder: (id: string) => void;
  onUnsave: (id: string) => void;
  onCreateReminder: () => void;
  onRemindMessage: (message: Message) => void;
}) {
  const saved = props.state.saved
    .filter((item) => item.userId === props.me.id)
    .map((item) => props.state.messages.find((message) => message.id === item.messageId))
    .filter((message): message is Message => Boolean(message && !message.deleted));

  const reminders = props.state.reminders
    .filter((item) => item.userId === props.me.id)
    .sort((a, b) => a.at - b.at);
  const active = reminders.filter((item) => !item.done);
  const done = reminders.filter((item) => item.done).slice(-40).reverse();
  const due = active.filter((item) => item.at <= Date.now());
  const upcoming = active.filter((item) => item.at > Date.now());

  return (
    <section className="panel rail-panel">
      <header className="rail-panel-head">
        <div>
          <h2>Más tarde</h2>
          <p className="lead">Mensajes guardados y recordatorios con avisos de escritorio.</p>
        </div>
        {(props.filter === "reminders" || props.filter === "done") && (
          <button className="primary-btn" type="button" onClick={props.onCreateReminder}>Nuevo recordatorio</button>
        )}
      </header>

      {props.filter === "saved" && (
        <div className="cards">
          {!saved.length && (
            <div className="rail-empty">
              <div className="rail-empty-icon" aria-hidden><IconStar size={28} /></div>
              <strong>No tienes mensajes guardados</strong>
              <p>En cualquier mensaje pulsa la estrella. Luego podrás abrirlos, quitarlos o crear un recordatorio desde aquí.</p>
            </div>
          )}
          {saved.map((message) => {
            const channel = props.state.channels.find((item) => item.id === message.channelId);
            const author = props.state.users.find((user) => user.id === message.userId);
            return (
              <article key={message.id} className="card activity-card">
                <button type="button" className="activity-main" onClick={() => props.onOpen(message)}>
                  <strong>{author?.name || "Mensaje"}</strong>
                  <div className="activity-body">{message.text || "(archivo)"}</div>
                  <div className="meta">{channel ? titleOf(channel, props.state.users, props.me.id) : ""} · {formatDay(message.createdAt)} {formatTime(message.createdAt)}</div>
                </button>
                <div className="activity-actions">
                  <button className="ghost-btn" type="button" onClick={() => props.onOpen(message)}>Abrir</button>
                  <button className="ghost-btn" type="button" onClick={() => props.onRemindMessage(message)}>Recordar</button>
                  <button className="ghost-btn" type="button" onClick={() => props.onUnsave(message.id)}>Quitar</button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {props.filter === "reminders" && (
        <>
          {due.length > 0 && (
            <>
              <h3>Pendientes ahora · {due.length}</h3>
              <div className="cards">
                {due.map((reminder) => (
                  <ReminderCard
                    key={reminder.id}
                    reminder={reminder}
                    state={props.state}
                    me={props.me}
                    onOpen={props.onOpen}
                    onDone={props.onDone}
                    onSnooze={props.onSnooze}
                    onDelete={props.onDeleteReminder}
                  />
                ))}
              </div>
            </>
          )}
          <h3>Programados · {upcoming.length}</h3>
          <div className="cards">
            {!upcoming.length && !due.length && (
              <div className="rail-empty">
                <div className="rail-empty-icon" aria-hidden><IconLater size={28} /></div>
                <strong>Sin recordatorios activos</strong>
                <p>Crea uno desde aquí, usa «Recordarme» en un mensaje o el comando <code>/remind 30m texto</code>.</p>
                <button className="primary-btn rail-empty-cta" type="button" onClick={props.onCreateReminder}>Crear recordatorio</button>
              </div>
            )}
            {upcoming.map((reminder) => (
              <ReminderCard
                key={reminder.id}
                reminder={reminder}
                state={props.state}
                me={props.me}
                onOpen={props.onOpen}
                onDone={props.onDone}
                onSnooze={props.onSnooze}
                onDelete={props.onDeleteReminder}
              />
            ))}
          </div>
        </>
      )}

      {props.filter === "done" && (
        <div className="cards">
          {!done.length && (
            <div className="rail-empty">
              <strong>Aún no hay recordatorios completados</strong>
              <p>Cuando marques uno como hecho aparecerá aquí por si quieres consultarlo.</p>
            </div>
          )}
          {done.map((reminder) => (
            <article key={reminder.id} className="card">
              <strong>{reminder.text}</strong>
              <div className="meta">Completado · {new Date(reminder.at).toLocaleString("es")}</div>
              <div className="activity-actions">
                <button className="ghost-btn" type="button" onClick={() => props.onSnooze(reminder.id, Date.now() + 3600000)}>Reabrir +1 h</button>
                <button className="ghost-btn" type="button" onClick={() => props.onDeleteReminder(reminder.id)}>Eliminar</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function ReminderCard(props: {
  reminder: Reminder;
  state: CommunityState;
  me: User;
  onOpen: (message: Message) => void;
  onDone: (id: string) => void;
  onSnooze: (id: string, at: number) => void;
  onDelete: (id: string) => void;
}) {
  const message = props.reminder.messageId
    ? props.state.messages.find((item) => item.id === props.reminder.messageId)
    : undefined;
  const channel = message
    ? props.state.channels.find((item) => item.id === message.channelId)
    : undefined;
  const overdue = props.reminder.at <= Date.now();
  return (
    <article className={overdue ? "card unread-card activity-card" : "card activity-card"}>
      <button
        type="button"
        className="activity-main"
        onClick={() => message && props.onOpen(message)}
        style={{ cursor: message ? "pointer" : "default" }}
      >
        <strong>{props.reminder.text}</strong>
        <div className="meta">
          {new Date(props.reminder.at).toLocaleString("es")}
          {overdue ? " · vence ahora" : ""}
          {channel ? ` · ${titleOf(channel, props.state.users, props.me.id)}` : ""}
        </div>
      </button>
      <div className="activity-actions">
        <button className="primary-btn" type="button" onClick={() => props.onDone(props.reminder.id)}>Hecho</button>
        <button className="ghost-btn" type="button" onClick={() => props.onSnooze(props.reminder.id, Date.now() + 3600000)}>+1 h</button>
        <button className="ghost-btn" type="button" onClick={() => props.onSnooze(props.reminder.id, Date.now() + 86400000)}>Mañana</button>
        {message && <button className="ghost-btn" type="button" onClick={() => props.onOpen(message)}>Abrir</button>}
        <button className="ghost-btn" type="button" onClick={() => props.onDelete(props.reminder.id)}>Eliminar</button>
      </div>
    </article>
  );
}

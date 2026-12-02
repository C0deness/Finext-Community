import { useMemo, useRef, useState, type ReactNode } from "react";
import { formatDay, formatTime } from "../text";
import type { Channel, Clip, CommunityState, TeamList, User, Workflow } from "../types";

export function ListsPanel(props: {
  state: CommunityState;
  me: User;
  channels: Channel[];
  onCreate: (title: string, channelId: string | null) => void;
  onAddItem: (id: string, text: string) => void;
  onToggle: (id: string, itemId: string) => void;
  onDelete: (id: string) => void;
}) {
  const lists = props.state.lists || [];
  const [title, setTitle] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [channelId, setChannelId] = useState("");

  return (
    <section className="panel">
      <header className="header" style={{ padding: 0, border: 0, marginBottom: 12, gap: 8, flexWrap: "wrap" }}>
        <h2 style={{ flex: 1 }}>Listas</h2>
        <input className="search-input" style={{ maxWidth: 220 }} placeholder="Nombre de la lista" value={title} onChange={(e) => setTitle(e.target.value)} />
        <select value={channelId} onChange={(e) => setChannelId(e.target.value)} style={{ height: 34, borderRadius: 6, border: "1px solid var(--line)", font: "inherit" }}>
          <option value="">Sin canal</option>
          {props.channels.filter((c) => c.kind === "channel").map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
        </select>
        <button
          className="primary-btn"
          type="button"
          onClick={() => {
            if (!title.trim()) return;
            props.onCreate(title.trim(), channelId || null);
            setTitle("");
          }}
        >
          Nueva lista
        </button>
      </header>
      <p className="lead">Checklists compartidos del día a día Finext · tucoxe: onboarding, operaciones, publicaciones, firmas y cierres.</p>
      <div className="cards">
        {!lists.length && <p>Aún no hay listas. Reinicia Community para cargar las del equipo o crea una nueva.</p>}
        {lists.map((list: TeamList) => {
          const channel = props.channels.find((c) => c.id === list.channelId);
          const done = list.items.filter((i) => i.done).length;
          return (
            <article key={list.id} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                <strong>{list.title}</strong>
                <button className="ghost-btn" type="button" onClick={() => props.onDelete(list.id)}>Eliminar</button>
              </div>
              <div className="meta">{channel ? `#${channel.name}` : "Espacio"} · {done}/{list.items.length} hechas</div>
              <ul style={{ margin: "10px 0", paddingLeft: 18 }}>
                {list.items.map((item) => (
                  <li key={item.id} style={{ marginBottom: 4 }}>
                    <label style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                      <input type="checkbox" checked={item.done} onChange={() => props.onToggle(list.id, item.id)} />
                      <span style={{ textDecoration: item.done ? "line-through" : "none", opacity: item.done ? 0.65 : 1 }}>{item.text}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <form
                style={{ display: "flex", gap: 8 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = (drafts[list.id] || "").trim();
                  if (!text) return;
                  props.onAddItem(list.id, text);
                  setDrafts((curr) => ({ ...curr, [list.id]: "" }));
                }}
              >
                <input
                  className="search-input"
                  style={{ flex: 1 }}
                  placeholder="Añadir ítem"
                  value={drafts[list.id] || ""}
                  onChange={(e) => setDrafts((curr) => ({ ...curr, [list.id]: e.target.value }))}
                />
                <button className="ghost-btn" type="submit">Añadir</button>
              </form>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function WorkflowsPanel(props: {
  state: CommunityState;
  channels: Channel[];
  onCreate: (name: string, channelId: string | null, steps: string[]) => void;
  onRun: (id: string) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const flows = props.state.workflows || [];
  const [name, setName] = useState("");
  const [steps, setSteps] = useState("Avisar al canal\nCrear recordatorio");
  const [channelId, setChannelId] = useState("");

  return (
    <section className="panel">
      <header className="header" style={{ padding: 0, border: 0, marginBottom: 12 }}>
        <h2 style={{ flex: 1 }}>Flujos de trabajo</h2>
      </header>
      <p className="lead">Automatiza rutinas del grupo: onboarding, reportes, avisos.</p>
      <div className="card" style={{ marginBottom: 14 }}>
        <label className="field">Nombre<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Bienvenida a nuevos" /></label>
        <label className="field">Canal
          <select value={channelId} onChange={(e) => setChannelId(e.target.value)} style={{ height: 34, borderRadius: 6, border: "1px solid var(--line)", font: "inherit" }}>
            <option value="">Automático</option>
            {props.channels.filter((c) => c.kind === "channel").map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
          </select>
        </label>
        <label className="field">Pasos (uno por línea)<textarea rows={3} value={steps} onChange={(e) => setSteps(e.target.value)} /></label>
        <button
          className="primary-btn"
          type="button"
          onClick={() => {
            if (!name.trim()) return;
            props.onCreate(name.trim(), channelId || null, steps.split("\n").map((s) => s.trim()).filter(Boolean));
            setName("");
          }}
        >
          Crear flujo
        </button>
      </div>
      <div className="cards">
        {!flows.length && <p>Todavía no hay flujos.</p>}
        {flows.map((flow: Workflow) => (
          <article key={flow.id} className="card">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <strong>{flow.name}</strong>
              <span className="meta">{flow.enabled ? "Activo" : "Pausado"} · {flow.runs || 0} ejecuciones</span>
            </div>
            <div className="meta">{(flow.steps || []).join(" → ")}</div>
            <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
              <button className="primary-btn" type="button" onClick={() => props.onRun(flow.id)}>Ejecutar</button>
              <button className="ghost-btn" type="button" onClick={() => props.onToggle(flow.id)}>{flow.enabled ? "Pausar" : "Activar"}</button>
              <button className="ghost-btn" type="button" onClick={() => props.onDelete(flow.id)}>Eliminar</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function ClipsPanel(props: {
  state: CommunityState;
  me: User;
  channelId: string | null;
  onCreate: (payload: { title: string; note: string; dataUrl: string; mime: string; channelId: string | null }) => void;
  onDelete: (id: string) => void;
}) {
  const clips = props.state.clips || [];
  const [title, setTitle] = useState("Clip de equipo");
  const [note, setNote] = useState("");
  const [recording, setRecording] = useState(false);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  const mine = useMemo(() => clips.filter((c) => c.userId === props.me.id || !props.me), [clips, props.me]);

  const start = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    const recorder = new MediaRecorder(stream);
    chunks.current = [];
    recorder.ondataavailable = (ev) => { if (ev.data.size) chunks.current.push(ev.data); };
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks.current, { type: recorder.mimeType || "video/webm" });
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
      props.onCreate({
        title: title.trim() || "Clip",
        note,
        dataUrl,
        mime: blob.type || "video/webm",
        channelId: props.channelId,
      });
      setRecording(false);
    };
    mediaRef.current = recorder;
    recorder.start();
    setRecording(true);
  };

  const stop = () => {
    mediaRef.current?.stop();
    mediaRef.current = null;
  };

  return (
    <section className="panel">
      <header className="header" style={{ padding: 0, border: 0, marginBottom: 12 }}>
        <h2 style={{ flex: 1 }}>Clips</h2>
      </header>
      <p className="lead">Graba un vídeo corto y compártelo en el canal activo.</p>
      <div className="card" style={{ marginBottom: 14 }}>
        <label className="field">Título<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="field">Nota<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        {!recording ? (
          <button className="primary-btn" type="button" onClick={() => void start()}>Grabar clip</button>
        ) : (
          <button className="ghost-btn" type="button" onClick={stop}>Detener y publicar</button>
        )}
      </div>
      <div className="cards">
        {!mine.length && <p>Aún no hay clips.</p>}
        {mine.map((clip: Clip) => {
          const author = props.state.users.find((u) => u.id === clip.userId);
          return (
            <article key={clip.id} className="card">
              <strong>{clip.title}</strong>
              <div className="meta">{author?.name} · {formatDay(clip.createdAt)} {formatTime(clip.createdAt)}</div>
              {clip.note && <p>{clip.note}</p>}
              {clip.dataUrl && (
                <video src={clip.dataUrl} controls style={{ width: "100%", maxHeight: 240, marginTop: 8, borderRadius: 8, background: "#000" }} />
              )}
              {clip.userId === props.me.id && (
                <button className="ghost-btn" type="button" style={{ marginTop: 8 }} onClick={() => props.onDelete(clip.id)}>Eliminar</button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function AdminPanel(props: {
  state: CommunityState;
  me: User;
  hubUrl: string;
  onRefreshUsers: () => void;
  onSetAreaLead?: (areaId: string, userId: string | null) => void;
  onOpenChannel?: (id: string) => void;
  onSend?: (op: Record<string, unknown>) => void;
  onToast?: (msg: string) => void;
  accessBlock?: ReactNode;
}) {
  const admins = props.state.users.filter((u) => /admin|owner|director|ceo|cto/i.test(`${u.role || ""} ${u.title || ""}`));
  const people = props.state.users.filter((user) => user.role !== "system");
  const areas = props.state.areas || [];
  return (
    <section className="panel">
      <header className="header" style={{ padding: 0, border: 0, marginBottom: 12 }}>
        <h2 style={{ flex: 1 }}>Administración</h2>
        <button className="primary-btn" type="button" onClick={props.onRefreshUsers}>Sincronizar equipo Finext</button>
      </header>
      <p className="lead">Estructura del grupo Finext · tucoxe.es. Hub: {props.hubUrl}</p>
      <div className="card">
        <strong>Resumen</strong>
        <div className="meta" style={{ marginTop: 8 }}>
          {props.state.users.length} personas · {props.state.channels.filter((c) => c.kind === "channel").length} canales · {areas.length} áreas · {(props.state.lists || []).length} listas
        </div>
        {props.state.dbError && <p style={{ color: "var(--danger)" }}>Directorio: {props.state.dbError}</p>}
      </div>

      <h3 style={{ marginTop: 18 }}>Responsables de área</h3>
      <p className="meta" style={{ marginBottom: 10 }}>Asigna un responsable por departamento. Se refleja en los canales del área.</p>
      <div className="cards">
        {areas.length === 0 && <p className="meta">Aún no hay áreas. Reinicia la app para sembrar la estructura.</p>}
        {areas.map((area) => {
          const lead = area.leadUserId ? props.state.users.find((user) => user.id === area.leadUserId) : null;
          const channels = props.state.channels.filter((channel) => area.channelIds.includes(channel.id));
          return (
            <article key={area.id} className="card">
              <strong>{area.name}</strong>
              <div className="meta" style={{ marginTop: 6 }}>
                {lead ? `Responsable: ${lead.name}` : "Sin responsable"} · {channels.length} canales
              </div>
              <label className="field" style={{ marginTop: 10 }}>
                Responsable
                <select
                  value={area.leadUserId || ""}
                  onChange={(e) => props.onSetAreaLead?.(area.id, e.target.value || null)}
                  style={{ height: 32, borderRadius: 6, border: "1px solid var(--line)", font: "inherit", width: "100%" }}
                >
                  <option value="">Sin responsable</option>
                  {people.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
                </select>
              </label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                {channels.map((channel) => (
                  <button
                    key={channel.id}
                    className="ghost-btn"
                    type="button"
                    style={{ padding: "4px 8px", fontSize: 12 }}
                    onClick={() => props.onOpenChannel?.(channel.id)}
                  >
                    #{channel.name}
                  </button>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      {props.accessBlock}

      <h3 style={{ marginTop: 16 }}>Roles detectados</h3>
      <div className="cards">
        {(admins.length ? admins : props.state.users.slice(0, 8)).map((user) => (
          <article key={user.id} className="card">
            <strong>{user.name}</strong>
            <div className="meta">{user.title || "Miembro"}{user.role ? ` · ${user.role}` : ""} · {user.email || "sin email"}</div>
          </article>
        ))}
      </div>
    </section>
  );
}

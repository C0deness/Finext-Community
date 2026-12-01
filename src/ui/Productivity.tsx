import { useEffect, useMemo, useState } from "react";
import { formatTime } from "../text";
import type { Channel, CommunityState, Task, User } from "../types";

export function TasksBoard(props: {
  state: CommunityState;
  me: User;
  onCreate: () => void;
  onOpen: (id: string) => void;
  onMove: (id: string, status: Task["status"]) => void;
  onGoogle: () => void;
}) {
  const [mineOnly, setMineOnly] = useState(false);
  const [query, setQuery] = useState("");
  const columns: { id: Task["status"]; title: string }[] = [
    { id: "todo", title: "Por hacer" },
    { id: "doing", title: "En curso" },
    { id: "done", title: "Hecho" },
  ];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return props.state.tasks.filter((task) => {
      if (mineOnly && task.assigneeId !== props.me.id) return false;
      if (!q) return true;
      const assignee = props.state.users.find((user) => user.id === task.assigneeId)?.name || "";
      return `${task.title} ${task.detail} ${assignee}`.toLowerCase().includes(q);
    });
  }, [props.state.tasks, props.state.users, props.me.id, mineOnly, query]);

  return (
    <section className="panel">
      <header className="header" style={{ padding: 0, border: 0, marginBottom: 12, gap: 8, flexWrap: "wrap" }}>
        <h2 style={{ flex: 1 }}>Tareas</h2>
        <input className="search-input" style={{ maxWidth: 220 }} placeholder="Filtrar tareas" value={query} onChange={(e) => setQuery(e.target.value)} />
        <label className="member" style={{ margin: 0 }}><input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} /> Solo mías</label>
        <button className="ghost-btn" type="button" onClick={props.onGoogle}>Google Tasks</button>
        <button className="primary-btn" type="button" onClick={props.onCreate}>Nueva tarea</button>
      </header>
      <div className="board">
        {columns.map((column) => (
          <div key={column.id} className="column">
            <h3>{column.title} · {filtered.filter((task) => task.status === column.id).length}</h3>
            {filtered.filter((task) => task.status === column.id).map((task) => {
              const assignee = props.state.users.find((user) => user.id === task.assigneeId);
              const overdue = Boolean(task.due && task.status !== "done" && task.due < new Date().toISOString().slice(0, 10));
              return (
                <article key={task.id} className={overdue ? "task overdue" : "task"}>
                  <button type="button" onClick={() => props.onOpen(task.id)} style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }}>
                    <strong>{task.title}</strong>
                    {task.detail && <p>{task.detail}</p>}
                  </button>
                  <div className="meta">
                    <span>{assignee?.name || "Sin responsable"}{task.due ? ` · ${task.due}` : ""}{overdue ? " · atrasada" : ""}</span>
                    <span>{task.comments.length} coment.</span>
                  </div>
                  <div style={{ display: "flex", gap: 4, marginTop: 8, flexWrap: "wrap" }}>
                    {columns.filter((item) => item.id !== task.status).map((item) => (
                      <button key={item.id} className="ghost-btn" type="button" onClick={() => props.onMove(task.id, item.id)}>{item.title}</button>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

export function CanvasesPanel(props: {
  channels: Channel[];
  onSave: (id: string, canvas: string) => void;
  onOpen: (id: string) => void;
}) {
  const channelList = props.channels.filter((item) => item.kind === "channel");
  const [id, setId] = useState(channelList.find((channel) => channel.canvas)?.id || channelList[0]?.id || "");
  const channel = channelList.find((item) => item.id === id);
  const [text, setText] = useState(channel?.canvas || "");
  const [savedAt, setSavedAt] = useState<number | null>(null);
  useEffect(() => { setText(channel?.canvas || ""); }, [channel?.id, channel?.canvas]);
  if (!channel) return <section className="panel"><h2>Lienzos</h2><p>Crea un canal para empezar un lienzo.</p></section>;

  const save = () => {
    props.onSave(channel.id, text);
    setSavedAt(Date.now());
  };

  return (
    <section className="panel">
      <header className="header" style={{ padding: 0, border: 0, marginBottom: 12 }}>
        <h2 style={{ flex: 1 }}>Lienzos</h2>
        <button className="ghost-btn" type="button" onClick={() => props.onOpen(channel.id)}>Abrir #{channel.name}</button>
        <button className="primary-btn" type="button" onClick={save}>Guardar</button>
      </header>
      <p className="lead">Documento vivo por canal para briefs, actas y checklists del equipo.</p>
      <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        {channelList.map((item) => (
          <button key={item.id} className={item.id === id ? "primary-btn" : "ghost-btn"} type="button" onClick={() => setId(item.id)}>
            #{item.name}{item.canvas ? " ·" : ""}
          </button>
        ))}
      </div>
      <textarea
        className="canvas-editor"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        placeholder={"# Notas del canal\n- Objetivos\n- Decisiones\n- Próximos pasos"}
      />
      <div className="meta" style={{ marginTop: 8 }}>
        {savedAt ? `Guardado a las ${formatTime(savedAt)}` : "Se guarda al salir del editor"} · admite Markdown básico en el chat al pegar
      </div>
    </section>
  );
}

export function FlowDialog(props: {
  onClose: () => void;
  onCreate: (text: string, at: number) => void;
}) {
  const [text, setText] = useState("");
  const [when, setWhen] = useState("1h");
  const [custom, setCustom] = useState("");
  const presets: [string, string, number][] = [
    ["20m", "En 20 minutos", 20 * 60000],
    ["1h", "En 1 hora", 3600000],
    ["3h", "En 3 horas", 3 * 3600000],
    ["tomorrow", "Mañana a las 9:00", 0],
    ["custom", "Fecha concreta", 0],
  ];

  const resolveAt = () => {
    if (when === "tomorrow") {
      const date = new Date();
      date.setDate(date.getDate() + 1);
      date.setHours(9, 0, 0, 0);
      return date.getTime();
    }
    if (when === "custom") {
      const at = Date.parse(custom);
      return Number.isFinite(at) ? at : Date.now() + 3600000;
    }
    const preset = presets.find((item) => item[0] === when);
    return Date.now() + (preset?.[2] || 3600000);
  };

  return (
    <div className="modal-back" onMouseDown={props.onClose}>
      <form
        className="modal reminder-modal"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          props.onCreate(text.trim(), resolveAt());
        }}
      >
        <h2>Nuevo recordatorio</h2>
        <p className="modal-lead">Te avisaremos en el escritorio a la hora programada.</p>
        <label className="field">Qué recordar
          <input value={text} onChange={(e) => setText(e.target.value)} autoFocus placeholder="Revisar propuesta comercial" />
        </label>
        <div className="field">
          Cuándo
          <div className="choice-chips" role="group" aria-label="Cuándo">
            {presets.map(([id, label]) => (
              <button key={id} type="button" className={when === id ? "choice-chip on" : "choice-chip"} onClick={() => setWhen(id)}>{label}</button>
            ))}
          </div>
        </div>
        {when === "custom" && (
          <label className="field">Fecha y hora
            <input type="datetime-local" value={custom} onChange={(e) => setCustom(e.target.value)} />
          </label>
        )}
        <div className="modal-actions">
          <button className="ghost-btn" type="button" onClick={props.onClose}>Cancelar</button>
          <button className="primary-btn" type="submit" disabled={!text.trim()}>Programar</button>
        </div>
      </form>
    </div>
  );
}

export function TaskModal(props: {
  users: User[];
  channels: Channel[];
  onClose: () => void;
  onCreate: (task: { title: string; detail: string; assigneeId: string; due: string | null; channelId: string | null }) => void;
}) {
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [assigneeId, setAssigneeId] = useState(props.users[0]?.id ?? "");
  const [due, setDue] = useState("");
  const [channelId, setChannelId] = useState("");
  return (
    <div className="modal-back" onMouseDown={props.onClose}>
      <form className="modal" onMouseDown={(e) => e.stopPropagation()} onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        props.onCreate({ title, detail, assigneeId, due: due || null, channelId: channelId || null });
      }}>
        <h2>Nueva tarea</h2>
        <label className="field">Título<input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></label>
        <label className="field">Detalle<textarea value={detail} onChange={(e) => setDetail(e.target.value)} rows={3} /></label>
        <label className="field">Responsable
          <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} style={{ height: 36, borderRadius: 6, border: "1px solid var(--line)", font: "inherit" }}>
            {props.users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
          </select>
        </label>
        <label className="field">Canal
          <select value={channelId} onChange={(e) => setChannelId(e.target.value)} style={{ height: 36, borderRadius: 6, border: "1px solid var(--line)", font: "inherit" }}>
            <option value="">Sin canal</option>
            {props.channels.filter((channel) => channel.kind === "channel").map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
          </select>
        </label>
        <label className="field">Fecha<input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
        <div className="modal-actions"><button className="ghost-btn" type="button" onClick={props.onClose}>Cancelar</button><button className="primary-btn" type="submit">Crear</button></div>
      </form>
    </div>
  );
}

export function TaskDetail(props: {
  task: Task | null;
  users: User[];
  channels: Channel[];
  onClose: () => void;
  onComment: (text: string) => void;
  onUpdate: (patch: Partial<Pick<Task, "status" | "title" | "detail" | "assigneeId" | "due" | "channelId">>) => void;
  onDelete: () => void;
}) {
  const [text, setText] = useState("");
  const [title, setTitle] = useState(props.task?.title || "");
  const [detail, setDetail] = useState(props.task?.detail || "");
  useEffect(() => {
    setTitle(props.task?.title || "");
    setDetail(props.task?.detail || "");
  }, [props.task?.id, props.task?.title, props.task?.detail]);
  if (!props.task) return null;
  const task = props.task;
  return (
    <div className="modal-back" onMouseDown={props.onClose}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <h2>Detalle de tarea</h2>
        <label className="field">Título<input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => props.onUpdate({ title })} /></label>
        <label className="field">Detalle<textarea value={detail} onChange={(e) => setDetail(e.target.value)} onBlur={() => props.onUpdate({ detail })} rows={3} /></label>
        <label className="field">Estado
          <select value={task.status} onChange={(e) => props.onUpdate({ status: e.target.value as Task["status"] })} style={{ height: 36, borderRadius: 6, border: "1px solid var(--line)", font: "inherit" }}>
            <option value="todo">Por hacer</option>
            <option value="doing">En curso</option>
            <option value="done">Hecho</option>
          </select>
        </label>
        <label className="field">Responsable
          <select value={task.assigneeId || ""} onChange={(e) => props.onUpdate({ assigneeId: e.target.value || null })} style={{ height: 36, borderRadius: 6, border: "1px solid var(--line)", font: "inherit" }}>
            <option value="">Sin responsable</option>
            {props.users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
          </select>
        </label>
        <label className="field">Fecha<input type="date" value={task.due || ""} onChange={(e) => props.onUpdate({ due: e.target.value || null })} /></label>
        <label className="field">Canal
          <select value={task.channelId || ""} onChange={(e) => props.onUpdate({ channelId: e.target.value || null })} style={{ height: 36, borderRadius: 6, border: "1px solid var(--line)", font: "inherit" }}>
            <option value="">Sin canal</option>
            {props.channels.filter((channel) => channel.kind === "channel").map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
          </select>
        </label>
        <h3>Comentarios</h3>
        {task.comments.map((comment) => {
          const user = props.users.find((item) => item.id === comment.userId);
          return <div key={comment.id} className="comment"><div className="meta">{user?.name} · {formatTime(comment.createdAt)}</div>{comment.text}</div>;
        })}
        <form onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; props.onComment(text.trim()); setText(""); }}>
          <label className="field">Comentario<input value={text} onChange={(e) => setText(e.target.value)} /></label>
          <div className="modal-actions">
            <button className="ghost-btn" type="button" onClick={props.onDelete}>Eliminar</button>
            <button className="ghost-btn" type="button" onClick={props.onClose}>Cerrar</button>
            <button className="primary-btn" type="submit">Comentar</button>
          </div>
        </form>
      </div>
    </div>
  );
}

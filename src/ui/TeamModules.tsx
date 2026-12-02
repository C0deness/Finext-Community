import { useMemo, useState } from "react";
import {
  canApproveAbsence,
  canCreateIncident,
  canDecideApprovals,
  canEditKb,
  canEditOkr,
  canPublishRelease,
  canResolveIncident,
  canSeeApprovals,
  canSeeIncidents,
  defaultIncidentAssigneeId,
  getAccess,
  isCeo,
  peopleOnly,
} from "../access";
import type {
  AbsenceKind,
  AbsenceRequest,
  ApprovalRequest,
  CommunityState,
  Incident,
  IncidentPriority,
  KbPage,
  OkrItem,
  ReleaseItem,
  User,
} from "../types";

type SendOp = (op: Record<string, unknown>) => void;

function nameOf(users: User[], id: string | null | undefined) {
  if (!id) return "—";
  return users.find((u) => u.id === id)?.name || "—";
}

function monthDay(value?: string) {
  const raw = String(value || "").trim();
  if (/^\d{2}-\d{2}$/.test(raw)) return raw;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw.slice(5);
  return "";
}

function daysUntil(md: string) {
  if (!md) return 999;
  const now = new Date();
  const year = now.getFullYear();
  let target = new Date(`${year}-${md}T12:00:00`);
  const today = new Date(`${year}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}T12:00:00`);
  if (target < today) target = new Date(`${year + 1}-${md}T12:00:00`);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function Denied({ title, text }: { title: string; text: string }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      <p className="lead">{text}</p>
    </section>
  );
}

export function TodayPanel(props: {
  state: CommunityState;
  me: User;
  onOpenModule: (id: string) => void;
  onOpenChannel?: (id: string) => void;
}) {
  const attendance = (props.state.attendance || []).find((row) => row.userId === props.me.id && !row.outAt);
  const reminders = (props.state.reminders || []).filter((row) => row.userId === props.me.id && !row.done).slice(0, 5);
  const tasks = props.state.tasks.filter((task) => task.assigneeId === props.me.id && task.status !== "done").slice(0, 5);
  const pendingSigns = (props.state.signatures || []).filter((doc) =>
    doc.signers.some((s) => (s.userId === props.me.id || s.email === props.me.email) && s.status === "pending"),
  ).slice(0, 5);
  const today = new Date().toISOString().slice(0, 10);
  const away = (props.state.absences || []).filter((row) =>
    row.status === "approved" && row.startDate <= today && row.endDate >= today,
  );
  const releases = (props.state.releases || []).slice(0, 3);

  return (
    <section className="panel team-panel">
      <header className="header" style={{ padding: 0, border: 0, marginBottom: 12 }}>
        <h2 style={{ flex: 1 }}>Hoy</h2>
      </header>
      <p className="lead">Tu centro de mando Finext: fichaje, pendientes y lo que mueve al equipo.</p>
      <div className="cards team-grid">
        <article className="card">
          <strong>Jornada</strong>
          <p className="meta" style={{ marginTop: 8 }}>{attendance ? `Fichado desde ${new Date(attendance.inAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}` : "Sin fichar ahora"}</p>
        </article>
        <article className="card">
          <strong>Recordatorios</strong>
          <p className="meta" style={{ marginTop: 8 }}>{reminders.length ? reminders.map((r) => r.text).join(" · ") : "Nada pendiente"}</p>
          <button className="ghost-btn" type="button" style={{ marginTop: 8 }} onClick={() => props.onOpenModule("inbox")}>Ver más tarde</button>
        </article>
        <article className="card">
          <strong>Firmas</strong>
          <p className="meta" style={{ marginTop: 8 }}>{pendingSigns.length ? `${pendingSigns.length} por firmar` : "Al día"}</p>
          <button className="ghost-btn" type="button" style={{ marginTop: 8 }} onClick={() => props.onOpenModule("sign")}>Abrir firmas</button>
        </article>
        <article className="card">
          <strong>Tareas</strong>
          <ul className="team-list">
            {tasks.length === 0 && <li className="meta">Sin tareas abiertas</li>}
            {tasks.map((task) => <li key={task.id}>{task.title}</li>)}
          </ul>
          <button className="ghost-btn" type="button" style={{ marginTop: 8 }} onClick={() => props.onOpenModule("tasks")}>Tablero</button>
        </article>
        <article className="card">
          <strong>Ausentes hoy</strong>
          <p className="meta" style={{ marginTop: 8 }}>
            {away.length ? away.map((row) => nameOf(props.state.users, row.userId)).join(", ") : "Todo el equipo disponible"}
          </p>
          <button className="ghost-btn" type="button" style={{ marginTop: 8 }} onClick={() => props.onOpenModule("absences")}>Ausencias</button>
        </article>
        <article className="card">
          <strong>Últimos lanzamientos</strong>
          <ul className="team-list">
            {releases.length === 0 && <li className="meta">Aún no hay releases</li>}
            {releases.map((rel) => <li key={rel.id}>{rel.title}{rel.version ? ` · ${rel.version}` : ""}</li>)}
          </ul>
          <button className="ghost-btn" type="button" style={{ marginTop: 8 }} onClick={() => props.onOpenModule("releases")}>Sala de lanzamientos</button>
        </article>
      </div>
    </section>
  );
}

export function DirectoryPanel(props: {
  state: CommunityState;
  me: User;
  onSend: SendOp;
  onToast: (msg: string) => void;
}) {
  const people = peopleOnly(props.state.users);
  const areas = props.state.areas || [];
  const [selectedId, setSelectedId] = useState(props.me.id);
  const selected = people.find((u) => u.id === selectedId) || props.me;
  const canEditCover = isCeo(props.me) || selected.id === props.me.id;
  const today = new Date().toISOString().slice(0, 10);
  const absence = (props.state.absences || []).find((row) =>
    row.userId === selected.id && row.status === "approved" && row.startDate <= today && row.endDate >= today,
  );

  return (
    <section className="panel team-panel">
      <h2>Directorio</h2>
      <p className="lead">Organigrama vivo: áreas, responsables y quién cubre a quién.</p>
      <div className="team-split">
        <div className="cards">
          {areas.map((area) => {
            const lead = area.leadUserId ? props.state.users.find((u) => u.id === area.leadUserId) : null;
            const members = people.filter((user) =>
              props.state.channels.some((ch) => area.channelIds.includes(ch.id) && ch.memberIds.includes(user.id)),
            );
            return (
              <article key={area.id} className="card">
                <strong>{area.name}</strong>
                <div className="meta" style={{ marginTop: 6 }}>Responsable: {lead?.name || "Sin asignar"}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                  {members.map((user) => (
                    <button key={user.id} className={user.id === selectedId ? "primary-btn" : "ghost-btn"} type="button" style={{ padding: "4px 8px", fontSize: 12 }} onClick={() => setSelectedId(user.id)}>
                      {user.name}
                    </button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
        <article className="card">
          <strong>{selected.name}</strong>
          <div className="meta" style={{ marginTop: 6 }}>{selected.title || "Miembro"} · {selected.email || "sin email"}</div>
          <div className="meta">Tel: {selected.phone || "—"} · TZ: {selected.tz || "—"}</div>
          <div className="meta" style={{ marginTop: 6 }}>
            Cumple: {selected.birthday || "—"} · Aniversario: {selected.hireDate || "—"}
          </div>
          <div className="meta">Cubre: {nameOf(props.state.users, selected.coverUserId)}{absence ? ` · Ausente hasta ${absence.endDate}` : ""}</div>
          {canEditCover && (
            <label className="field" style={{ marginTop: 12 }}>
              Quién cubre
              <select
                value={selected.coverUserId || ""}
                onChange={(e) => {
                  props.onSend({ type: "user.setCover", userId: selected.id, coverUserId: e.target.value || null });
                  props.onToast("Cobertura actualizada");
                }}
              >
                <option value="">Sin cobertura</option>
                {people.filter((u) => u.id !== selected.id).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </label>
          )}
        </article>
      </div>
    </section>
  );
}

export function AbsencesPanel(props: {
  state: CommunityState;
  me: User;
  onSend: SendOp;
  onToast: (msg: string) => void;
}) {
  const [kind, setKind] = useState<AbsenceKind>("vacation");
  const [startDate, setStart] = useState("");
  const [endDate, setEnd] = useState("");
  const [note, setNote] = useState("");
  const rows = [...(props.state.absences || [])].sort((a, b) => b.createdAt - a.createdAt);

  const submit = () => {
    if (!startDate || !endDate) return;
    props.onSend({ type: "absence.create", kind, startDate, endDate, note });
    props.onToast("Ausencia solicitada");
    setNote("");
  };

  return (
    <section className="panel team-panel">
      <h2>Ausencias y vacaciones</h2>
      <p className="lead">Pide tiempo libre y ve quién falta. Los responsables de área y CEO aprueban.</p>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="team-form-row">
          <label className="field">Tipo
            <select value={kind} onChange={(e) => setKind(e.target.value as AbsenceKind)}>
              <option value="vacation">Vacaciones</option>
              <option value="sick">Baja / enfermedad</option>
              <option value="personal">Asuntos propios</option>
              <option value="other">Otro</option>
            </select>
          </label>
          <label className="field">Desde<input type="date" value={startDate} onChange={(e) => setStart(e.target.value)} /></label>
          <label className="field">Hasta<input type="date" value={endDate} onChange={(e) => setEnd(e.target.value)} /></label>
        </div>
        <label className="field">Nota<textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} /></label>
        <button className="primary-btn" type="button" onClick={submit}>Solicitar</button>
      </div>
      <div className="cards">
        {rows.length === 0 && <p className="meta">Sin solicitudes todavía.</p>}
        {rows.map((row: AbsenceRequest) => {
          const canReview = row.status === "pending" && canApproveAbsence(props.me, props.state, row.userId);
          return (
            <article key={row.id} className="card">
              <strong>{nameOf(props.state.users, row.userId)} · {row.kind}</strong>
              <div className="meta" style={{ marginTop: 6 }}>{row.startDate} → {row.endDate} · {row.status}</div>
              {row.note && <p style={{ marginTop: 8 }}>{row.note}</p>}
              <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                {canReview && (
                  <>
                    <button className="primary-btn" type="button" onClick={() => { props.onSend({ type: "absence.review", id: row.id, status: "approved" }); props.onToast("Ausencia aprobada"); }}>Aprobar</button>
                    <button className="ghost-btn" type="button" onClick={() => { props.onSend({ type: "absence.review", id: row.id, status: "rejected" }); props.onToast("Ausencia rechazada"); }}>Rechazar</button>
                  </>
                )}
                {row.userId === props.me.id && (row.status === "pending" || row.status === "approved") && (
                  <button className="ghost-btn" type="button" onClick={() => { props.onSend({ type: "absence.cancel", id: row.id }); props.onToast("Solicitud cancelada"); }}>Cancelar</button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function ApprovalsPanel(props: {
  state: CommunityState;
  me: User;
  onSend: SendOp;
  onToast: (msg: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  if (!canSeeApprovals(props.me, props.state)) {
    return <Denied title="Decisiones" text="Solo CEO y personas designadas pueden ver esta sección." />;
  }
  const rows = [...(props.state.approvals || [])].sort((a, b) => b.createdAt - a.createdAt);
  const canDecide = canDecideApprovals(props.me, props.state);

  return (
    <section className="panel team-panel">
      <h2>Decisiones / Aprobaciones</h2>
      <p className="lead">Cola cerrada para CEO y designados. Contratos, gastos y accesos sin mezclar con Firmas PDF.</p>
      <div className="card" style={{ marginBottom: 16 }}>
        <label className="field">Título<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="¿Aprobamos X?" /></label>
        <label className="field">Detalle<textarea value={detail} onChange={(e) => setDetail(e.target.value)} rows={3} /></label>
        <button className="primary-btn" type="button" disabled={!title.trim()} onClick={() => {
          props.onSend({ type: "approval.create", title, detail });
          setTitle(""); setDetail("");
          props.onToast("Decisión creada");
        }}>Nueva decisión</button>
      </div>
      <div className="cards">
        {rows.map((row: ApprovalRequest) => (
          <article key={row.id} className="card">
            <strong>{row.title}</strong>
            <div className="meta" style={{ marginTop: 6 }}>{nameOf(props.state.users, row.createdBy)} · {row.status}</div>
            {row.detail && <p style={{ marginTop: 8 }}>{row.detail}</p>}
            {row.status === "open" && canDecide && (
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <button className="primary-btn" type="button" onClick={() => { props.onSend({ type: "approval.decide", id: row.id, status: "approved" }); props.onToast("Aprobado"); }}>Sí</button>
                <button className="ghost-btn" type="button" onClick={() => { props.onSend({ type: "approval.decide", id: row.id, status: "rejected" }); props.onToast("Rechazado"); }}>No</button>
              </div>
            )}
            {row.decisionNote && <p className="meta" style={{ marginTop: 8 }}>{row.decisionNote}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}

export function KnowledgePanel(props: {
  state: CommunityState;
  me: User;
  onSend: SendOp;
  onToast: (msg: string) => void;
}) {
  const canEdit = canEditKb(props.me, props.state);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [areaId, setAreaId] = useState("");
  const pages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...(props.state.kbPages || [])]
      .filter((page) => !q || `${page.title} ${page.body} ${page.tags.join(" ")}`.toLowerCase().includes(q))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [props.state.kbPages, query]);
  const selected = pages.find((p) => p.id === selectedId) || null;

  const startNew = () => {
    setSelectedId(null);
    setTitle("");
    setBody("");
    setAreaId("");
  };

  const openPage = (page: KbPage) => {
    setSelectedId(page.id);
    setTitle(page.title);
    setBody(page.body);
    setAreaId(page.areaId || "");
  };

  return (
    <section className="panel team-panel">
      <header className="header" style={{ padding: 0, border: 0, marginBottom: 12, gap: 8, flexWrap: "wrap" }}>
        <h2 style={{ flex: 1 }}>Base de conocimiento</h2>
        <input className="search-input" style={{ maxWidth: 220 }} placeholder="Buscar" value={query} onChange={(e) => setQuery(e.target.value)} />
        {canEdit && <button className="primary-btn" type="button" onClick={startNew}>Nueva página</button>}
      </header>
      <p className="lead">Políticas, how-to y onboarding por área. Aquí se busca; el chat no es el archivo.</p>
      <div className="team-split">
        <div className="cards">
          {pages.length === 0 && <p className="meta">Aún no hay páginas.</p>}
          {pages.map((page) => (
            <button key={page.id} type="button" className={`card team-card-btn${page.id === selectedId ? " on" : ""}`} onClick={() => openPage(page)}>
              <strong>{page.title}</strong>
              <div className="meta" style={{ marginTop: 6 }}>Actualizado {new Date(page.updatedAt).toLocaleDateString("es-ES")}</div>
            </button>
          ))}
        </div>
        <div className="card">
          {canEdit ? (
            <>
              <label className="field">Título<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
              <label className="field">Área
                <select value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                  <option value="">General</option>
                  {(props.state.areas || []).map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
                </select>
              </label>
              <label className="field">Contenido<textarea value={body} onChange={(e) => setBody(e.target.value)} rows={14} placeholder="Markdown simple / texto" /></label>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="primary-btn" type="button" disabled={!title.trim()} onClick={() => {
                  props.onSend({ type: "kb.upsert", id: selectedId || undefined, title, body, areaId: areaId || null });
                  props.onToast("Página guardada");
                }}>Guardar</button>
                {selectedId && (
                  <button className="ghost-btn danger" type="button" onClick={() => {
                    props.onSend({ type: "kb.delete", id: selectedId });
                    startNew();
                    props.onToast("Página eliminada");
                  }}>Eliminar</button>
                )}
              </div>
            </>
          ) : (
            <>
              <strong>{selected?.title || "Selecciona una página"}</strong>
              <pre className="team-pre">{selected?.body || "Solo lectura. Pide a un editor o CEO si necesitas cambios."}</pre>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export function IncidentsPanel(props: {
  state: CommunityState;
  me: User;
  onSend: SendOp;
  onToast: (msg: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [priority, setPriority] = useState<IncidentPriority>("medium");
  if (!canSeeIncidents(props.me, props.state)) {
    return <Denied title="Incidencias" text="Solo CEO y el equipo de Informática pueden ver esta sección." />;
  }
  const canCreate = canCreateIncident(props.me);
  const canResolve = canResolveIncident(props.me, props.state) || isCeo(props.me);
  const rows = [...(props.state.incidents || [])].sort((a, b) => b.createdAt - a.createdAt);
  const defaultAssignee = defaultIncidentAssigneeId(props.state);

  return (
    <section className="panel team-panel">
      <h2>Incidencias</h2>
      <p className="lead">Tickets internos IT. Los crea dirección; Informática los resuelve (Pablo Puch por defecto).</p>
      {canCreate && (
        <div className="card" style={{ marginBottom: 16 }}>
          <label className="field">Título<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="field">Detalle<textarea value={detail} onChange={(e) => setDetail(e.target.value)} rows={3} /></label>
          <label className="field">Prioridad
            <select value={priority} onChange={(e) => setPriority(e.target.value as IncidentPriority)}>
              <option value="low">Baja</option>
              <option value="medium">Media</option>
              <option value="high">Alta</option>
              <option value="critical">Crítica</option>
            </select>
          </label>
          <button className="primary-btn" type="button" disabled={!title.trim()} onClick={() => {
            props.onSend({ type: "incident.create", title, detail, priority, assigneeId: defaultAssignee });
            setTitle(""); setDetail("");
            props.onToast("Incidencia creada");
          }}>Crear incidencia</button>
        </div>
      )}
      <div className="cards">
        {rows.map((row: Incident) => (
          <article key={row.id} className="card">
            <strong>{row.title}</strong>
            <div className="meta" style={{ marginTop: 6 }}>{row.priority} · {row.status} · Asignado: {nameOf(props.state.users, row.assigneeId)}</div>
            {row.detail && <p style={{ marginTop: 8 }}>{row.detail}</p>}
            {canResolve && (
              <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                {(["open", "in_progress", "resolved", "closed"] as const).filter((s) => s !== row.status).map((status) => (
                  <button key={status} className="ghost-btn" type="button" onClick={() => {
                    props.onSend({ type: "incident.update", id: row.id, status });
                    props.onToast(`Estado: ${status}`);
                  }}>{status}</button>
                ))}
              </div>
            )}
            <ul className="team-list" style={{ marginTop: 10 }}>
              {row.comments.slice(-3).map((c) => <li key={c.id}><span className="meta">{nameOf(props.state.users, c.userId)}:</span> {c.text}</li>)}
            </ul>
            {(canResolve || canSeeIncidents(props.me, props.state)) && (
              <CommentBox onSubmit={(text) => {
                props.onSend({ type: "incident.update", id: row.id, comment: text });
                props.onToast("Comentario añadido");
              }} />
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function CommentBox({ onSubmit }: { onSubmit: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
      <input className="search-input" style={{ flex: 1 }} placeholder="Comentar" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="ghost-btn" type="button" disabled={!text.trim()} onClick={() => { onSubmit(text.trim()); setText(""); }}>Enviar</button>
    </div>
  );
}

export function ReleasesPanel(props: {
  state: CommunityState;
  me: User;
  onSend: SendOp;
  onToast: (msg: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [version, setVersion] = useState("");
  const [environment, setEnv] = useState("producción");
  const [notes, setNotes] = useState("");
  const canPublish = canPublishRelease(props.me, props.state);
  const rows = [...(props.state.releases || [])].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <section className="panel team-panel">
      <h2>Sala de lanzamientos</h2>
      <p className="lead">Changelog interno: qué evolucionó, en qué entorno y quién. Todo el equipo celebra el progreso.</p>
      {canPublish && (
        <div className="card" style={{ marginBottom: 16 }}>
          <label className="field">Título<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Finext Community 1.14" /></label>
          <div className="team-form-row">
            <label className="field">Versión<input value={version} onChange={(e) => setVersion(e.target.value)} /></label>
            <label className="field">Entorno<input value={environment} onChange={(e) => setEnv(e.target.value)} /></label>
          </div>
          <label className="field">Notas<textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} /></label>
          <button className="primary-btn" type="button" disabled={!title.trim()} onClick={() => {
            props.onSend({ type: "release.create", title, version, environment, notes, postChannel: "anuncios" });
            setTitle(""); setVersion(""); setNotes("");
            props.onToast("Lanzamiento publicado");
          }}>Publicar lanzamiento</button>
        </div>
      )}
      <div className="cards">
        {rows.map((row: ReleaseItem) => (
          <article key={row.id} className="card">
            <strong>{row.title}</strong>
            <div className="meta" style={{ marginTop: 6 }}>
              {row.version || "sin versión"} · {row.environment} · {nameOf(props.state.users, row.createdBy)} · {new Date(row.createdAt).toLocaleString("es-ES")}
            </div>
            {row.notes && <p style={{ marginTop: 8 }}>{row.notes}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}

export function BirthdaysPanel(props: { state: CommunityState }) {
  const people = peopleOnly(props.state.users);
  const upcoming = people
    .map((user) => {
      const b = monthDay(user.birthday);
      const h = monthDay(user.hireDate);
      return [
        b ? { user, kind: "cumpleaños" as const, md: b, days: daysUntil(b) } : null,
        h ? { user, kind: "aniversario" as const, md: h, days: daysUntil(h) } : null,
      ];
    })
    .flat()
    .filter(Boolean)
    .sort((a, b) => (a!.days - b!.days))
    .slice(0, 40) as { user: User; kind: "cumpleaños" | "aniversario"; md: string; days: number }[];

  return (
    <section className="panel team-panel">
      <h2>Cumples y aniversarios</h2>
      <p className="lead">Próximos 30–40 días. El día correspondiente se publica automáticamente en anuncios.</p>
      <div className="cards">
        {upcoming.length === 0 && <p className="meta">Añade fecha de cumpleaños o aniversario en tu perfil.</p>}
        {upcoming.map((item) => (
          <article key={`${item.kind}-${item.user.id}`} className="card">
            <strong>{item.user.name}</strong>
            <div className="meta" style={{ marginTop: 6 }}>
              {item.kind} · {item.md} · {item.days === 0 ? "hoy" : `en ${item.days} día${item.days === 1 ? "" : "s"}`}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

const OKR_METRIC_OPTIONS: { key: string; label: string; unit: string }[] = [
  { key: "finext.formalizadas_q", label: "Finext · formalizadas (trimestre)", unit: "ops" },
  { key: "finext.ops_gestionadas_q", label: "Finext · operaciones gestionadas (trimestre)", unit: "ops" },
  { key: "finext.volumen_formalizado_q", label: "Finext · volumen formalizado € (trimestre)", unit: "€" },
  { key: "finext.conversion_formalizadas_q", label: "Finext · conversión a formalizada %", unit: "%" },
  { key: "finext.colaboradores_activos", label: "Finext · colaboradores activos", unit: "colaboradores" },
  { key: "finext.colaboradores_activos_con_ops_q", label: "Finext · colaboradores con ops (trimestre)", unit: "colaboradores" },
  { key: "community.releases_q", label: "Community · lanzamientos (trimestre)", unit: "releases" },
  { key: "community.firmas_completadas", label: "Community · firmas completadas", unit: "docs" },
  { key: "community.tareas_completadas_ratio", label: "Community · % tareas hechas", unit: "%" },
  { key: "community.perfiles_completos", label: "Community · perfiles con cumple+aniversario", unit: "personas" },
  { key: "community.fichajes_dias_mes", label: "Community · días-persona fichados (mes)", unit: "días" },
  { key: "community.kb_paginas", label: "Community · páginas de conocimiento", unit: "páginas" },
  { key: "community.incidencias_resueltas_q", label: "Community · incidencias resueltas (trimestre)", unit: "tickets" },
];

function formatOkrValue(value: number | null | undefined, unit?: string) {
  if (value == null || !Number.isFinite(value)) return "—";
  if (unit === "€") return `${Math.round(value).toLocaleString("es-ES")} €`;
  if (unit === "%") return `${value}%`;
  return `${value}${unit ? ` ${unit}` : ""}`;
}

export function OkrsPanel(props: {
  state: CommunityState;
  me: User;
  onSend: SendOp;
  onToast: (msg: string) => void;
}) {
  const canEdit = canEditOkr(props.me, props.state);
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [areaId, setAreaId] = useState("");
  const [metricKey, setMetricKey] = useState(OKR_METRIC_OPTIONS[0].key);
  const [target, setTarget] = useState(100);
  const rows = [...(props.state.okrs || [])].sort((a, b) => b.updatedAt - a.updatedAt);
  const metrics = props.state.okrMetrics;
  const metricMeta = (key?: string | null) => OKR_METRIC_OPTIONS.find((item) => item.key === key);

  return (
    <section className="panel team-panel">
      <header className="header" style={{ padding: 0, border: 0, marginBottom: 12, gap: 8, flexWrap: "wrap" }}>
        <h2 style={{ flex: 1 }}>OKR / Metas</h2>
        <span className="meta">
          {metrics?.syncedAt
            ? `Datos ${new Date(metrics.syncedAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`
            : "Sincronizando…"}
        </span>
      </header>
      <p className="lead">
        El porcentaje se calcula solo con datos reales de Finext (operaciones, volumen, colaboradores) y de Community (lanzamientos, firmas, fichajes…).
      </p>
      {metrics?.error && (
        <p className="meta" style={{ color: "var(--danger)", marginBottom: 12 }}>
          Finext metrics: {metrics.error}. Las metas de Community sí se actualizan; las de panel Finext reintentan cada 5 min.
        </p>
      )}
      {canEdit && (
        <div className="card" style={{ marginBottom: 16 }}>
          <label className="field">Objetivo<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej. Formalizar 120 operaciones" /></label>
          <label className="field">Detalle<textarea value={detail} onChange={(e) => setDetail(e.target.value)} rows={2} /></label>
          <div className="team-form-row">
            <label className="field">Área
              <select value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                <option value="">Grupo</option>
                {(props.state.areas || []).map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
              </select>
            </label>
            <label className="field">Métrica automática
              <select value={metricKey} onChange={(e) => {
                const next = e.target.value;
                setMetricKey(next);
                const meta = OKR_METRIC_OPTIONS.find((item) => item.key === next);
                if (meta?.unit) {/* keep target */}
              }}>
                {OKR_METRIC_OPTIONS.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
              </select>
            </label>
            <label className="field">Meta objetivo
              <input type="number" min={1} value={target} onChange={(e) => setTarget(Number(e.target.value) || 0)} />
            </label>
          </div>
          <button className="primary-btn" type="button" disabled={!title.trim() || !target} onClick={() => {
            const meta = metricMeta(metricKey);
            props.onSend({
              type: "okr.upsert",
              title,
              detail,
              areaId: areaId || null,
              metricKey,
              target,
              unit: meta?.unit || "",
              auto: true,
            });
            setTitle("");
            setDetail("");
            props.onToast("Meta creada · el % se actualizará solo");
          }}>Añadir meta automática</button>
        </div>
      )}
      <div className="cards">
        {rows.map((row: OkrItem) => {
          const area = (props.state.areas || []).find((a) => a.id === row.areaId);
          const meta = metricMeta(row.metricKey);
          return (
            <article key={row.id} className="card">
              <strong>{row.title}</strong>
              <div className="meta" style={{ marginTop: 6 }}>
                {row.quarter} · {area?.name || "Grupo"}
                {row.auto !== false && row.metricKey ? " · automático" : " · manual"}
              </div>
              {row.detail && <p style={{ marginTop: 8 }}>{row.detail}</p>}
              <div className="meta" style={{ marginTop: 8 }}>
                {formatOkrValue(row.current, row.unit || meta?.unit)} / {formatOkrValue(row.target, row.unit || meta?.unit)}
                {meta ? ` · ${meta.label}` : row.metricKey ? ` · ${row.metricKey}` : ""}
              </div>
              <div className="team-progress"><span style={{ width: `${row.progress}%` }} /></div>
              <div className="meta">{row.progress}%</div>
              {canEdit && (
                <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
                  {row.auto !== false && row.metricKey && (
                    <label className="meta" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                      Ajustar meta
                      <input
                        type="number"
                        style={{ width: 90, height: 28, borderRadius: 6, border: "1px solid var(--line)", padding: "0 6px" }}
                        defaultValue={row.target ?? 0}
                        onBlur={(e) => {
                          const next = Number(e.target.value);
                          if (!Number.isFinite(next) || next === row.target) return;
                          props.onSend({
                            type: "okr.upsert",
                            id: row.id,
                            title: row.title,
                            detail: row.detail,
                            areaId: row.areaId,
                            ownerId: row.ownerId,
                            quarter: row.quarter,
                            metricKey: row.metricKey,
                            targetMetricKey: row.targetMetricKey,
                            unit: row.unit,
                            target: next,
                          });
                          props.onToast("Meta objetivo actualizada");
                        }}
                      />
                    </label>
                  )}
                  <button className="ghost-btn danger" type="button" onClick={() => { props.onSend({ type: "okr.delete", id: row.id }); props.onToast("OKR eliminado"); }}>Eliminar</button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function AccessAdminBlock(props: {
  state: CommunityState;
  me: User;
  onSend: SendOp;
  onToast: (msg: string) => void;
}) {
  if (!isCeo(props.me)) return null;
  const access = getAccess(props.state);
  const people = peopleOnly(props.state.users);
  const toggle = (key: "approverUserIds" | "kbEditorUserIds" | "itUserIds", userId: string) => {
    const set = new Set(access[key]);
    if (set.has(userId)) set.delete(userId);
    else set.add(userId);
    props.onSend({
      type: "access.set",
      approverUserIds: key === "approverUserIds" ? [...set] : access.approverUserIds,
      kbEditorUserIds: key === "kbEditorUserIds" ? [...set] : access.kbEditorUserIds,
      itUserIds: key === "itUserIds" ? [...set] : access.itUserIds,
    });
    props.onToast("Permisos actualizados");
  };

  const Group = ({ title, keyName }: { title: string; keyName: "approverUserIds" | "kbEditorUserIds" | "itUserIds" }) => (
    <article className="card">
      <strong>{title}</strong>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
        {people.map((user) => {
          const on = access[keyName].includes(user.id);
          return (
            <button key={user.id} type="button" className={on ? "primary-btn" : "ghost-btn"} style={{ padding: "4px 8px", fontSize: 12 }} onClick={() => toggle(keyName, user.id)}>
              {user.name}
            </button>
          );
        })}
      </div>
    </article>
  );

  return (
    <>
      <h3 style={{ marginTop: 18 }}>Permisos de módulos</h3>
      <p className="meta" style={{ marginBottom: 10 }}>Designa aprobadores, editores de conocimiento y equipo de Informática.</p>
      <div className="cards">
        <Group title="Decisiones (además de CEO)" keyName="approverUserIds" />
        <Group title="Editores base de conocimiento" keyName="kbEditorUserIds" />
        <Group title="Informática (incidencias / releases)" keyName="itUserIds" />
      </div>
    </>
  );
}

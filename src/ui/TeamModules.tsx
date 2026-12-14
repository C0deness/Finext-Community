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
  Announcement,
  ApprovalRequest,
  CommunityState,
  Incident,
  IncidentPriority,
  KbPage,
  OkrItem,
  ReleaseItem,
  User,
} from "../types";
import { ModuleEmpty, ModulePage } from "./ModulePage";
import { IconAnnounce, IconBook, IconCheck, IconGraduate } from "./icons";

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
    <ModulePage title={title} lead="Acceso restringido">
      <ModuleEmpty title="Sin permiso" text={text} />
    </ModulePage>
  );
}

export { DailyDashboard as TodayPanel } from "./DailyDashboard";

function areaOfUser(state: CommunityState, userId: string) {
  return (state.areas || []).find((area) =>
    state.channels.some((ch) => area.channelIds.includes(ch.id) && ch.memberIds.includes(userId)),
  ) || null;
}

function presenceLabel(presence: User["presence"]) {
  if (presence === "online") return "En línea";
  if (presence === "away") return "Ausente";
  return "Desconectado";
}

export function AnnouncementsPanel(props: {
  state: CommunityState;
  me: User;
  onSend: SendOp;
  onToast: (msg: string) => void;
  onOpenChannel?: (id: string) => void;
}) {
  const canPublish = isCeo(props.me);
  const today = new Date().toISOString().slice(0, 10);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [requireAck, setRequireAck] = useState(true);
  const [pinned, setPinned] = useState(false);
  const peopleCount = peopleOnly(props.state.users).length || 1;

  const rows = useMemo(() => {
    return [...(props.state.announcements || [])]
      .filter((row) => !row.expiresAt || row.expiresAt >= today)
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt);
  }, [props.state.announcements, today]);

  const selected = rows.find((row) => row.id === selectedId) || rows[0] || null;
  const unreadAck = rows.filter((row) => row.requireAck && !row.ackUserIds.includes(props.me.id)).length;

  const startCompose = () => {
    setComposing(true);
    setSelectedId(null);
    setTitle("");
    setBody("");
    setRequireAck(true);
    setPinned(false);
  };

  const openRow = (row: Announcement) => {
    setComposing(false);
    setSelectedId(row.id);
  };

  return (
    <ModulePage
      className="team-panel"
      title="Anuncios"
      lead="Comunicados oficiales del grupo. Los importantes piden confirmación de lectura."
      crumbs={["Empresa", "Anuncios"]}
      actions={(
        <>
          {unreadAck > 0 && <span className="meta">{unreadAck} sin confirmar</span>}
          {canPublish && <button className="primary-btn" type="button" onClick={startCompose}>Nuevo anuncio</button>}
          {props.onOpenChannel && (
            <button className="ghost-btn" type="button" onClick={() => props.onOpenChannel?.("c-anuncios")}>Ver #anuncios</button>
          )}
        </>
      )}
    >
      <div className="team-split">
        <div className="cards ann-list">
          {rows.length === 0 && <p className="meta">Todavía no hay anuncios.</p>}
          {rows.map((row) => {
            const acked = row.ackUserIds.includes(props.me.id);
            const active = !composing && selected?.id === row.id;
            return (
              <button
                key={row.id}
                type="button"
                className={`card team-card-btn ann-card${active ? " on" : ""}${row.requireAck && !acked ? " needs-ack" : ""}`}
                onClick={() => openRow(row)}
              >
                <div className="ann-card-top">
                  <strong>{row.title}</strong>
                  {row.pinned ? <span className="ann-pill">Fijado</span> : null}
                </div>
                <div className="meta" style={{ marginTop: 6 }}>
                  {nameOf(props.state.users, row.createdBy)} · {new Date(row.createdAt).toLocaleDateString("es-ES")}
                  {row.requireAck ? ` · ${row.ackUserIds.length}/${peopleCount} leídos` : ""}
                </div>
                {row.requireAck && !acked && <span className="ann-pending">Pendiente de confirmar</span>}
              </button>
            );
          })}
        </div>

        <article className="card ann-detail">
          {composing && canPublish ? (
            <>
              <strong>Nuevo anuncio</strong>
              <label className="field" style={{ marginTop: 12 }}>
                Título
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Asunto del comunicado" />
              </label>
              <label className="field">
                Contenido
                <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={12} placeholder="Texto del anuncio" />
              </label>
              <div className="ann-flags">
                <label><input type="checkbox" checked={requireAck} onChange={(e) => setRequireAck(e.target.checked)} /> Pedir confirmación de lectura</label>
                <label><input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} /> Fijar arriba</label>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                <button
                  className="primary-btn"
                  type="button"
                  disabled={!title.trim() || !body.trim()}
                  onClick={() => {
                    props.onSend({ type: "announcement.create", title, body, requireAck, pinned });
                    props.onToast("Anuncio publicado");
                    setComposing(false);
                  }}
                >
                  Publicar
                </button>
                <button className="ghost-btn" type="button" onClick={() => setComposing(false)}>Cancelar</button>
              </div>
            </>
          ) : selected ? (
            <>
              <div className="ann-card-top">
                <strong>{selected.title}</strong>
                {selected.pinned ? <span className="ann-pill">Fijado</span> : null}
              </div>
              <div className="meta" style={{ marginTop: 8 }}>
                {nameOf(props.state.users, selected.createdBy)} · {new Date(selected.createdAt).toLocaleString("es-ES")}
                {selected.requireAck ? ` · ${selected.ackUserIds.length}/${peopleCount} confirmaciones` : ""}
              </div>
              <pre className="team-pre">{selected.body}</pre>
              <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
                {selected.requireAck && !selected.ackUserIds.includes(props.me.id) && (
                  <button
                    className="primary-btn"
                    type="button"
                    onClick={() => {
                      props.onSend({ type: "announcement.ack", id: selected.id });
                      props.onToast("Lectura confirmada");
                    }}
                  >
                    <IconCheck size={14} /> He leído
                  </button>
                )}
                {selected.requireAck && selected.ackUserIds.includes(props.me.id) && (
                  <span className="ann-acked"><IconCheck size={14} /> Confirmado</span>
                )}
                {canPublish && (
                  <>
                    <button
                      className="ghost-btn"
                      type="button"
                      onClick={() => {
                        props.onSend({ type: "announcement.update", id: selected.id, pinned: !selected.pinned });
                        props.onToast(selected.pinned ? "Anuncio desfijado" : "Anuncio fijado");
                      }}
                    >
                      {selected.pinned ? "Desfijar" : "Fijar"}
                    </button>
                    <button
                      className="ghost-btn danger"
                      type="button"
                      onClick={() => {
                        props.onSend({ type: "announcement.delete", id: selected.id });
                        setSelectedId(null);
                        props.onToast("Anuncio eliminado");
                      }}
                    >
                      Eliminar
                    </button>
                  </>
                )}
              </div>
            </>
          ) : (
            <ModuleEmpty
              title="Sin anuncios"
              text="Cuando dirección publique un comunicado, aparecerá aquí."
              icon={<IconAnnounce size={28} />}
            />
          )}
        </article>
      </div>
    </ModulePage>
  );
}

export function DirectoryPanel(props: {
  state: CommunityState;
  me: User;
  onSend: SendOp;
  onToast: (msg: string) => void;
  onChat?: (userId: string) => void;
}) {
  const people = peopleOnly(props.state.users);
  const areas = props.state.areas || [];
  const [selectedId, setSelectedId] = useState(props.me.id);
  const [query, setQuery] = useState("");
  const [areaFilter, setAreaFilter] = useState("all");
  const [presenceFilter, setPresenceFilter] = useState<"all" | "online" | "away" | "offline">("all");
  const selected = people.find((u) => u.id === selectedId) || props.me;
  const canEditCover = isCeo(props.me) || selected.id === props.me.id;
  const today = new Date().toISOString().slice(0, 10);
  const absence = (props.state.absences || []).find((row) =>
    row.userId === selected.id && row.status === "approved" && row.startDate <= today && row.endDate >= today,
  );
  const selectedArea = areaOfUser(props.state, selected.id);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people
      .filter((user) => {
        if (presenceFilter !== "all" && user.presence !== presenceFilter) return false;
        if (areaFilter !== "all") {
          const area = areaOfUser(props.state, user.id);
          if (!area || area.id !== areaFilter) return false;
        }
        if (!q) return true;
        const hay = `${user.name} ${user.title || ""} ${user.email || ""} ${user.status || ""}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        const rank = (p: User["presence"]) => (p === "online" ? 0 : p === "away" ? 1 : 2);
        const byPresence = rank(a.presence) - rank(b.presence);
        return byPresence || a.name.localeCompare(b.name, "es");
      });
  }, [people, query, areaFilter, presenceFilter, props.state]);

  const onlineCount = people.filter((u) => u.presence === "online").length;

  return (
    <ModulePage
      className="team-panel"
      title="Directorio"
      lead="Quién es quién: área, rol, presencia y cobertura."
      crumbs={["Empresa", "Directorio"]}
      actions={(
        <>
          <span className="meta">{onlineCount} en línea · {people.length} personas</span>
          <input
            className="search-input"
            style={{ maxWidth: 220 }}
            placeholder="Buscar persona"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </>
      )}
    >
      <div className="dir-toolbar">
        <select value={areaFilter} onChange={(e) => setAreaFilter(e.target.value)} aria-label="Filtrar por área">
          <option value="all">Todas las áreas</option>
          {areas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
        </select>
        <div className="dir-presence-filters" role="group" aria-label="Presencia">
          {([
            ["all", "Todos"],
            ["online", "En línea"],
            ["away", "Ausente"],
            ["offline", "Fuera"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={presenceFilter === id ? "ghost-btn on" : "ghost-btn"}
              onClick={() => setPresenceFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="team-split dir-layout">
        <div className="dir-people">
          {filtered.length === 0 && <p className="meta">Nadie coincide con el filtro.</p>}
          {filtered.map((user) => {
            const area = areaOfUser(props.state, user.id);
            const awayNow = (props.state.absences || []).some((row) =>
              row.userId === user.id && row.status === "approved" && row.startDate <= today && row.endDate >= today,
            );
            return (
              <button
                key={user.id}
                type="button"
                className={`dir-person${user.id === selected.id ? " on" : ""}`}
                onClick={() => setSelectedId(user.id)}
              >
                <span className="dir-avatar" style={{ background: user.color }} aria-hidden>
                  {(user.name.split(/\s+/)[0] || "?")[0]?.toUpperCase()}
                  <i className={`presence-dot ${user.presence}`} />
                </span>
                <span className="dir-person-copy">
                  <strong>{user.name}</strong>
                  <em>{user.title || "Miembro"}{area ? ` · ${area.name}` : ""}</em>
                  {awayNow ? <span className="dir-away-tag">De vacaciones / baja</span> : null}
                </span>
              </button>
            );
          })}
        </div>

        <article className="card dir-detail">
          <header className="dir-detail-head">
            <span className="dir-avatar lg" style={{ background: selected.color }} aria-hidden>
              {(selected.name.split(/\s+/)[0] || "?")[0]?.toUpperCase()}
              <i className={`presence-dot ${selected.presence}`} />
            </span>
            <div>
              <strong>{selected.name}</strong>
              <div className="meta">{selected.title || "Miembro"} · {presenceLabel(selected.presence)}</div>
              {selected.status ? <div className="meta">{selected.statusEmoji ? `${selected.statusEmoji} ` : ""}{selected.status}</div> : null}
            </div>
          </header>
          <dl className="dir-facts">
            <div><dt>Área</dt><dd>{selectedArea?.name || "Sin área"}</dd></div>
            <div><dt>Email</dt><dd>{selected.email || "—"}</dd></div>
            <div><dt>Teléfono</dt><dd>{selected.phone || "—"}</dd></div>
            <div><dt>Zona horaria</dt><dd>{selected.tz || "—"}</dd></div>
            <div><dt>Cumpleaños</dt><dd>{selected.birthday || "—"}</dd></div>
            <div><dt>Aniversario</dt><dd>{selected.hireDate || "—"}</dd></div>
            <div><dt>Cubre</dt><dd>{nameOf(props.state.users, selected.coverUserId)}{absence ? ` · ausente hasta ${absence.endDate}` : ""}</dd></div>
          </dl>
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
          {props.onChat && selected.id !== props.me.id && (
            <button className="primary-btn" type="button" style={{ marginTop: 14 }} onClick={() => props.onChat?.(selected.id)}>
              Enviar mensaje
            </button>
          )}
        </article>
      </div>
    </ModulePage>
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
    <ModulePage className="team-panel" title="Ausencias y vacaciones" lead="Pide tiempo libre y ve quién falta. Los responsables de área y CEO aprueban.">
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
    </ModulePage>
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
    <ModulePage className="team-panel" title="Decisiones / Aprobaciones" lead="Cola cerrada para CEO y designados. Contratos, gastos y accesos sin mezclar con Firmas PDF.">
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
    </ModulePage>
  );
}

type KbCategory = "all" | "politica" | "sop" | "faq" | "otro";

function kbCategory(page: KbPage): Exclude<KbCategory, "all"> {
  const hay = `${page.title} ${(page.tags || []).join(" ")}`.toLowerCase();
  if (/pol[ií]tica|rgpd|seguridad|norma|compliance|datos/.test(hay)) return "politica";
  if (/faq|pregunta|dudas|\?/.test(hay)) return "faq";
  if (/sop|how-?to|flujo|procedimiento|glosario|onboarding|operaci|checklist/.test(hay)) return "sop";
  return "otro";
}

const KB_CATEGORY_LABEL: Record<KbCategory, string> = {
  all: "Todas",
  politica: "Políticas",
  sop: "SOP / How-to",
  faq: "FAQ",
  otro: "Otras",
};

export function KnowledgePanel(props: {
  state: CommunityState;
  me: User;
  onSend: SendOp;
  onToast: (msg: string) => void;
  onOpenLearning?: () => void;
}) {
  const canEdit = canEditKb(props.me, props.state);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<KbCategory>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [areaId, setAreaId] = useState("");
  const [tagsText, setTagsText] = useState("");

  const pages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...(props.state.kbPages || [])]
      .filter((page) => {
        if (category !== "all" && kbCategory(page) !== category) return false;
        if (!q) return true;
        return `${page.title} ${page.body} ${(page.tags || []).join(" ")}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [props.state.kbPages, query, category]);

  const selected = pages.find((p) => p.id === selectedId) || pages[0] || null;

  const startNew = () => {
    setSelectedId(null);
    setEditing(true);
    setTitle("");
    setBody("");
    setAreaId("");
    setTagsText(category === "politica" || category === "sop" || category === "faq" ? category : "");
  };

  const openPage = (page: KbPage, edit = false) => {
    setSelectedId(page.id);
    setTitle(page.title);
    setBody(page.body);
    setAreaId(page.areaId || "");
    setTagsText((page.tags || []).join(", "));
    setEditing(edit && canEdit);
  };

  const counts = useMemo(() => {
    const all = props.state.kbPages || [];
    return {
      all: all.length,
      politica: all.filter((p) => kbCategory(p) === "politica").length,
      sop: all.filter((p) => kbCategory(p) === "sop").length,
      faq: all.filter((p) => kbCategory(p) === "faq").length,
      otro: all.filter((p) => kbCategory(p) === "otro").length,
    };
  }, [props.state.kbPages]);

  return (
    <ModulePage
      className="team-panel"
      title="Base de conocimiento"
      lead="Políticas, SOP y FAQ por área. Lo estable vive aquí; el chat no es el archivo."
      crumbs={["Empresa", "Conocimiento"]}
      actions={(
        <>
          <input className="search-input" style={{ maxWidth: 220 }} placeholder="Buscar" value={query} onChange={(e) => setQuery(e.target.value)} />
          {props.onOpenLearning && (
            <button className="ghost-btn" type="button" onClick={props.onOpenLearning}>
              <IconGraduate size={14} /> Recursos Didácticos
            </button>
          )}
          {canEdit && <button className="primary-btn" type="button" onClick={startNew}>Nueva página</button>}
        </>
      )}
      tabs={(
        <div className="kb-tabs" role="tablist" aria-label="Categorías">
          {(Object.keys(KB_CATEGORY_LABEL) as KbCategory[]).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={category === id}
              className={category === id ? "on" : undefined}
              onClick={() => setCategory(id)}
            >
              {KB_CATEGORY_LABEL[id]}
              <em>{counts[id]}</em>
            </button>
          ))}
        </div>
      )}
    >
      <div className="team-split">
        <div className="cards">
          {pages.length === 0 && <p className="meta">Aún no hay páginas en esta categoría.</p>}
          {pages.map((page) => (
            <button
              key={page.id}
              type="button"
              className={`card team-card-btn${page.id === selected?.id && !editing ? " on" : ""}${page.id === selectedId && editing ? " on" : ""}`}
              onClick={() => openPage(page, false)}
            >
              <div className="ann-card-top">
                <strong>{page.title}</strong>
                <span className="ann-pill soft">{KB_CATEGORY_LABEL[kbCategory(page)]}</span>
              </div>
              <div className="meta" style={{ marginTop: 6 }}>
                Actualizado {new Date(page.updatedAt).toLocaleDateString("es-ES")}
                {(page.tags || []).length ? ` · ${(page.tags || []).slice(0, 3).join(", ")}` : ""}
              </div>
            </button>
          ))}
        </div>
        <div className="card">
          {editing && canEdit ? (
            <>
              <label className="field">Título<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
              <div className="team-form-row">
                <label className="field">Área
                  <select value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                    <option value="">General</option>
                    {(props.state.areas || []).map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
                  </select>
                </label>
                <label className="field">Etiquetas
                  <input value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="politica, sop, faq…" />
                </label>
              </div>
              <label className="field">Contenido<textarea value={body} onChange={(e) => setBody(e.target.value)} rows={14} placeholder="Markdown simple / texto" /></label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button className="primary-btn" type="button" disabled={!title.trim()} onClick={() => {
                  const tags = tagsText.split(/[,#]/).map((t) => t.trim()).filter(Boolean);
                  props.onSend({
                    type: "kb.upsert",
                    id: selectedId || undefined,
                    title,
                    body,
                    areaId: areaId || null,
                    tags,
                  });
                  props.onToast("Página guardada");
                  setEditing(false);
                }}>Guardar</button>
                <button className="ghost-btn" type="button" onClick={() => setEditing(false)}>Cancelar</button>
                {selectedId && (
                  <button className="ghost-btn danger" type="button" onClick={() => {
                    props.onSend({ type: "kb.delete", id: selectedId });
                    startNew();
                    setEditing(false);
                    props.onToast("Página eliminada");
                  }}>Eliminar</button>
                )}
              </div>
            </>
          ) : selected ? (
            <>
              <div className="ann-card-top">
                <strong>{selected.title}</strong>
                <span className="ann-pill soft">{KB_CATEGORY_LABEL[kbCategory(selected)]}</span>
              </div>
              <div className="meta" style={{ marginTop: 8 }}>
                {nameOf(props.state.users, selected.updatedBy)} · {new Date(selected.updatedAt).toLocaleString("es-ES")}
                {(selected.tags || []).length ? ` · ${selected.tags.join(", ")}` : ""}
              </div>
              <pre className="team-pre">{selected.body}</pre>
              {canEdit && (
                <button className="ghost-btn" type="button" style={{ marginTop: 12 }} onClick={() => openPage(selected, true)}>
                  Editar página
                </button>
              )}
              {props.onOpenLearning && (
                <p className="meta" style={{ marginTop: 14 }}>
                  ¿Prefieres vídeo? Abre <button type="button" className="linkish" onClick={props.onOpenLearning}>Recursos Didácticos</button>.
                </p>
              )}
            </>
          ) : (
            <ModuleEmpty
              title="Selecciona una página"
              text="Políticas, procedimientos y FAQ del grupo viven aquí."
              icon={<IconBook size={28} />}
            />
          )}
        </div>
      </div>
    </ModulePage>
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
    <ModulePage className="team-panel" title="Incidencias" lead="Tickets internos IT. Los crea dirección; Informática los resuelve (Pablo Puch por defecto).">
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
    </ModulePage>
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
    <ModulePage className="team-panel" title="Sala de lanzamientos" lead="Changelog interno: qué evolucionó, en qué entorno y quién. Todo el equipo celebra el progreso.">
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
    </ModulePage>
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
    <ModulePage className="team-panel" title="Cumples y aniversarios" lead="Próximos 30–40 días. El día correspondiente se publica automáticamente en anuncios.">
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
    </ModulePage>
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
    <ModulePage
      className="team-panel"
      title="OKR / Metas"
      lead="El porcentaje se calcula solo con datos reales de Finext (operaciones, volumen, colaboradores) y de Community (lanzamientos, firmas, fichajes…)."
      actions={(
        <span className="meta">
          {metrics?.syncedAt
            ? `Datos ${new Date(metrics.syncedAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`
            : "Sincronizando…"}
        </span>
      )}
    >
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
    </ModulePage>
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

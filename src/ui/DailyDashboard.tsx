import { useMemo, type ReactNode } from "react";
import type { CommunityState, Task, User } from "../types";
import { collectActivity, mentionsMe } from "./RailPanels";
import { ModulePage } from "./ModulePage";
import {
  IconAbsence,
  IconAnnounce,
  IconBell,
  IconBook,
  IconCheck,
  IconClock,
  IconDirectory,
  IconGraduate,
  IconLater,
  IconRocket,
  IconSign,
  IconTasks,
  IconToday,
} from "./icons";

type OpenModule =
  | "inbox"
  | "tasks"
  | "sign"
  | "absences"
  | "releases"
  | "approvals"
  | "learning"
  | "okrs"
  | "announcements"
  | "directory"
  | "kb";

type Props = {
  state: CommunityState;
  me: User;
  onOpenModule: (id: OpenModule | string) => void;
  onOpenChannel?: (id: string, messageId?: string) => void;
};

function nameOf(users: User[], id: string | null | undefined) {
  if (!id) return "—";
  return users.find((u) => u.id === id)?.name || "—";
}

function startOfDay(ts = Date.now()) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function dayKey(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function weekdayLabel(ts: number) {
  return new Date(ts).toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "");
}

function formatClock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h <= 0) return `${m} min`;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

function greet(name: string) {
  const hour = new Date().getHours();
  const first = name.split(/\s+/)[0] || name;
  if (hour < 12) return `Buenos días, ${first}`;
  if (hour < 19) return `Buenas tardes, ${first}`;
  return `Buenas noches, ${first}`;
}

function unreadInChannel(state: CommunityState, channelId: string, meId: string) {
  const readAt = state.reads[`${meId}:${channelId}`] ?? 0;
  return state.messages.filter(
    (message) =>
      message.channelId === channelId
      && !message.parentId
      && !message.deleted
      && message.userId !== meId
      && message.createdAt > readAt,
  ).length;
}

type Notice = {
  id: string;
  tone: "danger" | "warn" | "info" | "ok";
  title: string;
  detail: string;
  actionLabel: string;
  onAction: () => void;
  icon: ReactNode;
};

function DonutChart(props: {
  segments: { value: number; color: string; label: string }[];
  center: string;
  sub?: string;
}) {
  const total = props.segments.reduce((sum, s) => sum + s.value, 0) || 1;
  const r = 42;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="dash-donut">
      <svg viewBox="0 0 120 120" className="dash-donut-svg" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--border)" strokeWidth="12" />
        {props.segments.map((seg) => {
          const len = (seg.value / total) * c;
          const node = (
            <circle
              key={seg.label}
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth="12"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
              transform="rotate(-90 60 60)"
            />
          );
          offset += len;
          return node;
        })}
      </svg>
      <div className="dash-donut-center">
        <strong>{props.center}</strong>
        {props.sub ? <span>{props.sub}</span> : null}
      </div>
    </div>
  );
}

function BarChart(props: { bars: { label: string; value: number; mine: number }[] }) {
  const max = Math.max(1, ...props.bars.map((b) => b.value));
  return (
    <div className="dash-bars" role="img" aria-label="Actividad de los últimos 7 días">
      {props.bars.map((bar) => (
        <div key={bar.label} className="dash-bar-col">
          <div className="dash-bar-track">
            <span className="dash-bar-fill" style={{ height: `${(bar.value / max) * 100}%` }} title={`${bar.value} mensajes`} />
            <span className="dash-bar-mine" style={{ height: `${(bar.mine / max) * 100}%` }} title={`${bar.mine} tuyos`} />
          </div>
          <em>{bar.label}</em>
          <b>{bar.value}</b>
        </div>
      ))}
    </div>
  );
}

export function DailyDashboard(props: Props) {
  const { state, me } = props;
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const todayStart = startOfDay(now);

  const myChannels = useMemo(
    () => state.channels.filter((channel) => channel.memberIds.includes(me.id)),
    [state.channels, me.id],
  );

  const unreadTotal = useMemo(
    () => myChannels.reduce((sum, channel) => sum + unreadInChannel(state, channel.id, me.id), 0),
    [myChannels, state, me.id],
  );

  const myTasks = useMemo(
    () => state.tasks.filter((task) => task.assigneeId === me.id),
    [state.tasks, me.id],
  );
  const openTasks = myTasks.filter((task) => task.status !== "done");
  const todoTasks = myTasks.filter((task) => task.status === "todo");
  const doingTasks = myTasks.filter((task) => task.status === "doing");
  const doneTasks = myTasks.filter((task) => task.status === "done");
  const overdueTasks = openTasks.filter((task) => task.due && task.due < today);

  const pendingSigns = (state.signatures || []).filter((doc) =>
    doc.signers.some((s) => (s.userId === me.id || s.email === me.email) && s.status === "pending"),
  );

  const myReminders = (state.reminders || []).filter((row) => row.userId === me.id && !row.done);
  const dueReminders = myReminders.filter((row) => row.at <= now);
  const upcomingReminders = myReminders.filter((row) => row.at > now).sort((a, b) => a.at - b.at).slice(0, 4);

  const attendance = (state.attendance || []).find((row) => row.userId === me.id && !row.outAt);
  const workedTodayMs = (state.attendance || [])
    .filter((row) => row.userId === me.id && row.inAt >= todayStart)
    .reduce((sum, row) => sum + Math.max(0, (row.outAt || now) - row.inAt), 0);

  const away = (state.absences || []).filter(
    (row) => row.status === "approved" && row.startDate <= today && row.endDate >= today,
  );

  const activity = useMemo(() => collectActivity(state, me), [state, me]);
  const unreadActivity = activity.filter((item) => item.at > (state.reads[`${me.id}:activity`] ?? 0));

  const weekBars = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const ts = startOfDay(now - (6 - i) * 86400000);
      return { key: dayKey(ts), ts, label: weekdayLabel(ts), value: 0, mine: 0 };
    });
    const map = new Map(days.map((d) => [d.key, d]));
    const channelIds = new Set(myChannels.map((c) => c.id));
    for (const message of state.messages) {
      if (message.deleted || !channelIds.has(message.channelId)) continue;
      if (message.createdAt < days[0]!.ts) continue;
      const bucket = map.get(dayKey(message.createdAt));
      if (!bucket) continue;
      bucket.value += 1;
      if (message.userId === me.id) bucket.mine += 1;
    }
    return days;
  }, [state.messages, myChannels, me.id, now]);

  const mentionsToday = state.messages.filter(
    (message) =>
      !message.deleted
      && message.userId !== me.id
      && message.createdAt >= todayStart
      && mentionsMe(message.text, me)
      && myChannels.some((c) => c.id === message.channelId),
  ).length;

  const releases = [...(state.releases || [])].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
  const pendingAnnouncements = (state.announcements || []).filter(
    (row) => row.requireAck && !row.ackUserIds.includes(me.id) && (!row.expiresAt || row.expiresAt >= today),
  );

  const notices = useMemo(() => {
    const items: Notice[] = [];
    if (pendingAnnouncements.length) {
      items.push({
        id: "announcements",
        tone: "warn",
        title: `${pendingAnnouncements.length} anuncio${pendingAnnouncements.length > 1 ? "s" : ""} por confirmar`,
        detail: pendingAnnouncements.slice(0, 2).map((a) => a.title).join(" · "),
        actionLabel: "Abrir anuncios",
        onAction: () => props.onOpenModule("announcements"),
        icon: <IconAnnounce size={16} />,
      });
    }
    if (!attendance) {
      items.push({
        id: "clock",
        tone: "warn",
        title: "Sin fichar",
        detail: "Todavía no has registrado la entrada de hoy.",
        actionLabel: "Ir a fichajes",
        onAction: () => props.onOpenChannel?.("c-fichajes"),
        icon: <IconClock size={16} />,
      });
    }
    if (dueReminders.length) {
      items.push({
        id: "reminders",
        tone: "danger",
        title: `${dueReminders.length} recordatorio${dueReminders.length > 1 ? "s" : ""} pendiente${dueReminders.length > 1 ? "s" : ""}`,
        detail: dueReminders.slice(0, 2).map((r) => r.text).join(" · "),
        actionLabel: "Ver más tarde",
        onAction: () => props.onOpenModule("inbox"),
        icon: <IconLater size={16} />,
      });
    }
    if (pendingSigns.length) {
      items.push({
        id: "signs",
        tone: "warn",
        title: `${pendingSigns.length} firma${pendingSigns.length > 1 ? "s" : ""} por completar`,
        detail: pendingSigns.slice(0, 2).map((d) => d.title).join(" · "),
        actionLabel: "Abrir firmas",
        onAction: () => props.onOpenModule("sign"),
        icon: <IconSign size={16} />,
      });
    }
    if (overdueTasks.length) {
      items.push({
        id: "overdue",
        tone: "danger",
        title: `${overdueTasks.length} tarea${overdueTasks.length > 1 ? "s" : ""} atrasada${overdueTasks.length > 1 ? "s" : ""}`,
        detail: overdueTasks.slice(0, 2).map((t) => t.title).join(" · "),
        actionLabel: "Ver tareas",
        onAction: () => props.onOpenModule("tasks"),
        icon: <IconTasks size={16} />,
      });
    }
    if (unreadActivity.length) {
      items.push({
        id: "activity",
        tone: "info",
        title: `${unreadActivity.length} novedad${unreadActivity.length > 1 ? "es" : ""} en la bandeja`,
        detail: unreadActivity.slice(0, 2).map((a) => a.label).join(" · "),
        actionLabel: "Abrir actividad",
        onAction: () => props.onOpenModule("activity"),
        icon: <IconBell size={16} />,
      });
    }
    if (unreadTotal > 0) {
      items.push({
        id: "unread",
        tone: "info",
        title: `${unreadTotal} mensaje${unreadTotal > 1 ? "s" : ""} sin leer`,
        detail: "Revisa tus canales y mensajes directos.",
        actionLabel: "Ver canales",
        onAction: () => {
          const hottest = myChannels
            .map((channel) => ({ channel, n: unreadInChannel(state, channel.id, me.id) }))
            .sort((a, b) => b.n - a.n)[0];
          if (hottest?.n) props.onOpenChannel?.(hottest.channel.id);
        },
        icon: <IconBell size={16} />,
      });
    }
    if (!items.length) {
      items.push({
        id: "ok",
        tone: "ok",
        title: "Todo al día",
        detail: "Sin urgencias ahora. Buen momento para avanzar en lo importante.",
        actionLabel: "Formaciones",
        onAction: () => props.onOpenModule("learning"),
        icon: <IconCheck size={16} />,
      });
    }
    return items.slice(0, 6);
  }, [
    pendingAnnouncements,
    attendance,
    dueReminders,
    pendingSigns,
    overdueTasks,
    unreadActivity,
    unreadTotal,
    myChannels,
    state,
    me.id,
    props,
  ]);

  const taskSegments = [
    { value: todoTasks.length, color: "#94a3b8", label: "Por hacer" },
    { value: doingTasks.length, color: "#2a85ff", label: "En curso" },
    { value: doneTasks.length, color: "#15803d", label: "Hechas" },
  ];

  const dateLabel = new Date().toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const focusTasks = [...openTasks]
    .sort((a, b) => {
      const aOver = a.due && a.due < today ? 0 : 1;
      const bOver = b.due && b.due < today ? 0 : 1;
      if (aOver !== bOver) return aOver - bOver;
      if (a.status !== b.status) return a.status === "doing" ? -1 : 1;
      return (a.due || "9999").localeCompare(b.due || "9999");
    })
    .slice(0, 6);

  return (
    <ModulePage
      className="team-panel dash-panel"
      title="Panel diario"
      lead={`${greet(me.name)}. Resumen de lo que tienes pendiente y el pulso del espacio.`}
      crumbs={["Inicio", "Panel diario"]}
      actions={(
        <span className="dash-date">
          <IconToday size={14} />
          {dateLabel}
        </span>
      )}
    >
      <div className="dash-kpi-row">
        <Kpi
          label="Sin leer"
          value={String(unreadTotal)}
          hint={mentionsToday ? `${mentionsToday} mención${mentionsToday > 1 ? "es" : ""} hoy` : "Canales y DMs"}
          tone={unreadTotal ? "info" : "neutral"}
          onClick={() => notices.find((n) => n.id === "unread")?.onAction()}
        />
        <Kpi
          label="Tareas abiertas"
          value={String(openTasks.length)}
          hint={overdueTasks.length ? `${overdueTasks.length} atrasada${overdueTasks.length > 1 ? "s" : ""}` : `${doingTasks.length} en curso`}
          tone={overdueTasks.length ? "danger" : openTasks.length ? "warn" : "ok"}
          onClick={() => props.onOpenModule("tasks")}
        />
        <Kpi
          label="Firmas"
          value={String(pendingSigns.length)}
          hint={pendingSigns.length ? "Pendientes de tu firma" : "Al día"}
          tone={pendingSigns.length ? "warn" : "ok"}
          onClick={() => props.onOpenModule("sign")}
        />
        <Kpi
          label="Recordatorios"
          value={String(dueReminders.length)}
          hint={upcomingReminders.length ? `${upcomingReminders.length} próximos` : "Nada vencido"}
          tone={dueReminders.length ? "danger" : "neutral"}
          onClick={() => props.onOpenModule("inbox")}
        />
        <Kpi
          label="Jornada"
          value={attendance ? "Fichado" : "Sin fichar"}
          hint={attendance ? `Desde ${new Date(attendance.inAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })} · ${formatClock(workedTodayMs)}` : "Registra tu entrada"}
          tone={attendance ? "ok" : "warn"}
          onClick={() => props.onOpenChannel?.("c-fichajes")}
        />
      </div>

      <div className="dash-grid">
        <section className="dash-card dash-span-2">
          <header className="dash-card-head">
            <div>
              <h3>Para ti ahora</h3>
              <p className="meta">Avisos útiles según tu carga y prioridades</p>
            </div>
          </header>
          <div className="dash-notices">
            {notices.map((item) => (
              <article key={item.id} className={`dash-notice ${item.tone}`}>
                <span className="dash-notice-ico" aria-hidden>{item.icon}</span>
                <div className="dash-notice-copy">
                  <strong>{item.title}</strong>
                  <p>{item.detail}</p>
                </div>
                <button className="ghost-btn" type="button" onClick={item.onAction}>{item.actionLabel}</button>
              </article>
            ))}
          </div>
        </section>

        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Tus tareas</h3>
              <p className="meta">Distribución por estado</p>
            </div>
            <button className="ghost-btn" type="button" onClick={() => props.onOpenModule("tasks")}>Tablero</button>
          </header>
          <div className="dash-chart-row">
            <DonutChart
              segments={taskSegments}
              center={String(myTasks.length || 0)}
              sub="total"
            />
            <ul className="dash-legend">
              {taskSegments.map((seg) => (
                <li key={seg.label}>
                  <i style={{ background: seg.color }} />
                  <span>{seg.label}</span>
                  <b>{seg.value}</b>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Actividad 7 días</h3>
              <p className="meta">Mensajes en tus canales · barra clara = tuyos</p>
            </div>
          </header>
          <BarChart bars={weekBars} />
        </section>

        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Enfoque</h3>
              <p className="meta">Tareas que conviene empujar hoy</p>
            </div>
          </header>
          <ul className="dash-focus-list">
            {focusTasks.length === 0 && <li className="meta">Sin tareas abiertas. Buen momento para formación o inbox zero.</li>}
            {focusTasks.map((task) => (
              <FocusTask key={task.id} task={task} today={today} onOpen={() => props.onOpenModule("tasks")} />
            ))}
          </ul>
        </section>

        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Equipo hoy</h3>
              <p className="meta">Ausencias y lanzamientos recientes</p>
            </div>
          </header>
          <div className="dash-team-block">
            <div className="dash-mini">
              <span className="dash-mini-ico" aria-hidden><IconAbsence size={14} /></span>
              <div>
                <strong>Ausentes</strong>
                <p className="meta">
                  {away.length
                    ? away.map((row) => nameOf(state.users, row.userId)).join(", ")
                    : "Todo el equipo disponible"}
                </p>
              </div>
              <button className="ghost-btn" type="button" onClick={() => props.onOpenModule("absences")}>Ver</button>
            </div>
            <div className="dash-mini">
              <span className="dash-mini-ico" aria-hidden><IconRocket size={14} /></span>
              <div>
                <strong>Lanzamientos</strong>
                <p className="meta">
                  {releases.length
                    ? releases.map((rel) => `${rel.title}${rel.version ? ` ${rel.version}` : ""}`).join(" · ")
                    : "Sin releases recientes"}
                </p>
              </div>
              <button className="ghost-btn" type="button" onClick={() => props.onOpenModule("releases")}>Sala</button>
            </div>
            {upcomingReminders.length > 0 && (
              <div className="dash-mini">
                <span className="dash-mini-ico" aria-hidden><IconLater size={14} /></span>
                <div>
                  <strong>Próximos recordatorios</strong>
                  <p className="meta">
                    {upcomingReminders.map((r) => `${r.text} (${new Date(r.at).toLocaleString("es-ES", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })})`).join(" · ")}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="dash-shortcuts">
        <button type="button" className="dash-shortcut" onClick={() => props.onOpenModule("announcements")}>
          <IconAnnounce size={16} /> Anuncios
        </button>
        <button type="button" className="dash-shortcut" onClick={() => props.onOpenModule("directory")}>
          <IconDirectory size={16} /> Directorio
        </button>
        <button type="button" className="dash-shortcut" onClick={() => props.onOpenModule("kb")}>
          <IconBook size={16} /> Conocimiento
        </button>
        <button type="button" className="dash-shortcut" onClick={() => props.onOpenModule("learning")}>
          <IconGraduate size={16} /> Recursos
        </button>
        <button type="button" className="dash-shortcut" onClick={() => props.onOpenModule("tasks")}>
          <IconTasks size={16} /> Tareas
        </button>
        <button type="button" className="dash-shortcut" onClick={() => props.onOpenChannel?.("c-fichajes")}>
          <IconClock size={16} /> Fichajes
        </button>
      </div>
    </ModulePage>
  );
}

function Kpi(props: {
  label: string;
  value: string;
  hint: string;
  tone: "neutral" | "info" | "warn" | "danger" | "ok";
  onClick?: () => void;
}) {
  return (
    <button type="button" className={`dash-kpi ${props.tone}`} onClick={props.onClick}>
      <span className="meta">{props.label}</span>
      <strong>{props.value}</strong>
      <em>{props.hint}</em>
    </button>
  );
}

function FocusTask(props: { task: Task; today: string; onOpen: () => void }) {
  const overdue = Boolean(props.task.due && props.task.due < props.today);
  const status = props.task.status === "doing" ? "En curso" : "Por hacer";
  return (
    <li>
      <button type="button" className="dash-focus-item" onClick={props.onOpen}>
        <span className={`dash-focus-status ${props.task.status}`}>{status}</span>
        <strong>{props.task.title}</strong>
        <span className={overdue ? "dash-overdue" : "meta"}>
          {props.task.due ? (overdue ? `Atrasada · ${props.task.due}` : `Vence ${props.task.due}`) : "Sin fecha"}
        </span>
      </button>
    </li>
  );
}

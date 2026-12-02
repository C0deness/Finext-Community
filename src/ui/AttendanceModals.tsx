import { useEffect, useMemo, useState } from "react";
import type { AttendanceEntry, CommunityState, User } from "../types";
import { IconCheck, IconClose, IconLater, IconPeople } from "./icons";

export const FICHAJES_CHANNEL_ID = "c-fichajes";

export type AttendanceModal =
  | { kind: "in" }
  | { kind: "out" }
  | { kind: "hours"; target: User; adminView: boolean }
  | { kind: "error"; title: string; message: string };

type Period = "today" | "week" | "month" | "custom";

type Props = {
  state: CommunityState;
  me: User;
  modal: AttendanceModal | null;
  onClose: () => void;
  onClockIn: (note: string) => void;
  onClockOut: (note: string) => void;
  onOpenChannel?: (id: string) => void;
};

function isAdmin(user: User | undefined) {
  if (!user) return false;
  return /owner|admin/i.test(String(user.role || ""))
    || /administrador|maestro|director|ceo|cto/i.test(String(user.title || ""));
}

export function resolveHoursTarget(state: CommunityState, me: User, mention: string | undefined): { target: User; adminView: boolean; error?: string } {
  const clean = String(mention || "").trim().replace(/^@/, "");
  if (!clean) return { target: me, adminView: false };
  if (!isAdmin(me)) {
    return { target: me, adminView: false, error: "Solo los administradores pueden consultar las horas de otra persona." };
  }
  const q = clean.toLowerCase();
  const hit = state.users.find((user) => {
    if (user.role === "system") return false;
    const name = user.name.toLowerCase();
    const email = String(user.email || "").toLowerCase();
    return name === q || name.startsWith(q) || name.includes(q) || email.startsWith(q);
  });
  if (!hit) return { target: me, adminView: true, error: `No encuentro a «${clean}» en el equipo.` };
  return { target: hit, adminView: true };
}

function openEntry(entries: AttendanceEntry[], userId: string) {
  return entries.find((item) => item.userId === userId && !item.outAt) || null;
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x.getTime();
}

function startOfWeek(d: Date) {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - day);
  return startOfDay(x);
}

function startOfMonth(d: Date) {
  return startOfDay(new Date(d.getFullYear(), d.getMonth(), 1));
}

function toInputDate(ts: number) {
  const d = new Date(ts);
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function parseInputDate(value: string, end = false) {
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return Date.now();
  const dt = new Date(y, m - 1, d);
  return end ? endOfDay(dt) : startOfDay(dt);
}

function formatDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 60000));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours <= 0) return `${mins} min`;
  if (mins <= 0) return `${hours} h`;
  return `${hours} h ${mins} min`;
}

function formatClock(ts: number) {
  return new Date(ts).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
}

function formatDayLabel(ts: number) {
  return new Date(ts).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
}

function liveNow() {
  return new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function periodRange(period: Period, from: string, to: string) {
  const now = new Date();
  if (period === "today") return { from: startOfDay(now), to: endOfDay(now), label: "Hoy" };
  if (period === "week") return { from: startOfWeek(now), to: endOfDay(now), label: "Esta semana" };
  if (period === "month") return { from: startOfMonth(now), to: endOfDay(now), label: "Este mes" };
  return {
    from: parseInputDate(from, false),
    to: parseInputDate(to, true),
    label: "Periodo personalizado",
  };
}

function summarize(entries: AttendanceEntry[], from: number, to: number) {
  const rows = entries
    .filter((item) => item.inAt <= to && (item.outAt || Date.now()) >= from)
    .map((item) => {
      const start = Math.max(item.inAt, from);
      const end = Math.min(item.outAt || Date.now(), to);
      const ms = Math.max(0, end - start);
      return { ...item, ms, open: !item.outAt };
    })
    .filter((item) => item.ms > 0 || item.open)
    .sort((a, b) => b.inAt - a.inAt);

  const totalMs = rows.reduce((sum, item) => sum + item.ms, 0);
  const days = new Set(rows.map((item) => startOfDay(new Date(item.inAt)))).size;
  const sessions = rows.length;
  const avg = sessions ? totalMs / sessions : 0;
  return { rows, totalMs, days, sessions, avg };
}

function useTicker(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

export function AttendanceModals(props: Props) {
  const modal = props.modal;
  const entries = props.state.attendance || [];
  const mineOpen = openEntry(entries, props.me.id);
  const tick = useTicker(Boolean(modal && (modal.kind === "in" || modal.kind === "out")));
  const [note, setNote] = useState("");
  const [period, setPeriod] = useState<Period>("month");
  const [from, setFrom] = useState(() => toInputDate(startOfMonth(new Date())));
  const [to, setTo] = useState(() => toInputDate(Date.now()));
  const [done, setDone] = useState<{ line: string; detail: string } | null>(null);

  useEffect(() => {
    setNote("");
    setDone(null);
    setPeriod("month");
    setFrom(toInputDate(startOfMonth(new Date())));
    setTo(toInputDate(Date.now()));
  }, [modal?.kind, modal && "target" in modal ? modal.target.id : ""]);

  const hoursTarget = modal?.kind === "hours" ? modal.target : props.me;
  const range = useMemo(() => periodRange(period, from, to), [period, from, to]);
  const stats = useMemo(() => {
    const scoped = entries.filter((item) => item.userId === hoursTarget.id);
    return summarize(scoped, range.from, range.to);
  }, [entries, hoursTarget.id, range.from, range.to]);

  if (!modal) return null;

  const close = () => {
    setDone(null);
    setNote("");
    props.onClose();
  };

  const confirmIn = () => {
    if (mineOpen) {
      setDone({ line: "Ya estás dentro", detail: `Entrada abierta desde las ${formatClock(mineOpen.inAt)}. Usa /salir para cerrar.` });
      return;
    }
    props.onClockIn(note);
    setDone({
      line: "¡Entrada registrada!",
      detail: "Tu fichaje ya está en #fichajes. El equipo cuenta contigo hoy.",
    });
    props.onOpenChannel?.(FICHAJES_CHANNEL_ID);
  };

  const confirmOut = () => {
    if (!mineOpen) {
      setDone({ line: "Sin entrada abierta", detail: "Primero ficha con /entrar para poder cerrar el turno." });
      return;
    }
    const duration = formatDuration(tick - mineOpen.inAt);
    props.onClockOut(note);
    setDone({
      line: "Salida registrada",
      detail: `Jornada de ${duration}. Gracias por el trabajo de hoy.`,
    });
    props.onOpenChannel?.(FICHAJES_CHANNEL_ID);
  };

  if (modal.kind === "error") {
    return (
      <div className="modal-back" onMouseDown={close}>
        <div className="modal att-modal" onMouseDown={(e) => e.stopPropagation()}>
          <div className="att-hero warn">
            <span className="att-mark" aria-hidden><IconClose size={22} /></span>
            <div>
              <h2>{modal.title}</h2>
              <p>{modal.message}</p>
            </div>
          </div>
          <div className="modal-actions">
            <button className="primary-btn" type="button" onClick={close}>Entendido</button>
          </div>
        </div>
      </div>
    );
  }

  if (done && (modal.kind === "in" || modal.kind === "out")) {
    return (
      <div className="modal-back" onMouseDown={close}>
        <div className="modal att-modal" onMouseDown={(e) => e.stopPropagation()}>
          <div className={`att-hero ${modal.kind === "in" ? "in" : "out"} success`}>
            <span className="att-mark" aria-hidden><IconCheck size={22} /></span>
            <div>
              <p className="att-kicker">{modal.kind === "in" ? "Fichaje de entrada" : "Fichaje de salida"}</p>
              <h2>{done.line}</h2>
              <p>{done.detail}</p>
            </div>
          </div>
          <div className="att-pulse" aria-hidden />
          <div className="modal-actions">
            <button className="ghost-btn" type="button" onClick={close}>Cerrar</button>
            <button className="primary-btn" type="button" onClick={() => { props.onOpenChannel?.(FICHAJES_CHANNEL_ID); close(); }}>
              Ver #fichajes
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (modal.kind === "in" || modal.kind === "out") {
    const isIn = modal.kind === "in";
    const elapsed = mineOpen ? formatDuration(tick - mineOpen.inAt) : null;
    return (
      <div className="modal-back" onMouseDown={close}>
        <div className="modal att-modal" onMouseDown={(e) => e.stopPropagation()}>
          <div className={`att-hero ${isIn ? "in" : "out"}`}>
            <span className="att-mark" aria-hidden>{isIn ? <IconLater size={22} /> : <IconCheck size={22} />}</span>
            <div>
              <p className="att-kicker">Fichajes Finext · team building</p>
              <h2>{isIn ? `¡Hola, ${props.me.name.split(" ")[0]}!` : `Cerrar turno de ${props.me.name.split(" ")[0]}`}</h2>
              <p>
                {isIn
                  ? "Registra tu entrada y avisa al equipo de que estás en marcha. Un ritmo compartido fortalece la coordinación."
                  : "Cierra la jornada con claridad. Celebramos la constancia y el trabajo bien hecho."}
              </p>
            </div>
            <button className="icon-btn att-close" type="button" onClick={close} aria-label="Cerrar"><IconClose size={16} /></button>
          </div>

          <div className="att-clock-card">
            <div className="att-clock-face">
              <strong>{liveNow()}</strong>
              <span>{new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}</span>
            </div>
            <div className="att-clock-meta">
              {isIn ? (
                mineOpen ? (
                  <>
                    <em>Entrada abierta</em>
                    <strong>desde {formatClock(mineOpen.inAt)} · {elapsed}</strong>
                  </>
                ) : (
                  <>
                    <em>Listo para entrar</em>
                    <strong>Sin fichaje abierto</strong>
                  </>
                )
              ) : mineOpen ? (
                <>
                  <em>Turno en curso</em>
                  <strong>{formatClock(mineOpen.inAt)} → ahora · {elapsed}</strong>
                </>
              ) : (
                <>
                  <em>Nada que cerrar</em>
                  <strong>No hay entrada abierta</strong>
                </>
              )}
            </div>
          </div>

          <label className="field">
            Nota opcional para el equipo
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={isIn ? "Ej. foco en producto, visita cliente…" : "Ej. cierre de sprint, soporte…"}
              maxLength={240}
            />
          </label>

          <div className="att-tip">
            {isIn
              ? "Al confirmar, el bot publicará un mensaje amable en #fichajes para todo el equipo."
              : "Al salir calculamos automáticamente la duración de tu jornada y la compartimos en #fichajes."}
          </div>

          <div className="modal-actions">
            <button className="ghost-btn" type="button" onClick={close}>Cancelar</button>
            <button className={`primary-btn ${isIn ? "att-btn-in" : "att-btn-out"}`} type="button" onClick={isIn ? confirmIn : confirmOut}>
              {isIn ? "Fichar entrada" : "Fichar salida"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // hours
  return (
    <div className="modal-back" onMouseDown={close}>
      <div className="modal att-modal wide" onMouseDown={(e) => e.stopPropagation()}>
        <div className="att-hero hours">
          <span className="att-mark" aria-hidden><IconPeople size={22} /></span>
          <div>
            <p className="att-kicker">{modal.adminView ? "Vista administrador" : "Tu resumen horario"}</p>
            <h2>Horas de {hoursTarget.name}</h2>
            <p>Elige el periodo y revisa el conteo automático de fichajes.</p>
          </div>
          <button className="icon-btn att-close" type="button" onClick={close} aria-label="Cerrar"><IconClose size={16} /></button>
        </div>

        <div className="att-period-row">
          {([
            ["today", "Hoy"],
            ["week", "Semana"],
            ["month", "Mes"],
            ["custom", "Personalizado"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`att-period${period === id ? " on" : ""}`}
              onClick={() => setPeriod(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {period === "custom" && (
          <div className="att-pickers">
            <label className="field">
              Desde
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="field">
              Hasta
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
          </div>
        )}

        <div className="att-stats">
          <div className="att-stat">
            <em>Total</em>
            <strong>{formatDuration(stats.totalMs)}</strong>
          </div>
          <div className="att-stat">
            <em>Jornadas</em>
            <strong>{stats.days}</strong>
          </div>
          <div className="att-stat">
            <em>Sesiones</em>
            <strong>{stats.sessions}</strong>
          </div>
          <div className="att-stat">
            <em>Media / sesión</em>
            <strong>{stats.sessions ? formatDuration(stats.avg) : "—"}</strong>
          </div>
        </div>

        <div className="att-range-label">{range.label}</div>

        <div className="att-sessions">
          {stats.rows.length === 0 ? (
            <div className="att-empty">No hay fichajes en este periodo.</div>
          ) : (
            stats.rows.map((row) => (
              <div key={row.id} className={`att-session${row.open ? " open" : ""}`}>
                <div>
                  <strong>{formatDayLabel(row.inAt)}</strong>
                  <em>
                    {formatClock(row.inAt)}
                    {" → "}
                    {row.outAt ? formatClock(row.outAt) : "en curso"}
                  </em>
                </div>
                <span>{formatDuration(row.ms)}{row.open ? " · abierto" : ""}</span>
              </div>
            ))
          )}
        </div>

        <div className="modal-actions">
          <button className="ghost-btn" type="button" onClick={() => props.onOpenChannel?.(FICHAJES_CHANNEL_ID)}>Abrir #fichajes</button>
          <button className="primary-btn" type="button" onClick={close}>Listo</button>
        </div>
      </div>
    </div>
  );
}

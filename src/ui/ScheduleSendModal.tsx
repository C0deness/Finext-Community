import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconClose,
  IconToday,
} from "./icons";

const WEEKDAYS = ["lu", "ma", "mi", "ju", "vi", "sá", "do"];

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

function formatDateLabel(date: Date) {
  return date.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
}

function formatMonthLabel(date: Date) {
  return date.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
}

function formatTimeLabel(date: Date) {
  return date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function timezoneLabel() {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "local";
    const parts = new Intl.DateTimeFormat("es-ES", {
      timeZone: zone,
      timeZoneName: "long",
    }).formatToParts(new Date());
    const name = parts.find((part) => part.type === "timeZoneName")?.value;
    return name ? `Zona horaria: ${name}` : `Zona horaria: ${zone}`;
  } catch {
    return "Zona horaria: local";
  }
}

function buildMonthDays(view: Date) {
  const first = new Date(view.getFullYear(), view.getMonth(), 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday-first
  const start = new Date(first);
  start.setDate(first.getDate() - startOffset);
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

function timeOptions() {
  const items: string[] = [];
  for (let hour = 0; hour < 24; hour += 1) {
    for (const minute of [0, 30]) {
      items.push(`${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
    }
  }
  return items;
}

type Props = {
  open: boolean;
  initialAt: number;
  onClose: () => void;
  onConfirm: (at: number) => void;
};

export function ScheduleSendModal({ open, initialAt, onClose, onConfirm }: Props) {
  const [selected, setSelected] = useState(() => new Date(initialAt));
  const [viewMonth, setViewMonth] = useState(() => new Date(initialAt));
  const [dateOpen, setDateOpen] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const dateWrap = useRef<HTMLDivElement>(null);
  const timeWrap = useRef<HTMLDivElement>(null);
  const days = useMemo(() => buildMonthDays(viewMonth), [viewMonth]);
  const times = useMemo(() => timeOptions(), []);
  const today = startOfDay(new Date());
  const zone = useMemo(() => timezoneLabel(), []);

  useEffect(() => {
    if (!open) return;
    const next = new Date(initialAt);
    setSelected(next);
    setViewMonth(new Date(next.getFullYear(), next.getMonth(), 1));
    setDateOpen(false);
    setTimeOpen(false);
  }, [open, initialAt]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!dateOpen && !timeOpen) return;
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (dateWrap.current?.contains(target) || timeWrap.current?.contains(target)) return;
      setDateOpen(false);
      setTimeOpen(false);
    };
    const timer = window.setTimeout(() => window.addEventListener("mousedown", close), 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("mousedown", close);
    };
  }, [dateOpen, timeOpen]);

  if (!open) return null;

  const selectedTime = formatTimeLabel(selected);
  const canConfirm = selected.getTime() > Date.now() + 5000;

  const setDate = (day: Date) => {
    const next = new Date(selected);
    next.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
    setSelected(next);
    setDateOpen(false);
  };

  const setTime = (value: string) => {
    const [hour, minute] = value.split(":").map(Number);
    const next = new Date(selected);
    next.setHours(hour, minute, 0, 0);
    setSelected(next);
    setTimeOpen(false);
  };

  return createPortal(
    <div className="modal-back schedule-modal-back" onMouseDown={onClose}>
      <div
        className="modal schedule-send-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Programar envío"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="schedule-send-head">
          <div>
            <h2>Programar envío</h2>
            <p>{zone}</p>
          </div>
          <button type="button" className="icon-btn schedule-send-close" aria-label="Cerrar" onClick={onClose}>
            <IconClose size={18} />
          </button>
        </header>

        <div className="schedule-send-fields">
          <div className="schedule-field-wrap" ref={dateWrap}>
            <button
              type="button"
              className={dateOpen ? "schedule-field on" : "schedule-field"}
              onClick={() => {
                setDateOpen((open) => !open);
                setTimeOpen(false);
              }}
            >
              <IconToday size={16} />
              <span>{formatDateLabel(selected)}</span>
              <IconChevronDown size={14} />
            </button>
            {dateOpen && (
              <div className="schedule-cal" role="dialog" aria-label="Elegir fecha">
                <div className="schedule-cal-nav">
                  <button type="button" className="icon-btn schedule-cal-jump" aria-label="Año anterior" onClick={() => setViewMonth(new Date(viewMonth.getFullYear() - 1, viewMonth.getMonth(), 1))}>«</button>
                  <button type="button" className="icon-btn" aria-label="Mes anterior" onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))}>
                    <IconChevronLeft size={16} />
                  </button>
                  <strong>{formatMonthLabel(viewMonth)}</strong>
                  <button type="button" className="icon-btn" aria-label="Mes siguiente" onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))}>
                    <IconChevronRight size={16} />
                  </button>
                  <button type="button" className="icon-btn schedule-cal-jump" aria-label="Año siguiente" onClick={() => setViewMonth(new Date(viewMonth.getFullYear() + 1, viewMonth.getMonth(), 1))}>»</button>
                </div>
                <div className="schedule-cal-week">
                  {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
                </div>
                <div className="schedule-cal-grid">
                  {days.map((day) => {
                    const outside = day.getMonth() !== viewMonth.getMonth();
                    const selectedDay = sameDay(day, selected);
                    const disabled = startOfDay(day) < today;
                    return (
                      <button
                        key={day.toISOString()}
                        type="button"
                        disabled={disabled}
                        className={[
                          "schedule-cal-day",
                          outside ? "mute" : "",
                          selectedDay ? "on" : "",
                        ].filter(Boolean).join(" ")}
                        onClick={() => setDate(day)}
                      >
                        {day.getDate()}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="schedule-field-wrap" ref={timeWrap}>
            <button
              type="button"
              className={timeOpen ? "schedule-field on" : "schedule-field"}
              onClick={() => {
                setTimeOpen((open) => !open);
                setDateOpen(false);
              }}
            >
              <IconClock size={16} />
              <span>{selectedTime}</span>
              <IconChevronDown size={14} />
            </button>
            {timeOpen && (
              <div className="schedule-time-menu" role="listbox">
                {times.map((time) => (
                  <button
                    key={time}
                    type="button"
                    role="option"
                    className={time === selectedTime ? "on" : ""}
                    onClick={() => setTime(time)}
                  >
                    {time}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <footer className="schedule-send-actions">
          <button type="button" className="ghost-btn" onClick={onClose}>Cancelar</button>
          <button
            type="button"
            className="schedule-confirm-btn"
            disabled={!canConfirm}
            onClick={() => {
              if (!canConfirm) return;
              onConfirm(selected.getTime());
            }}
          >
            Programar envío
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

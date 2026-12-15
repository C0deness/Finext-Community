import { useEffect, useMemo, useRef, useState } from "react";
import type { Attachment, User } from "../types";
import { FilePreviewModal } from "./FilePreview";
import { FileThumb } from "./FileThumb";
import {
  IconAt,
  IconBlock,
  IconChevronDown,
  IconClose,
  IconCode,
  IconLink,
  IconList,
  IconMic,
  IconPlus,
  IconQuote,
  IconSend,
  IconSlash,
  IconSmile,
} from "./icons";
import { ScheduleSendModal } from "./ScheduleSendModal";
import { isAudioFile, VoicePlayer, VoiceRecorder } from "./VoiceMessage";

function atLocalHour(base: Date, hour: number) {
  const next = new Date(base);
  next.setHours(hour, 0, 0, 0);
  return next;
}

function scheduleTomorrowNine() {
  const d = atLocalHour(new Date(), 9);
  d.setDate(d.getDate() + 1);
  return d.getTime();
}

function scheduleNextMondayNine() {
  const d = atLocalHour(new Date(), 9);
  const day = d.getDay();
  const add = day === 1 ? 7 : (8 - day) % 7 || 7;
  d.setDate(d.getDate() + add);
  return d.getTime();
}

function defaultCustomAt() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
  return d.getTime();
}

export const EMOJIS = ["👍", "❤️", "😂", "🎉", "✅", "👀", "🔥", "🙏", "🚀", "💡", "😢", "👏", "💯", "✨", "😮", "🤔"];

const SLASH_COMMANDS = [
  { id: "vm", label: "/vm", hint: "Graba y envía un mensaje de voz", insert: "/vm", action: "voice" as const },
  { id: "entrar", label: "/entrar", hint: "Ficha tu entrada en #fichajes", insert: "/entrar" },
  { id: "salir", label: "/salir", hint: "Ficha tu salida y cierra la jornada", insert: "/salir" },
  { id: "horas", label: "/horas", hint: "Consulta horas · admins: /horas @persona", insert: "/horas" },
  { id: "firmar", label: "/firmar", hint: "Abre el módulo de firma de documentos", insert: "/firmar" },
  { id: "firmas", label: "/firmas", hint: "Lista solicitudes de firma pendientes", insert: "/firmas" },
  { id: "rename", label: "/rename", hint: "Cambia el nombre del canal o conversación", insert: "/rename " },
  { id: "topic", label: "/topic", hint: "Define el tema del canal", insert: "/topic " },
  { id: "desc", label: "/desc", hint: "Actualiza la descripción", insert: "/desc " },
  { id: "status", label: "/status", hint: "Cambia tu estado", insert: "/status " },
  { id: "remind", label: "/remind", hint: "Recordatorio: /remind 30m texto", insert: "/remind 30m " },
  { id: "poll", label: "/poll", hint: "Encuesta: /poll pregunta | A | B", insert: "/poll " },
  { id: "encuesta", label: "/encuesta", hint: "Encuesta: /encuesta pregunta | A | B", insert: "/encuesta " },
  { id: "invitar", label: "/invitar", hint: "Invita a una persona al canal", insert: "/invitar " },
  { id: "me", label: "/me", hint: "Acción en tercera persona", insert: "/me " },
  { id: "shrug", label: "/shrug", hint: "Añade ¯\\_(ツ)_/¯", insert: "/shrug " },
  { id: "gdoc", label: "/gdoc", hint: "Crea un Documento de Google", insert: "/gdoc " },
  { id: "gsheet", label: "/gsheet", hint: "Crea una Hoja de cálculo", insert: "/gsheet " },
  { id: "gmeet", label: "/gmeet", hint: "Crea un Meet", insert: "/gmeet " },
  { id: "evento", label: "/evento", hint: "Crea un evento de Calendar", insert: "/evento " },
  { id: "tarea", label: "/tarea", hint: "Crea una tarea de Google Tasks", insert: "/tarea " },
];

type Props = {
  placeholder: string;
  users: User[];
  draft?: string;
  onDraft?: (value: string) => void;
  onSend: (text: string, attachments: Attachment[], scheduleAt?: number) => void;
  onType?: () => void;
};

export function Composer({ placeholder, users, draft, onDraft, onSend, onType }: Props) {
  const [text, setText] = useState(draft || "");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [mentionAt, setMentionAt] = useState<number | null>(null);
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customAt, setCustomAt] = useState(() => defaultCustomAt());
  const box = useRef<HTMLTextAreaElement>(null);
  const scheduleRef = useRef<HTMLDivElement>(null);
  const canSend = Boolean(text.trim() || files.length);

  const openVoice = () => {
    setText("");
    onDraft?.("");
    setSlashOpen(false);
    setEmojiOpen(false);
    setMentionAt(null);
    setVoiceOpen(true);
  };

  useEffect(() => {
    if (draft != null && draft !== text && document.activeElement !== box.current) setText(draft);
  }, [draft]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(180, el.scrollHeight)}px`;
  }, [text]);

  const query = mentionAt == null ? "" : text.slice(mentionAt + 1).split(/\s/)[0] || "";
  const suggestions = useMemo(() => {
    if (mentionAt == null) return [];
    const q = query.toLowerCase();
    const specials = [
      { id: "canal", name: "canal", title: "Notifica al canal" },
      { id: "aqui", name: "aquí", title: "Notifica a quien está en línea" },
    ].filter((item) => item.name.startsWith(q) || item.id.startsWith(q));
    const people = users.filter((user) => user.name.toLowerCase().includes(q)).slice(0, 6);
    return [...specials.map((item) => ({ id: item.id, name: item.name, title: item.title, color: "#2a85ff" })), ...people];
  }, [mentionAt, query, users]);

  const slashQuery = text.startsWith("/") ? text.slice(1).split(/\s/)[0].toLowerCase() : "";
  const slashItems = useMemo(() => {
    if (!slashOpen || !text.startsWith("/") || text.includes(" ")) return [];
    return SLASH_COMMANDS.filter((item) => item.id.startsWith(slashQuery) || item.label.includes(slashQuery)).slice(0, 8);
  }, [slashOpen, text, slashQuery]);

  useEffect(() => {
    setSlashIndex(0);
  }, [slashItems.map((item) => item.id).join("|")]);

  const update = (value: string) => {
    setText(value);
    onDraft?.(value);
    onType?.();
    const el = box.current;
    const caret = el ? el.selectionStart : value.length;
    const upto = value.slice(0, caret);
    const at = upto.lastIndexOf("@");
    if (at >= 0 && !upto.slice(at).includes(" ") && !upto.slice(at).includes("\n")) setMentionAt(at);
    else setMentionAt(null);
    setSlashOpen(value.startsWith("/") && !value.includes(" ") && !value.includes("\n"));
  };

  const wrap = (before: string, after = before) => {
    const el = box.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = text.slice(start, end) || "texto";
    update(`${text.slice(0, start)}${before}${selected}${after}${text.slice(end)}`);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const insertMention = (name: string) => {
    if (mentionAt == null) return;
    const el = box.current;
    const caret = el ? el.selectionStart : text.length;
    const next = `${text.slice(0, mentionAt)}@${name} ${text.slice(caret)}`;
    setMentionAt(null);
    update(next);
    requestAnimationFrame(() => box.current?.focus());
  };

  const applySlash = (insert: string, action?: "voice") => {
    if (action === "voice" || insert.trim() === "/vm") {
      openVoice();
      return;
    }
    update(insert);
    setSlashOpen(false);
    requestAnimationFrame(() => box.current?.focus());
  };

  const submit = (scheduleAt?: number) => {
    if (/^\/vm\s*$/i.test(text.trim())) {
      openVoice();
      return;
    }
    if (!text.trim() && files.length === 0) return;
    onSend(text, files, scheduleAt);
    setText("");
    onDraft?.("");
    setFiles([]);
    setEmojiOpen(false);
    setMentionAt(null);
    setSlashOpen(false);
    setScheduleOpen(false);
    setCustomOpen(false);
  };

  useEffect(() => {
    if (!scheduleOpen) return;
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (scheduleRef.current?.contains(target)) return;
      setScheduleOpen(false);
    };
    const timer = window.setTimeout(() => window.addEventListener("mousedown", close), 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("mousedown", close);
    };
  }, [scheduleOpen]);

  const sendVoice = (file: Attachment) => {
    onSend("🎙 Mensaje de voz", [file]);
    setVoiceOpen(false);
    setText("");
    onDraft?.("");
    setFiles([]);
  };

  const addFiles = async (list: FileList | null) => {
    if (!list) return;
    const next: Attachment[] = [];
    for (const file of Array.from(list).slice(0, 8)) {
      if (file.size > 4_000_000) continue;
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      next.push({
        id: `p-${file.name}-${file.size}-${Date.now()}`,
        name: file.name,
        mime: file.type || "application/octet-stream",
        dataUrl: `data:${file.type || "application/octet-stream"};base64,${btoa(binary)}`,
      });
    }
    setFiles((curr) => [...curr, ...next].slice(0, 8));
  };

  return (
    <div className="composer-wrap">
      <div className="composer">
        {voiceOpen && (
          <VoiceRecorder
            onCancel={() => setVoiceOpen(false)}
            onSend={(file) => void sendVoice(file)}
          />
        )}
        {slashItems.length > 0 && !voiceOpen && (
          <div className="mention-menu slash-menu" role="listbox">
            {slashItems.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={index === slashIndex ? "active" : ""}
                onClick={() => applySlash(item.insert, item.action)}
              >
                <b>{item.label}</b>
                <span>{item.hint}</span>
              </button>
            ))}
          </div>
        )}
        {suggestions.length > 0 && (
          <div className="mention-menu" role="listbox">
            {suggestions.map((item) => (
              <button key={item.id} type="button" onClick={() => insertMention(item.name)}>
                <b>{item.name}</b>
                <span>{item.title}</span>
              </button>
            ))}
          </div>
        )}
        {files.length > 0 && (
          <div className="pending-files">
            {files.map((file) => (
              <span key={file.id} className="pending-file">
                <span className="pending-file-thumb" aria-hidden><FileThumb file={file} /></span>
                <span className="pending-file-name">{file.name}</span>
                <button type="button" className="icon-btn" onClick={() => setFiles((curr) => curr.filter((item) => item.id !== file.id))} aria-label="Quitar"><IconClose size={14} /></button>
              </span>
            ))}
          </div>
        )}
        <div className="composer-bar composer-bar-top">
          <button type="button" className="icon-btn" title="Negrita (Ctrl+B)" onClick={() => wrap("**")}><b>B</b></button>
          <button type="button" className="icon-btn" title="Cursiva (Ctrl+I)" onClick={() => wrap("*")}><em>I</em></button>
          <button type="button" className="icon-btn" title="Tachado" onClick={() => wrap("~~")}><s>S</s></button>
          <button type="button" className="icon-btn" title="Enlace" onClick={() => wrap("[", "](url)")}><IconLink size={15} /></button>
          <button type="button" className="icon-btn" title="Lista" onClick={() => update(`${text}${text.endsWith("\n") || !text ? "" : "\n"}- `)}><IconList size={15} /></button>
          <button type="button" className="icon-btn" title="Lista numerada" onClick={() => update(`${text}${text.endsWith("\n") || !text ? "" : "\n"}1. `)}>1.</button>
          <button type="button" className="icon-btn" title="Cita" onClick={() => update(`${text}${text.endsWith("\n") || !text ? "" : "\n"}> `)}><IconQuote size={15} /></button>
          <button type="button" className="icon-btn" title="Código" onClick={() => wrap("`")}><IconCode size={15} /></button>
          <button type="button" className="icon-btn" title="Bloque de código" onClick={() => wrap("```\n", "\n```")}><IconBlock size={15} /></button>
        </div>
        <textarea
          ref={box}
          value={text}
          placeholder={placeholder}
          rows={1}
          onChange={(e) => update(e.target.value)}
          onKeyDown={(e) => {
            if (slashItems.length) {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSlashIndex((value) => (value + 1) % slashItems.length);
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setSlashIndex((value) => (value - 1 + slashItems.length) % slashItems.length);
                return;
              }
              if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) {
                e.preventDefault();
                const item = slashItems[slashIndex] || slashItems[0];
                applySlash(item.insert, item.action);
                return;
              }
            }
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (suggestions[0]) insertMention(suggestions[0].name);
              else submit();
            }
            if (e.key === "Escape") {
              setMentionAt(null);
              setSlashOpen(false);
              setEmojiOpen(false);
              setVoiceOpen(false);
              setScheduleOpen(false);
              setCustomOpen(false);
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
              e.preventDefault();
              wrap("**");
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "i") {
              e.preventDefault();
              wrap("*");
            }
          }}
          onPaste={(e) => {
            if (e.clipboardData.files.length) {
              e.preventDefault();
              void addFiles(e.clipboardData.files);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            void addFiles(e.dataTransfer.files);
          }}
        />
        <div className="composer-bar composer-bar-bottom">
          <label className="icon-btn attach-plus" title="Adjuntar">
            <IconPlus size={16} />
            <input type="file" hidden multiple onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; }} />
          </label>
          <button type="button" className={voiceOpen ? "icon-btn voice-btn on" : "icon-btn voice-btn"} title="Mensaje de voz (/vm)" onClick={openVoice} aria-label="Mensaje de voz">
            <IconMic size={16} />
          </button>
          <button type="button" className="icon-btn" title="Emoji" onClick={() => setEmojiOpen((v) => !v)}><IconSmile size={16} /></button>
          <button type="button" className="icon-btn" title="Mención" onClick={() => update(`${text}@`)}><IconAt size={16} /></button>
          <button type="button" className="icon-btn" title="Comandos" onClick={() => update("/")}><IconSlash size={16} /></button>
          <span className="spacer" />
          <div className="send-group" ref={scheduleRef}>
            <button
              type="button"
              className={canSend ? "send-btn ready" : "send-btn"}
              onClick={() => submit()}
              aria-label="Enviar"
              disabled={!canSend}
            >
              <IconSend size={16} />
            </button>
            <button
              type="button"
              className={canSend ? "send-split ready" : "send-split"}
              aria-label="Programar envío"
              title="Programar envío"
              disabled={!canSend}
              onClick={() => {
                setCustomOpen(false);
                setScheduleOpen((open) => !open);
                setEmojiOpen(false);
              }}
            >
              <IconChevronDown size={14} />
            </button>
            {scheduleOpen && (
              <div className="schedule-menu" role="menu">
                <div className="schedule-menu-title">Programar envío</div>
                <button type="button" role="menuitem" onClick={() => submit(scheduleTomorrowNine())}>
                  Mañana a las 9:00
                </button>
                <button type="button" role="menuitem" onClick={() => submit(scheduleNextMondayNine())}>
                  Lunes a las 9:00
                </button>
                <div className="schedule-menu-rule" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setCustomAt(defaultCustomAt());
                    setCustomOpen(true);
                    setScheduleOpen(false);
                  }}
                >
                  Hora personalizada
                </button>
              </div>
            )}
          </div>
        </div>
        {emojiOpen && (
          <div className="emoji-pop">
            {EMOJIS.map((emoji) => (
              <button key={emoji} type="button" onClick={() => update(`${text}${emoji}`)}>{emoji}</button>
            ))}
          </div>
        )}
      </div>
      <ScheduleSendModal
        open={customOpen}
        initialAt={customAt}
        onClose={() => setCustomOpen(false)}
        onConfirm={(at) => submit(at)}
      />
    </div>
  );
}

export function Attachments({ files }: { files: Attachment[] }) {
  const [preview, setPreview] = useState<Attachment | null>(null);
  if (!files.length) return null;
  return (
    <>
      <div className="attach">
        {files.map((file) => {
          if (isAudioFile(file)) return <VoicePlayer key={file.id} file={file} />;
          if (file.mime.startsWith("image/")) {
            return (
              <button
                key={file.id}
                type="button"
                className="attach-image-btn"
                title="Doble clic para ampliar"
                onDoubleClick={() => setPreview(file)}
              >
                <img src={file.dataUrl} alt={file.name} draggable={false} />
              </button>
            );
          }
          return (
            <button
              key={file.id}
              type="button"
              className="file-pill file-pill-doc"
              title="Doble clic para vista previa"
              onDoubleClick={() => setPreview(file)}
              onClick={(event) => {
                event.preventDefault();
              }}
            >
              <span className="file-pill-thumb" aria-hidden>
                <FileThumb file={file} />
              </span>
              <span className="file-pill-name">{file.name}</span>
              <span className="file-pill-hint">Vista previa</span>
            </button>
          );
        })}
      </div>
      <FilePreviewModal file={preview} onClose={() => setPreview(null)} />
    </>
  );
}

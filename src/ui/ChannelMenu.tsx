import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import type { Channel } from "../types";

export type NotifyMode = "all" | "mentions" | "mute";
export type SideSection = { id: string; name: string; channelIds: string[] };

type Props = {
  x: number;
  y: number;
  channel: Channel;
  starred: boolean;
  mode: NotifyMode;
  sections: SideSection[];
  onClose: () => void;
  onDetails: () => void;
  onMembers: () => void;
  onRename: () => void;
  onEditInfo: () => void;
  onCopyName: () => void;
  onCopyLink: () => void;
  onStar: () => void;
  onMove: (sectionId: string) => void;
  onCreateSection: (name: string) => void;
  onRenameSection: (sectionId: string) => void;
  onDeleteSection: (sectionId: string) => void;
  onNotify: (mode: NotifyMode) => void;
  onMarkRead: () => void;
  onSplit: () => void;
  onWindow: () => void;
  onLeave: () => void;
  onDelete: () => void;
};

export function ChannelMenu(props: Props) {
  const [sub, setSub] = useState<"info" | "copy" | "move" | "sections" | "more" | null>(null);
  const [sectionName, setSectionName] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const close = useRef(props.onClose);
  close.current = props.onClose;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close.current(); };
    const onDown = (event: MouseEvent) => {
      const node = root.current;
      if (node && event.target instanceof Node && node.contains(event.target)) return;
      close.current();
    };
    window.addEventListener("keydown", onKey);
    const timer = window.setTimeout(() => window.addEventListener("mousedown", onDown), 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, []);

  const run = (event: ReactMouseEvent, action: () => void) => {
    event.preventDefault();
    event.stopPropagation();
    action();
  };

  const left = Math.max(8, Math.min(props.x, window.innerWidth - 292));
  const top = Math.max(8, Math.min(props.y, window.innerHeight - 520));
  const channel = props.channel.kind === "channel";
  const canDelete = props.channel.id !== "c-general";
  const canLeave = props.channel.kind !== "dm" && props.channel.id !== "c-general";

  return (
    <div className="ctx" style={{ left, top }} ref={root} onMouseDown={(event) => event.stopPropagation()}>
      <Row label={channel ? "Información del canal" : "Información de la conversación"} caret onEnter={() => setSub("info")} open={sub === "info"}>
        <button type="button" onMouseDown={(event) => run(event, props.onDetails)}>Detalles y tema</button>
        <button type="button" onMouseDown={(event) => run(event, props.onMembers)}>Miembros</button>
        <button type="button" onMouseDown={(event) => run(event, props.onRename)}>Cambiar nombre</button>
        <button type="button" onMouseDown={(event) => run(event, props.onEditInfo)}>Editar descripción y tema</button>
      </Row>
      <Row label="Copiar" caret onEnter={() => setSub("copy")} open={sub === "copy"}>
        <button type="button" onMouseDown={(event) => run(event, props.onCopyName)}>{channel ? "Nombre del canal" : "Nombre"}</button>
        <button type="button" onMouseDown={(event) => run(event, props.onCopyLink)}>Enlace</button>
      </Row>
      <button type="button" onMouseDown={(event) => run(event, props.onStar)}>{props.starred ? "Quitar de favoritos" : "Añadir a favoritos"}</button>
      <Row label="Mover a sección" caret onEnter={() => setSub("move")} open={sub === "move"}>
        {props.sections.map((section) => (
          <button key={section.id} type="button" onMouseDown={(event) => run(event, () => props.onMove(section.id))}>{section.name}</button>
        ))}
        <form className="ctx-form" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => { event.preventDefault(); if (sectionName.trim()) props.onCreateSection(sectionName.trim()); }}>
          <input value={sectionName} onChange={(event) => setSectionName(event.target.value)} placeholder="Nueva sección" />
          <button type="submit">Crear</button>
        </form>
      </Row>
      {props.sections.length > 0 && (
        <Row label="Gestionar secciones" caret onEnter={() => setSub("sections")} open={sub === "sections"}>
          {props.sections.map((section) => (
            <div key={section.id} className="ctx-section-row">
              <button type="button" onMouseDown={(event) => run(event, () => props.onRenameSection(section.id))}>Renombrar «{section.name}»</button>
              <button type="button" className="danger" onMouseDown={(event) => run(event, () => props.onDeleteSection(section.id))}>Eliminar sección</button>
            </div>
          ))}
        </Row>
      )}
      <div className="ctx-rule" />
      <div className="ctx-note">Recibirás notificaciones sobre...</div>
      <button type="button" className={props.mode === "all" ? "on" : ""} onMouseDown={(event) => run(event, () => props.onNotify("all"))}><Bell /> Todas las publicaciones nuevas {props.mode === "all" && <Check />}</button>
      <button type="button" className={props.mode === "mentions" ? "on" : ""} onMouseDown={(event) => run(event, () => props.onNotify("mentions"))}><Bell /> Solo menciones {props.mode === "mentions" && <Check />}</button>
      <button type="button" className={props.mode === "mute" ? "on" : ""} onMouseDown={(event) => run(event, () => props.onNotify("mute"))}><BellOff /> Silenciar y ocultar {props.mode === "mute" && <Check />}</button>
      <Row label="Más opciones" caret onEnter={() => setSub("more")} open={sub === "more"}>
        <button type="button" onMouseDown={(event) => run(event, props.onMarkRead)}>Marcar como leído</button>
        <button type="button" onMouseDown={(event) => run(event, props.onStar)}>{props.starred ? "Quitar destacado" : "Destacar"}</button>
        <button type="button" onMouseDown={(event) => run(event, props.onRename)}>Cambiar nombre</button>
      </Row>
      <div className="ctx-rule" />
      <button type="button" onMouseDown={(event) => run(event, props.onSplit)}><Split /> Abrir en vista dividida <kbd>Ctrl+Alt+clic</kbd></button>
      <button type="button" onMouseDown={(event) => run(event, props.onWindow)}><WindowIcon /> Abrir en nueva ventana <kbd>Ctrl+clic</kbd></button>
      {(canLeave || canDelete) && (
        <>
          <div className="ctx-rule" />
          {canLeave && <button type="button" className="danger" onMouseDown={(event) => run(event, props.onLeave)}>{channel ? "Abandonar canal" : "Salir del grupo"}</button>}
          {canDelete && <button type="button" className="danger" onMouseDown={(event) => run(event, props.onDelete)}>{channel ? "Eliminar canal" : "Eliminar conversación"}</button>}
        </>
      )}
    </div>
  );
}

function Row({ label, caret, open, onEnter, children }: { label: string; caret?: boolean; open?: boolean; onEnter: () => void; children: ReactNode }) {
  return (
    <div className={open ? "ctx-sub open" : "ctx-sub"} onMouseEnter={onEnter}>
      <button type="button" onMouseDown={(event) => { event.preventDefault(); event.stopPropagation(); onEnter(); }}>{label} {caret && <Caret />}</button>
      {open && <div className="ctx ctx-fly">{children}</div>}
    </div>
  );
}

function Caret() {
  return <svg viewBox="0 0 20 20" aria-hidden><path d="M8 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
}
function Check() {
  return <svg viewBox="0 0 20 20" aria-hidden><path d="M5 10.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
}
function Bell() {
  return <svg viewBox="0 0 20 20" aria-hidden><path d="M6 8a4 4 0 1 1 8 0c0 3 1.2 3.8 1.2 3.8H4.8S6 11 6 8zM8.5 15a1.5 1.5 0 0 0 3 0" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>;
}
function BellOff() {
  return <svg viewBox="0 0 20 20" aria-hidden><path d="M4 4l12 12M7 15a3 3 0 0 0 6 0M8 7.2A4 4 0 0 1 14 8c0 1.2.3 2 .7 2.6M6 8c0 3-1.2 3.8-1.2 3.8h7.2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>;
}
function Split() {
  return <svg viewBox="0 0 20 20" aria-hidden><path d="M4 4h5v12H4zM11 4h5v12h-5z" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>;
}
function WindowIcon() {
  return <svg viewBox="0 0 20 20" aria-hidden><path d="M4 5h8v8H4zM9 8h7v7H9" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>;
}

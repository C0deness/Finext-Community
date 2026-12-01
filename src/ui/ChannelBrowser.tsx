import { useMemo, useState } from "react";
import type { Channel, CommunityState, User } from "../types";
import { IconClose, IconHash, IconLock } from "./icons";

export function ChannelBrowser(props: {
  state: CommunityState;
  me: User;
  onClose: () => void;
  onOpen: (id: string) => void;
  onJoin: (id: string) => void;
  onCreate: () => void;
}) {
  const [q, setQ] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);

  const channels = useMemo(() => {
    const query = q.trim().toLowerCase();
    return props.state.channels
      .filter((channel) => channel.kind === "channel")
      .filter((channel) => {
        const member = channel.memberIds.includes(props.me.id);
        if (onlyMine && !member) return false;
        if (!member && channel.private) return false;
        if (!query) return true;
        return `${channel.name} ${channel.topic} ${channel.description}`.toLowerCase().includes(query);
      })
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
  }, [props.state.channels, props.me.id, q, onlyMine]);

  return (
    <div className="modal-back" onMouseDown={props.onClose}>
      <div className="modal wide" onMouseDown={(event) => event.stopPropagation()}>
        <div className="search-head">
          <h2 style={{ margin: 0, flex: 1 }}>Explorar canales</h2>
          <button className="ghost-btn" type="button" onClick={props.onCreate}>Crear canal</button>
          <button className="icon-btn" type="button" onClick={props.onClose} aria-label="Cerrar"><IconClose size={16} /></button>
        </div>
        <input className="search-input" autoFocus placeholder="Buscar canales por nombre, tema o descripción" value={q} onChange={(event) => setQ(event.target.value)} />
        <label className="member" style={{ marginTop: 8 }}>
          <input type="checkbox" checked={onlyMine} onChange={(event) => setOnlyMine(event.target.checked)} />
          Solo mis canales
        </label>
        <div className="search-results" style={{ marginTop: 12 }}>
          {!channels.length && <p className="lead">No hay canales con ese criterio.</p>}
          {channels.map((channel) => {
            const member = channel.memberIds.includes(props.me.id);
            return (
              <div key={channel.id} className="browse-row">
                <div>
                  <b className="browse-title">{channel.private ? <IconLock size={14} /> : <IconHash size={14} />}<span>{channel.name}</span></b>
                  <p>{channel.topic || channel.description || "Sin descripción"}</p>
                  <div className="meta">{channel.memberIds.length} miembros · {channel.private ? "Privado" : "Público"}</div>
                </div>
                <div className="browse-actions">
                  {member ? (
                    <button className="primary-btn" type="button" onClick={() => { props.onOpen(channel.id); props.onClose(); }}>Abrir</button>
                  ) : (
                    <button className="primary-btn" type="button" onClick={() => props.onJoin(channel.id)}>Unirme</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ConversationEditor(props: {
  channel: Channel;
  users: User[];
  meId: string;
  mode: "rename" | "info";
  onClose: () => void;
  onSave: (patch: { name?: string; topic?: string; description?: string; private?: boolean }) => void;
}) {
  const initialName = props.channel.kind === "channel"
    ? props.channel.name
    : (props.channel.displayName || props.channel.name);
  const [name, setName] = useState(initialName);
  const [topic, setTopic] = useState(props.channel.topic || "");
  const [description, setDescription] = useState(props.channel.description || "");
  const [isPrivate, setPrivate] = useState(props.channel.private);

  return (
    <div className="modal-back" onMouseDown={props.onClose}>
      <form
        className="modal"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          if (props.mode === "rename") props.onSave({ name: name.trim() });
          else props.onSave({ topic: topic.trim(), description: description.trim(), private: props.channel.kind === "channel" ? isPrivate : undefined });
          props.onClose();
        }}
      >
        <h2>{props.mode === "rename" ? "Cambiar nombre" : "Editar información"}</h2>
        {props.mode === "rename" ? (
          <label className="field">
            Nombre
            <input value={name} onChange={(event) => setName(event.target.value)} autoFocus placeholder={props.channel.kind === "channel" ? "nombre-del-canal" : "Nombre visible"} />
          </label>
        ) : (
          <>
            <label className="field">Tema<input value={topic} onChange={(event) => setTopic(event.target.value)} autoFocus /></label>
            <label className="field">Descripción<input value={description} onChange={(event) => setDescription(event.target.value)} /></label>
            {props.channel.kind === "channel" && props.channel.id !== "c-general" && (
              <label className="member"><input type="checkbox" checked={isPrivate} onChange={(event) => setPrivate(event.target.checked)} /> Canal privado</label>
            )}
          </>
        )}
        <div className="modal-actions">
          <button className="ghost-btn" type="button" onClick={props.onClose}>Cancelar</button>
          <button className="primary-btn" type="submit">Guardar</button>
        </div>
      </form>
    </div>
  );
}

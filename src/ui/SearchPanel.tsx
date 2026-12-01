import { useMemo, useState } from "react";
import type { Channel, CommunityState, Message, User } from "../types";
import { formatDay, formatTime } from "../text";
import { IconClose } from "./icons";

type Hit =
  | { kind: "message"; message: Message; score: number }
  | { kind: "channel"; channel: Channel; score: number }
  | { kind: "person"; user: User; score: number };

function parseQuery(raw: string) {
  const filters = {
    in: "" as string,
    from: "" as string,
    has: "" as string,
    before: "" as string,
    after: "" as string,
  };
  const parts: string[] = [];
  for (const token of raw.trim().split(/\s+/).filter(Boolean)) {
    const match = /^(in|from|has|before|after):(.+)$/i.exec(token);
    if (match) {
      const key = match[1].toLowerCase() as keyof typeof filters;
      filters[key] = match[2].replace(/^#/, "").toLowerCase();
    } else {
      parts.push(token.toLowerCase());
    }
  }
  return { filters, text: parts.join(" ") };
}

function titleOf(channel: Channel, users: User[], meId: string) {
  if (channel.displayName?.trim()) return channel.displayName.trim();
  if (channel.kind === "channel") return `${channel.private ? "" : "#"}${channel.name}`;
  const others = users.filter((user) => channel.memberIds.includes(user.id) && user.id !== meId);
  return others.map((user) => user.name).join(", ") || channel.name;
}

export function SearchPanel(props: {
  state: CommunityState;
  me: User;
  query: string;
  setQuery: (value: string) => void;
  onClose: () => void;
  onOpenMessage: (message: Message) => void;
  onOpenChannel: (id: string) => void;
  onOpenPerson: (user: User) => void;
}) {
  const [tab, setTab] = useState<"all" | "messages" | "channels" | "people">("all");
  const parsed = useMemo(() => parseQuery(props.query), [props.query]);

  const hits = useMemo(() => {
    const { filters, text } = parsed;
    const mine = props.state.channels.filter((channel) => channel.memberIds.includes(props.me.id));
    const result: Hit[] = [];

    for (const channel of mine) {
      if (filters.in && !channel.name.toLowerCase().includes(filters.in) && !(channel.displayName || "").toLowerCase().includes(filters.in)) continue;
      const label = titleOf(channel, props.state.users, props.me.id).toLowerCase();
      const blob = `${channel.name} ${channel.displayName || ""} ${channel.topic} ${channel.description}`.toLowerCase();
      if (!text || blob.includes(text) || label.includes(text)) {
        result.push({ kind: "channel", channel, score: text && channel.name.toLowerCase() === text ? 30 : 10 });
      }
    }

    for (const user of props.state.users) {
      if (filters.from && !user.name.toLowerCase().includes(filters.from)) continue;
      const blob = `${user.name} ${user.title} ${user.email || ""} ${user.status}`.toLowerCase();
      if (!text || blob.includes(text)) {
        result.push({ kind: "person", user, score: text && user.name.toLowerCase() === text ? 28 : 8 });
      }
    }

    for (const message of props.state.messages) {
      if (message.deleted) continue;
      const channel = props.state.channels.find((item) => item.id === message.channelId);
      if (!channel || !channel.memberIds.includes(props.me.id)) continue;
      if (filters.in && !channel.name.toLowerCase().includes(filters.in) && !(channel.displayName || "").toLowerCase().includes(filters.in)) continue;
      const author = props.state.users.find((user) => user.id === message.userId);
      if (filters.from && !(author?.name.toLowerCase().includes(filters.from))) continue;
      if (filters.has === "link" && !/https?:\/\//i.test(message.text)) continue;
      if (filters.has === "file" && !message.attachments.length) continue;
      if (filters.has === "pin" && !message.pinned) continue;
      if (filters.has === "reaction" && !message.reactions.length) continue;
      if (filters.after) {
        const at = Date.parse(filters.after);
        if (Number.isFinite(at) && message.createdAt < at) continue;
      }
      if (filters.before) {
        const at = Date.parse(filters.before);
        if (Number.isFinite(at) && message.createdAt > at) continue;
      }
      const blob = message.text.toLowerCase();
      if (text && !blob.includes(text)) continue;
      result.push({ kind: "message", message, score: text ? 20 + (blob.startsWith(text) ? 5 : 0) : 5 });
    }

    return result.sort((a, b) => b.score - a.score).slice(0, 80);
  }, [parsed, props.state, props.me.id]);

  const visible = hits.filter((hit) => {
    if (tab === "all") return true;
    if (tab === "messages") return hit.kind === "message";
    if (tab === "channels") return hit.kind === "channel";
    return hit.kind === "person";
  });

  const applyFilter = (token: string) => {
    const base = props.query.replace(/\s+/g, " ").trim();
    if (base.split(/\s+/).some((part) => part.toLowerCase().startsWith(token.split(":")[0].toLowerCase() + ":"))) {
      props.setQuery(base);
      return;
    }
    props.setQuery(base ? `${base} ${token}` : token);
  };

  const filters: { label: string; token: string; active: boolean }[] = [
    { label: "En un canal", token: "in:", active: Boolean(parsed.filters.in) },
    { label: "De alguien", token: "from:", active: Boolean(parsed.filters.from) },
    { label: "Con enlace", token: "has:link", active: parsed.filters.has === "link" },
    { label: "Con archivo", token: "has:file", active: parsed.filters.has === "file" },
    { label: "Fijados", token: "has:pin", active: parsed.filters.has === "pin" },
    { label: "Con reacción", token: "has:reaction", active: parsed.filters.has === "reaction" },
  ];

  return (
    <div className="modal-back" onMouseDown={props.onClose}>
      <div className="modal wide search-modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="search-head">
          <input
            className="search-input"
            autoFocus
            placeholder="Buscar en Finext Community"
            value={props.query}
            onChange={(event) => props.setQuery(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Escape") props.onClose(); }}
          />
          <button className="icon-btn" type="button" onClick={props.onClose} aria-label="Cerrar"><IconClose size={16} /></button>
        </div>
        <div className="search-tabs">
          {([["all", "Todo"], ["messages", "Mensajes"], ["channels", "Canales"], ["people", "Personas"]] as const).map(([id, label]) => (
            <button key={id} type="button" className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>
        <div className="search-filters" aria-label="Filtros de búsqueda">
          {filters.map((filter) => (
            <button
              key={filter.token}
              type="button"
              className={filter.active ? "search-chip on" : "search-chip"}
              onClick={() => applyFilter(filter.token)}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <div className="search-results">
          {!props.query.trim() && <p className="lead">Escribe para buscar en mensajes, canales y personas.</p>}
          {props.query.trim() && !visible.length && <p className="lead">Sin resultados.</p>}
          {visible.map((hit) => {
            if (hit.kind === "channel") {
              return (
                <button key={`c-${hit.channel.id}`} className="search-hit" type="button" onClick={() => { props.onOpenChannel(hit.channel.id); props.onClose(); }}>
                  <b>{titleOf(hit.channel, props.state.users, props.me.id)}</b>
                  <p>{hit.channel.topic || hit.channel.description || "Canal"}</p>
                </button>
              );
            }
            if (hit.kind === "person") {
              return (
                <button key={`u-${hit.user.id}`} className="search-hit" type="button" onClick={() => { props.onOpenPerson(hit.user); props.onClose(); }}>
                  <b>{hit.user.name}</b>
                  <p>{hit.user.title || hit.user.email || hit.user.status}</p>
                </button>
              );
            }
            const message = hit.message;
            const user = props.state.users.find((item) => item.id === message.userId);
            const channel = props.state.channels.find((item) => item.id === message.channelId);
            return (
              <button key={`m-${message.id}`} className="search-hit" type="button" onClick={() => { props.onOpenMessage(message); props.onClose(); }}>
                <b>{user?.name}</b>
                <p>{message.text}</p>
                <div className="meta">{channel ? titleOf(channel, props.state.users, props.me.id) : ""} · {formatDay(message.createdAt)} {formatTime(message.createdAt)}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

import type { ReactNode } from "react";
import type { User } from "./types";

const TOKEN =
  /(\*\*[^*]+\*\*|\*[^*]+\*|~~[^~]+~~|`[^`]+`|https?:\/\/[^\s<>]+|@[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 .'-]{0,48}|#[a-z0-9-]+)/g;

/** Marcador oculto de solicitud de firma embebido en DMs del bot. */
export function parseSignRequestId(text: string): string | null {
  const match = /\[\[sign:([a-zA-Z0-9_-]+)\]\]/.exec(text || "");
  return match?.[1] || null;
}

export function stripSignMarker(text: string): string {
  return String(text || "")
    .replace(/\[\[sign:[a-zA-Z0-9_-]+\]\]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function renderRich(text: string, users: User[], onChannel?: (name: string) => void, me?: User | null): ReactNode[] {
  const nodes: ReactNode[] = [];
  const lines = stripSignMarker(text).split("\n");
  let inCode = false;
  const codeBuf: string[] = [];

  const flushCode = (key: string) => {
    nodes.push(
      <pre key={`code-${key}`} className="rich-code">
        <code>{codeBuf.join("\n")}</code>
      </pre>,
    );
    codeBuf.length = 0;
  };

  lines.forEach((line, lineIndex) => {
    if (line.trim().startsWith("```")) {
      if (inCode) {
        flushCode(String(lineIndex));
        inCode = false;
      } else {
        inCode = true;
      }
      return;
    }
    if (inCode) {
      codeBuf.push(line);
      return;
    }
    if (lineIndex > 0 && nodes.length) nodes.push(<br key={`br-${lineIndex}`} />);
    if (/^>\s?/.test(line)) {
      nodes.push(
        <blockquote key={`q-${lineIndex}`} className="rich-quote">
          {inline(line.replace(/^>\s?/, ""), users, onChannel, me, `${lineIndex}`)}
        </blockquote>,
      );
      return;
    }
    if (/^(\s*[-•]\s+)/.test(line)) {
      nodes.push(
        <span key={`li-${lineIndex}`} className="rich-li">
          {inline(line.replace(/^\s*[-•]\s+/, ""), users, onChannel, me, `${lineIndex}`)}
        </span>,
      );
      return;
    }
    nodes.push(...inline(line, users, onChannel, me, `${lineIndex}`));
  });

  if (inCode && codeBuf.length) flushCode("eof");
  return nodes;
}

function resolveMention(raw: string, users: User[]) {
  const text = raw.replace(/[.,;:!?]+$/g, "");
  const lower = text.toLowerCase();
  const specials: { labels: string[]; display: string }[] = [
    { labels: ["canal", "channel"], display: "canal" },
    { labels: ["aquí", "aqui", "here"], display: "aquí" },
  ];
  for (const special of specials) {
    const hit = special.labels.find((label) => lower === label || lower.startsWith(`${label} `));
    if (hit) {
      return {
        kind: "special" as const,
        label: special.display,
        rest: text.slice(hit.length) + raw.slice(text.length),
      };
    }
  }
  const hit = [...users]
    .sort((a, b) => b.name.length - a.name.length)
    .find((user) => {
      const name = user.name.toLowerCase();
      if (lower === name) return true;
      if (!lower.startsWith(name)) return false;
      const next = text[user.name.length] || "";
      return !next || /[\s.,;:!?]/.test(next);
    });
  if (hit) {
    return {
      kind: "user" as const,
      label: hit.name,
      user: hit,
      rest: text.slice(hit.name.length) + raw.slice(text.length),
    };
  }
  // Si el regex se comió texto de más, quédate con la primera palabra.
  const first = text.split(/\s+/)[0] || text;
  return {
    kind: "unknown" as const,
    label: first,
    rest: text.slice(first.length) + raw.slice(text.length),
  };
}

function inline(
  line: string,
  users: User[],
  onChannel: ((name: string) => void) | undefined,
  me: User | null | undefined,
  keyPrefix: string,
) {
  const nodes: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  const re = new RegExp(TOKEN);
  let index = 0;
  while ((match = re.exec(line))) {
    if (match.index > last) nodes.push(line.slice(last, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${index++}`;
    if (token.startsWith("**")) nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    else if (token.startsWith("~~")) nodes.push(<s key={key}>{token.slice(2, -2)}</s>);
    else if (token.startsWith("`")) nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    else if (token.startsWith("*")) nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    else if (token.startsWith("http")) {
      const clean = token.replace(/[),.;]+$/, "");
      const trail = token.slice(clean.length);
      nodes.push(
        <a key={key} href={clean} target="_blank" rel="noreferrer">
          {clean}
        </a>,
      );
      if (trail) nodes.push(trail);
    } else if (token.startsWith("@")) {
      const resolved = resolveMention(token.slice(1), users);
      const isMe = Boolean(me && resolved.kind === "user" && resolved.user?.id === me.id);
      const className = [
        "mention",
        `mention-${resolved.kind}`,
        isMe ? "mention-me" : "",
      ].filter(Boolean).join(" ");
      nodes.push(
        <span
          key={key}
          className={className}
          title={resolved.kind === "special" ? "Aviso a todo el canal" : `Mención a ${resolved.label}`}
        >
          <span className="mention-at" aria-hidden>@</span>
          <span className="mention-name">{resolved.label}</span>
        </span>,
      );
      if (resolved.rest) nodes.push(resolved.rest);
    } else if (token.startsWith("#") && onChannel) {
      nodes.push(
        <button key={key} type="button" className="channel-link" onClick={() => onChannel(token.slice(1))}>
          {token}
        </button>,
      );
    } else nodes.push(token);
    last = match.index + token.length;
  }
  if (last < line.length) nodes.push(line.slice(last));
  return nodes;
}

export function formatTime(ts: number) {
  return new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit" }).format(ts);
}

export function formatDay(ts: number) {
  const date = new Date(ts);
  const today = new Date();
  const yday = new Date();
  yday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Hoy";
  if (date.toDateString() === yday.toDateString()) return "Ayer";
  return new Intl.DateTimeFormat("es", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

export function sameDay(a: number, b: number) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase();
}

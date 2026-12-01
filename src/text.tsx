import type { ReactNode } from "react";
import type { User } from "./types";

const TOKEN =
  /(\*\*[^*]+\*\*|\*[^*]+\*|~~[^~]+~~|`[^`]+`|https?:\/\/[^\s<>]+|@[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 .'-]{0,48}|#[a-z0-9-]+)/g;

export function renderRich(text: string, users: User[], onChannel?: (name: string) => void): ReactNode[] {
  const nodes: ReactNode[] = [];
  const lines = text.split("\n");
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
          {inline(line.replace(/^>\s?/, ""), users, onChannel, `${lineIndex}`)}
        </blockquote>,
      );
      return;
    }
    if (/^(\s*[-•]\s+)/.test(line)) {
      nodes.push(
        <span key={`li-${lineIndex}`} className="rich-li">
          {inline(line.replace(/^\s*[-•]\s+/, ""), users, onChannel, `${lineIndex}`)}
        </span>,
      );
      return;
    }
    nodes.push(...inline(line, users, onChannel, `${lineIndex}`));
  });

  if (inCode && codeBuf.length) flushCode("eof");
  return nodes;
}

function inline(line: string, users: User[], onChannel: ((name: string) => void) | undefined, keyPrefix: string) {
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
      const name = token.slice(1).trim();
      const special = ["canal", "aqui", "aquí", "here", "channel"].includes(name.toLowerCase());
      const known = special || users.some((u) => u.name.toLowerCase() === name.toLowerCase());
      nodes.push(
        <span key={key} className={known ? "mention" : undefined}>
          @{name}
        </span>,
      );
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

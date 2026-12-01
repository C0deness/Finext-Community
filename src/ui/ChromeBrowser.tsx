import { useEffect, useMemo, useState, type ReactNode, type RefObject } from "react";
import type { EmbedName } from "../types";

const BOOKMARKS_KEY = "finext-browser-bookmarks-v1";

export type BrowserBookmark = {
  id: string;
  title: string;
  url: string;
  name: EmbedName;
};

function loadBookmarks(): BrowserBookmark[] {
  try {
    const raw = JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((item) => item && typeof item.url === "string") : [];
  } catch {
    return [];
  }
}

function saveBookmarks(items: BrowserBookmark[]) {
  localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(items.slice(0, 80)));
}

function normalizeUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[\w.-]+\.[a-z]{2,}([/:].*)?$/i.test(trimmed)) return `https://${trimmed}`;
  return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
}

function sameUrl(a: string, b: string) {
  try {
    const left = new URL(a);
    const right = new URL(b);
    return left.href.replace(/\/$/, "") === right.href.replace(/\/$/, "");
  } catch {
    return a === b;
  }
}

type Props = {
  name: EmbedName;
  url: string;
  title: string;
  back: boolean;
  forward: boolean;
  homeUrl: string;
  note?: ReactNode;
  extras?: ReactNode;
  onShare?: (text: string) => void;
  onNavigate: (url: string) => void;
  frameRef: RefObject<HTMLDivElement | null>;
};

export function ChromeBrowser(props: Props) {
  const [draft, setDraft] = useState(props.url);
  const [bookmarks, setBookmarks] = useState(loadBookmarks);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setDraft(props.url);
  }, [props.url]);

  const starred = useMemo(
    () => bookmarks.some((item) => item.name === props.name && sameUrl(item.url, props.url)),
    [bookmarks, props.name, props.url],
  );
  const mine = useMemo(
    () => bookmarks.filter((item) => item.name === props.name),
    [bookmarks, props.name],
  );

  const go = (value: string) => {
    const next = normalizeUrl(value);
    if (!next) return;
    props.onNavigate(next);
  };

  const toggleStar = () => {
    if (!props.url) return;
    setBookmarks((curr) => {
      const exists = curr.find((item) => item.name === props.name && sameUrl(item.url, props.url));
      const next = exists
        ? curr.filter((item) => item.id !== exists.id)
        : [{ id: `bm-${Date.now()}`, title: props.title || props.url, url: props.url, name: props.name }, ...curr];
      saveBookmarks(next);
      return next;
    });
  };

  const removeBookmark = (id: string) => {
    setBookmarks((curr) => {
      const next = curr.filter((item) => item.id !== id);
      saveBookmarks(next);
      return next;
    });
  };

  return (
    <div className="g-embed chrome-browser">
      <div className="chrome-bar" role="navigation" aria-label="Navegador">
        <div className="chrome-nav">
          <button type="button" className="chrome-btn" title="Atrás" disabled={!props.back} onClick={() => void window.finext?.embed.back(props.name)}>
            <svg viewBox="0 0 20 20" aria-hidden><path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" className="chrome-btn" title="Adelante" disabled={!props.forward} onClick={() => void window.finext?.embed.forward(props.name)}>
            <svg viewBox="0 0 20 20" aria-hidden><path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" className="chrome-btn" title="Recargar" onClick={() => void window.finext?.embed.reload(props.name)}>
            <svg viewBox="0 0 20 20" aria-hidden><path d="M4.5 10a5.5 5.5 0 1 0 1.4-3.7M4.5 4.5v3.2h3.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" className="chrome-btn" title="Inicio" onClick={() => props.onNavigate(props.homeUrl)}>
            <svg viewBox="0 0 20 20" aria-hidden><path d="M3.5 9.5 10 4l6.5 5.5V16a1 1 0 0 1-1 1h-3.5v-4.5H8V17H4.5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
          </button>
        </div>
        <form
          className="chrome-omnibox"
          onSubmit={(event) => {
            event.preventDefault();
            go(draft);
          }}
        >
          <svg viewBox="0 0 20 20" aria-hidden><path d="M10 17.2a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4z" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M10 6.2v4.2l2.6 1.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
            spellCheck={false}
            aria-label="Dirección"
            placeholder="Buscar en Google o escribir una URL"
          />
        </form>
        <div className="chrome-actions">
          <button type="button" className={starred ? "chrome-btn starred" : "chrome-btn"} title={starred ? "Quitar de favoritos" : "Guardar favorito"} onClick={toggleStar}>
            <svg viewBox="0 0 20 20" aria-hidden>
              <path
                d="M10 2.8 12.1 7.4l5 .4-3.8 3.3 1.2 4.8L10 13.8 5.5 15.9l1.2-4.8L2.9 7.8l5-.4z"
                fill={starred ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <div className="chrome-more-wrap">
            <button type="button" className="chrome-btn" title="Más" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>⋯</button>
            {menuOpen && (
              <div className="chrome-menu" onMouseDown={(event) => event.stopPropagation()}>
                <button type="button" onClick={() => { props.onNavigate(props.homeUrl); setMenuOpen(false); }}>Ir al inicio</button>
                <button type="button" onClick={() => { void navigator.clipboard.writeText(props.url); setMenuOpen(false); }}>Copiar URL</button>
                <button type="button" onClick={() => { window.open(props.url || props.homeUrl, "_blank"); setMenuOpen(false); }}>Abrir fuera de Finext</button>
                {props.onShare && (
                  <button type="button" onClick={() => { props.onShare?.(`${props.title || "Página"}\n${props.url}`); setMenuOpen(false); }}>Compartir en el canal</button>
                )}
                {props.extras}
              </div>
            )}
          </div>
        </div>
      </div>
      {mine.length > 0 && (
        <div className="chrome-bookmarks" aria-label="Favoritos">
          {mine.map((item) => (
            <button
              key={item.id}
              type="button"
              className="chrome-bookmark"
              title={item.url}
              onClick={() => props.onNavigate(item.url)}
              onContextMenu={(event) => {
                event.preventDefault();
                removeBookmark(item.id);
              }}
            >
              {item.title || item.url.replace(/^https?:\/\//, "")}
            </button>
          ))}
        </div>
      )}
      {props.note ? <div className="g-signin-note">{props.note}</div> : null}
      <div className="g-frame-wrap" ref={props.frameRef} />
    </div>
  );
}

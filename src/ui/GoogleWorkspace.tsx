import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GoogleAppId, GoogleStatus } from "../types";
import { ChromeBrowser } from "./ChromeBrowser";
import { PARTNER_APPS, type PartnerAppId } from "./PartnerApps";

export const GOOGLE_APPS: { id: GoogleAppId; name: string; icon: string; blurb: string }[] = [
  { id: "gmail", name: "Gmail", icon: "./brand/google/gmail.png", blurb: "El correo de Google: bandeja, etiquetas, búsqueda y envío de mensajes." },
  { id: "calendar", name: "Google Calendar", icon: "./brand/google/calendar.png", blurb: "La agenda de Google: eventos, invitaciones, salas y recordatorios." },
  { id: "drive", name: "Google Drive", icon: "./brand/google/drive.png", blurb: "Carpetas, archivos, búsqueda y compartidos, con la interfaz de Drive." },
  { id: "docs", name: "Documentos", icon: "./brand/google/docs.png", blurb: "El editor de Documentos de Google, para escribir y revisar con el equipo." },
  { id: "sheets", name: "Hojas de cálculo", icon: "./brand/google/sheets.png", blurb: "El editor de Hojas de cálculo de Google, con fórmulas y datos del día a día." },
  { id: "meet", name: "Google Meet", icon: "./brand/google/meet.png", blurb: "Videollamadas de Meet, con cámara, micrófono y pantalla compartida." },
  { id: "tasks", name: "Google Tasks", icon: "./brand/google/tasks.png", blurb: "Las listas de Google Tasks, con fechas y tareas pendientes." },
];

type EventItem = { id: string; title: string; start: string };
type Card = { kind: string; title: string; subtitle: string; url: string };

const GOOGLE_HOME: Record<GoogleAppId, string> = {
  // Sin #inbox: el hash se pegaba a CookieMismatch (#inbox) y rompía la recuperación.
  gmail: "https://mail.google.com/mail/u/0/",
  calendar: "https://calendar.google.com/calendar/u/0/r",
  drive: "https://drive.google.com/drive/u/0/my-drive",
  docs: "https://docs.google.com/document/u/0/?usp=docs_home",
  sheets: "https://docs.google.com/spreadsheets/u/0/?usp=sheets_home",
  meet: "https://meet.google.com/landing",
  tasks: "https://tasks.google.com/embed/?origin=https://calendar.google.com&fullWidth=1",
};

const GOOGLE_SIGNED_KEY = "finext-google-signed-in-v4";

/** Solo acepta URLs del producto Google correcto (evita que Drive/Docs hereden Calendar). */
function urlBelongsToApp(id: GoogleAppId, url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();
  if (host === "accounts.google.com") return false;
  switch (id) {
    case "gmail":
      return host === "mail.google.com" || host === "gmail.google.com";
    case "calendar":
      return host === "calendar.google.com";
    case "drive":
      return host === "drive.google.com";
    case "docs":
      return (host === "docs.google.com" || host === "document.google.com")
        && path.includes("/document")
        && !path.includes("/spreadsheets");
    case "sheets":
      return (host === "docs.google.com" || host === "sheets.google.com")
        && (path.includes("/spreadsheets") || path.includes("/sheets"));
    case "meet":
      return host === "meet.google.com";
    case "tasks":
      return host === "tasks.google.com";
    default:
      return false;
  }
}

export function useGoogle(profileId: string, notify: boolean) {
  const [status, setStatus] = useState<GoogleStatus>({ configured: false, connected: false });
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const next = await window.finext?.google.status(profileId);
    if (next) setStatus(next);
  }, [profileId]);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    if (!status.connected || !notify) return;
    const seen = new Set<string>();
    const tick = async () => {
      const data = await window.finext?.google.call(profileId, "calendar.upcoming");
      const events = (data?.events as EventItem[] | undefined) || [];
      const now = Date.now();
      for (const event of events) {
        const start = Date.parse(event.start);
        if (!Number.isNaN(start) && start > now && start - now <= 10 * 60 * 1000 && !seen.has(event.id)) {
          seen.add(event.id);
          window.finext?.notify("Google Calendar", `${event.title} empieza en menos de 10 minutos`);
        }
      }
    };
    void tick();
    const timer = window.setInterval(() => void tick(), 60000);
    return () => window.clearInterval(timer);
  }, [status.connected, notify, profileId]);

  const run = useCallback(async (work: () => Promise<GoogleStatus | { configured: boolean; error?: string } | undefined>) => {
    setBusy(true);
    try {
      const next = await work();
      if (next && "connected" in next) setStatus(next);
      else await refresh();
      return next;
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  const call = useCallback((action: string, payload?: Record<string, unknown>) => {
    return window.finext!.google.call(profileId, action, payload);
  }, [profileId]);

  return useMemo(() => ({
    status,
    busy,
    refresh,
    connect: () => run(() => window.finext!.google.connect(profileId)),
    disconnect: () => run(() => window.finext!.google.disconnect(profileId)),
    importClient: () => run(() => window.finext!.google.importClient()),
    saveClient: (clientId: string, clientSecret: string) => run(() => window.finext!.google.setClient(clientId, clientSecret)),
    call,
  }), [status, busy, refresh, run, call, profileId]);
}

export type GoogleApi = ReturnType<typeof useGoogle>;

export function AppMark({ id, name }: { id: GoogleAppId; name?: string }) {
  const app = GOOGLE_APPS.find((item) => item.id === id);
  if (!app) return null;
  return <img className="g-mark" src={app.icon} alt="" title={name || app.name} />;
}

export function GoogleSurface({ view, google, onOpen, onShare }: { view: GoogleAppId | "directory"; google: GoogleApi; onOpen: (id: GoogleAppId | "outlook" | PartnerAppId | "directory") => void; onShare: (text: string) => void }) {
  if (view === "directory") return <Directory google={google} onOpen={onOpen} />;
  return <AppHome id={view} google={google} onShare={onShare} />;
}

function Directory({ google, onOpen }: { google: GoogleApi; onOpen: (id: GoogleAppId | "outlook" | PartnerAppId) => void }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const apps = GOOGLE_APPS.filter((app) => app.name.toLowerCase().includes(q) || app.blurb.toLowerCase().includes(q));
  const partners = PARTNER_APPS.filter((app) => !q || app.name.toLowerCase().includes(q) || app.blurb.toLowerCase().includes(q) || app.id.includes(q));
  return (
    <section className="g-directory">
      <header className="header"><h1>Aplicaciones</h1></header>
      <div className="g-dir-body">
        <input className="g-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nombre" />
        <div className="g-banner">
          <div>
            <h2>Apps del ecosistema Finext</h2>
            <p>Finext, tucoxe, Trello y draw.io van primero. Google y Outlook siguen con su propia sesión.</p>
          </div>
          {google.status.connected
            ? <span className="g-account">{google.status.email}</span>
            : <button className="primary-btn" type="button" disabled={google.busy} onClick={() => void google.connect()}>Conectar con Google</button>}
        </div>
        {google.status.error && <p className="g-error">{google.status.error}</p>}
        <h3>Finext y productividad</h3>
        <div className="g-catalog">
          {partners.map((app) => (
            <button key={app.id} className="g-catalog-row" type="button" onClick={() => onOpen(app.id)}>
              <img className="g-mark" src={app.icon} alt="" />
              <span>
                <strong>{app.name}</strong>
                <em>{app.blurb}</em>
              </span>
              <span className="g-open">Abrir</span>
            </button>
          ))}
        </div>
        <h3>Google y Microsoft</h3>
        <div className="g-catalog">
          {apps.map((app) => (
            <button key={app.id} className="g-catalog-row" type="button" onClick={() => onOpen(app.id)}>
              <AppMark id={app.id} />
              <span>
                <strong>{app.name}</strong>
                <em>{app.blurb}</em>
              </span>
              <span className="g-open">Abrir</span>
            </button>
          ))}
          {(!q || "outlook".includes(q) || "correo calendario contactos".includes(q)) && (
            <button className="g-catalog-row" type="button" onClick={() => onOpen("outlook")}>
              <img className="g-mark" src="./brand/outlook.png" alt="" />
              <span>
                <strong>Outlook</strong>
                <em>El Outlook de Microsoft completo: correo, calendario, contactos y tareas.</em>
              </span>
              <span className="g-open">Abrir</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function rememberedUrl(id: GoogleAppId) {
  const saved = localStorage.getItem(`finext-google-url:${id}`) || "";
  if (saved && urlBelongsToApp(id, saved)) return saved;
  if (saved) localStorage.removeItem(`finext-google-url:${id}`);
  return GOOGLE_HOME[id];
}

function clearWrongGoogleMemories() {
  for (const app of GOOGLE_APPS) {
    const saved = localStorage.getItem(`finext-google-url:${app.id}`) || "";
    if (saved && !urlBelongsToApp(app.id, saved)) {
      localStorage.removeItem(`finext-google-url:${app.id}`);
    }
  }
}

function AppHome({ id, google, onShare }: { id: GoogleAppId; google: GoogleApi; onShare: (text: string) => void }) {
  useEffect(() => { clearWrongGoogleMemories(); }, [id]);
  return (
    <section className="g-home g-home-fill">
      {google.status.error && <p className="g-error" style={{ margin: 0, padding: "6px 12px" }}>{google.status.error}</p>}
      <GoogleFrame
        key={id}
        id={id}
        onShare={onShare}
        notifyConnected={google.status.connected}
        notifyBusy={google.busy}
        onConnect={() => void google.connect()}
        onDisconnect={() => void google.disconnect()}
      />
    </section>
  );
}

function GoogleFrame({
  id,
  onShare,
  notifyConnected,
  notifyBusy,
  onConnect,
  onDisconnect,
}: {
  id: GoogleAppId;
  onShare: (text: string) => void;
  notifyConnected?: boolean;
  notifyBusy?: boolean;
  onConnect?: () => void;
  onDisconnect?: () => void;
}) {
  const holeRef = useRef<HTMLDivElement>(null);
  const mismatchLock = useRef(false);
  const [ready, setReady] = useState(() => localStorage.getItem(GOOGLE_SIGNED_KEY) === "1");
  const [gateError, setGateError] = useState("");
  const [busy, setBusy] = useState(false);
  const [src, setSrc] = useState(() => rememberedUrl(id));
  const [url, setUrl] = useState(src);
  const [title, setTitle] = useState("");
  const [back, setBack] = useState(false);
  const [forward, setForward] = useState(false);
  const [ticket, setTicket] = useState(0);

  const activateImportedSession = () => {
    localStorage.setItem(GOOGLE_SIGNED_KEY, "1");
    localStorage.removeItem("finext-google-signed-in-v3");
    mismatchLock.current = false;
    setSrc(GOOGLE_HOME[id]);
    setReady(true);
    setTicket((value) => value + 1);
  };

  const forceReauth = (message: string) => {
    localStorage.removeItem(GOOGLE_SIGNED_KEY);
    localStorage.removeItem(`finext-google-url:${id}`);
    mismatchLock.current = false;
    setReady(false);
    setBusy(false);
    setGateError(message);
    void window.finext?.embed.hide("google");
  };

  useEffect(() => {
    const offSession = window.finext?.google.onChromeSession((data) => {
      if (data?.state !== "ready") return;
      setBusy(false);
      setGateError("");
      activateImportedSession();
    });
    const offStatus = window.finext?.google.onChromeStatus((data) => {
      if (data?.state === "waiting") {
        setBusy(true);
        setGateError(data.error || "Esperando a que inicies sesión en la ventana Finext de Chrome…");
      } else if (data?.state === "timeout") {
        setBusy(false);
        setGateError(data.error || "Se agotó el tiempo de espera.");
      } else if (data?.state === "ready") {
        setBusy(false);
        setGateError("");
      }
    });
    const offMismatch = window.finext?.google.onCookieMismatch?.((data) => {
      forceReauth(data?.error || "CookieMismatch: vuelve a iniciar sesión en la ventana Finext de Chrome e importa la sesión.");
    });
    void window.finext?.google.importChromeSession().then((result) => {
      if (result?.ok && !ready) activateImportedSession();
    });
    return () => {
      offSession?.();
      offStatus?.();
      offMismatch?.();
    };
  }, [id]);

  const openChromeLogin = async () => {
    setGateError("");
    setBusy(true);
    const opened = await window.finext?.google.openChromeLogin(GOOGLE_HOME[id]);
    if (opened && opened.ok === false) {
      setBusy(false);
      setGateError(opened.error || "No se pudo abrir Chrome.");
      return;
    }
    setGateError("Esperando a que inicies sesión en la ventana Finext de Chrome…");
    // El proceso principal vigila solo y emite google:chrome-session al detectar login.
  };

  const importSession = async () => {
    setBusy(true);
    setGateError("");
    const result = await window.finext?.google.importChromeSession();
    setBusy(false);
    if (!result?.ok) {
      setGateError(result?.error || "No se pudo traer la sesión de Chrome.");
      return;
    }
    activateImportedSession();
  };

  useEffect(() => {
    if (!ready) {
      void window.finext?.embed.hide("google");
      return;
    }
    const embed = window.finext?.embed;
    if (!embed) return;
    const apply = (data: { name?: string; url: string; title: string; back: boolean; forward: boolean }) => {
      if (data.name && data.name !== "google") return;
      if (!data.url) return;
      setUrl(data.url);
      setTitle(data.title);
      setBack(data.back);
      setForward(data.forward);
      const cookieMismatch = /accounts\.google\.com\/CookieMismatch/i.test(data.url);
      const blocked = /signin\/rejected|accounts\.google\.com\/info\/|answer\/7675428|navegador no admitido|unsupported.?browser/i.test(data.url)
        || /accounts\.google\.com\/.*(ServiceLogin|signin\/chrome|lifecycle\/errors)/i.test(data.url);
      if (cookieMismatch) {
        // El proceso principal ya recupera; aquí solo evitamos bucles de reimportación.
        localStorage.removeItem(`finext-google-url:${id}`);
        if (mismatchLock.current) return;
        mismatchLock.current = true;
        setGateError("Sesión de Google inconsistente. Reparando cookies desde Chrome Finext…");
        return;
      }
      if (blocked) {
        forceReauth("Google sigue pidiendo Chrome. Abre Google en Chrome Finext, inicia sesión y espera a que Finext la detecte.");
        return;
      }
      // Solo memoriza si la URL es del producto abierto (no Calendar en Drive/Docs).
      if (urlBelongsToApp(id, data.url)) {
        mismatchLock.current = false;
        localStorage.setItem(`finext-google-url:${id}`, data.url);
        localStorage.setItem(GOOGLE_SIGNED_KEY, "1");
      }
    };
    let last = "";
    const place = () => {
      const rect = holeRef.current?.getBoundingClientRect();
      if (!rect || rect.width < 2 || rect.height < 2) return;
      const key = `${Math.round(rect.x)}|${Math.round(rect.y)}|${Math.round(rect.width)}|${Math.round(rect.height)}`;
      if (key === last) return;
      last = key;
      void embed.bounds({ name: "google", x: rect.x, y: rect.y, width: rect.width, height: rect.height });
    };
    const rect = holeRef.current?.getBoundingClientRect();
    const targetUrl = urlBelongsToApp(id, src) ? src : GOOGLE_HOME[id];
    void embed.show({
      name: "google",
      url: targetUrl,
      bounds: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : undefined,
    }).then((state) => {
      apply(state);
      // Fuerza navegación al producto correcto aunque el BrowserView compartido siguiera en Calendar.
      if (!urlBelongsToApp(id, state?.url || "")) {
        void embed.load(targetUrl, "google");
      }
    });
    const off = embed.onNav(apply);
    const observer = new ResizeObserver(place);
    if (holeRef.current) observer.observe(holeRef.current);
    const body = holeRef.current?.closest(".app-body");
    if (body) observer.observe(body);
    window.addEventListener("resize", place);
    const timer = window.setInterval(place, 200);
    return () => {
      off();
      observer.disconnect();
      window.removeEventListener("resize", place);
      window.clearInterval(timer);
      void embed.hide("google");
    };
  }, [id, src, ready, ticket]);

  if (!ready) {
    return (
      <div className="g-embed">
        <div className="g-login-gate">
          <h2>Inicia sesión en Google con Chrome</h2>
          <p>Google no deja iniciar sesión dentro de Finext. Se abre una <strong>ventana de Chrome aparte</strong> (perfil Finext), no tu Chrome habitual. Entra ahí y Finext trae la sesión sola.</p>
          <ol>
            <li>Pulsa <strong>Abrir Google en Chrome</strong> (debe salir una ventana nueva, vacía/distinta).</li>
            <li>Inicia sesión con la cuenta Finext en esa ventana y déjala abierta.</li>
            <li>Finext detecta la sesión sola. Si no, pulsa <strong>Ya inicié sesión en Chrome</strong>.</li>
          </ol>
          {gateError && <p className="g-error">{gateError}</p>}
          <div className="g-login-actions">
            <button className="primary-btn" type="button" disabled={busy} onClick={() => void openChromeLogin()}>{busy ? "Esperando sesión en Chrome…" : "Abrir Google en Chrome"}</button>
            <button className="ghost-btn" type="button" disabled={busy} onClick={() => void importSession()}>Ya inicié sesión en Chrome</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ChromeBrowser
      name="google"
      url={url}
      title={title}
      back={back}
      forward={forward}
      homeUrl={GOOGLE_HOME[id]}
      frameRef={holeRef}
      onShare={onShare}
      onNavigate={(next) => {
        const safe = urlBelongsToApp(id, next) ? next : GOOGLE_HOME[id];
        setSrc(safe);
        setTicket((value) => value + 1);
        void window.finext?.embed.load(safe, "google");
      }}
      extras={(
        <>
          <button type="button" onClick={() => { void openChromeLogin(); }}>Reimportar sesión Chrome</button>
          <button type="button" onClick={() => forceReauth("Elige de nuevo la cuenta en la ventana Finext de Chrome.")}>Cambiar cuenta</button>
          {notifyConnected
            ? <button type="button" onClick={() => onDisconnect?.()}>Desconectar avisos</button>
            : <button type="button" disabled={notifyBusy} onClick={() => onConnect?.()}>Conectar avisos</button>}
        </>
      )}
    />
  );
}

const unfurlCache = new Map<string, Card | "none">();

export function GoogleUnfurls({ text, profileId }: { text: string; profileId: string }) {
  const urls = [...text.matchAll(/https?:\/\/(?:mail|docs|drive|meet|calendar)\.google\.com\/[^\s)]+/g)].map((match) => match[0]).slice(0, 2);
  if (!urls.length) return null;
  return <>{urls.map((url) => <Unfurl key={url} url={url} profileId={profileId} />)}</>;
}

function Unfurl({ url, profileId }: { url: string; profileId: string }) {
  const [card, setCard] = useState<Card | "none" | null>(unfurlCache.get(`${profileId}:${url}`) || null);
  useEffect(() => {
    const key = `${profileId}:${url}`;
    const cached = unfurlCache.get(key);
    if (cached) { setCard(cached); return; }
    let alive = true;
    void window.finext?.google.call(profileId, "drive.unfurl", { url }).then((data) => {
      if (!alive) return;
      const next = (data.card as Card | null) || "none";
      unfurlCache.set(key, next);
      setCard(next);
    });
    return () => { alive = false; };
  }, [url, profileId]);
  if (!card || card === "none") return null;
  return (
    <a className="g-unfurl" href={card.url}>
      <AppMark id={card.kind === "sheet" ? "sheets" : card.kind === "meet" ? "meet" : card.kind === "doc" ? "docs" : "drive"} />
      <span><strong>{card.title}</strong><em>{card.subtitle}</em></span>
    </a>
  );
}

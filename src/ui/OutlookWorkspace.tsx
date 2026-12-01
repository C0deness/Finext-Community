import { useEffect, useRef, useState } from "react";
import { ChromeBrowser } from "./ChromeBrowser";

export const OUTLOOK_HOME = "https://outlook.office.com/mail/";
const OUTLOOK_LOGIN = "https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=00000002-0000-0ff1-ce00-000000000000&response_type=code&redirect_uri=https%3A%2F%2Foutlook.office.com%2Fmail%2F&scope=openid%20offline_access%20https%3A%2F%2Foutlook.office.com%2F.default&prompt=select_account";
const OUTLOOK_LIVE = "https://outlook.live.com/mail/0/";

const APP_HOST = /^https:\/\/([a-z0-9-]+\.)?(outlook\.office\.com|outlook\.office365\.com|outlook\.live\.com|outlook\.cloud\.microsoft|microsoft365\.com|office\.com)\//i;
const SIGN_IN = /login\.microsoftonline\.com|login\.live\.com|login\.microsoft\.com|account\.live\.com|signup\.live\.com|account\.microsoft\.com|login\.windows\.net/i;

function rememberedUrl() {
  const saved = localStorage.getItem("finext-outlook-url") || "";
  if ((APP_HOST.test(saved) || SIGN_IN.test(saved)) && !/error|denied|access_denied/i.test(saved)) return saved;
  return OUTLOOK_HOME;
}

export function OutlookSurface({ onShare }: { onShare: (text: string) => void }) {
  const holeRef = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState(() => rememberedUrl());
  const [url, setUrl] = useState(src);
  const [title, setTitle] = useState("");
  const [back, setBack] = useState(false);
  const [forward, setForward] = useState(false);
  const [ticket, setTicket] = useState(0);
  const [hint, setHint] = useState("");

  useEffect(() => {
    const embed = window.finext?.embed;
    if (!embed) return;
    const apply = (data: { name?: string; url: string; title: string; back: boolean; forward: boolean }) => {
      if (data.name && data.name !== "outlook") return;
      if (!data.url) return;
      setUrl(data.url);
      setTitle(data.title);
      setBack(data.back);
      setForward(data.forward);
      if (APP_HOST.test(data.url) && !SIGN_IN.test(data.url)) {
        localStorage.setItem("finext-outlook-url", data.url);
        setHint("");
      } else if (SIGN_IN.test(data.url)) {
        setHint("Inicia sesión con Microsoft. Si el embed falla, abre el login externo y vuelve a Recargar.");
      }
    };
    let last = "";
    const place = () => {
      const rect = holeRef.current?.getBoundingClientRect();
      if (!rect || rect.width < 2 || rect.height < 2) return;
      const key = `${Math.round(rect.x)}|${Math.round(rect.y)}|${Math.round(rect.width)}|${Math.round(rect.height)}`;
      if (key === last) return;
      last = key;
      void embed.bounds({ name: "outlook", x: rect.x, y: rect.y, width: rect.width, height: rect.height });
    };
    const rect = holeRef.current?.getBoundingClientRect();
    void embed.show({
      name: "outlook",
      url: src,
      bounds: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : undefined,
    }).then(apply);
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
      void embed.hide("outlook");
    };
  }, [src, ticket]);

  const signingIn = SIGN_IN.test(url);
  const load = (next: string) => {
    setSrc(next);
    setTicket((value) => value + 1);
    void window.finext?.embed.load(next, "outlook");
  };

  return (
    <section className="g-home g-home-fill">
      <ChromeBrowser
        name="outlook"
        url={url}
        title={title}
        back={back}
        forward={forward}
        homeUrl={OUTLOOK_HOME}
        frameRef={holeRef}
        onShare={onShare}
        onNavigate={load}
        note={signingIn || hint ? (hint || "Entra con tu cuenta Microsoft.") : undefined}
        extras={(
          <>
            <button type="button" onClick={() => load(OUTLOOK_HOME)}>Microsoft 365</button>
            <button type="button" onClick={() => load(OUTLOOK_LIVE)}>Outlook.com</button>
            <button type="button" onClick={() => window.open(OUTLOOK_LOGIN, "_blank")}>Login en navegador externo</button>
          </>
        )}
      />
    </section>
  );
}

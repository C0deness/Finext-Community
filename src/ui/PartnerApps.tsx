import { useEffect, useRef, useState } from "react";
import { ChromeBrowser } from "./ChromeBrowser";

export type PartnerAppId = "finext" | "tucoxe" | "trello" | "drawio";

export const PARTNER_APPS: {
  id: PartnerAppId;
  name: string;
  icon: string;
  blurb: string;
  home: string;
  hosts: RegExp;
}[] = [
  {
    id: "finext",
    name: "Finext",
    icon: "./brand/finext.png",
    blurb: "Panel Finext (finext-final-front): operaciones, equipo y herramientas internas.",
    home: "https://app.finextgp.es",
    hosts: /^https:\/\/([a-z0-9-]+\.)?finextgp\.es\//i,
  },
  {
    id: "tucoxe",
    name: "tucoxe.es CMS",
    icon: "./brand/tucoxe.png",
    blurb: "CMS de tucoxe.es (tucoxe-final): inventario, publicación y gestión del marketplace.",
    home: "https://tucoxe.es",
    hosts: /^https:\/\/([a-z0-9-]+\.)?tucoxe\.(es|com)\//i,
  },
  {
    id: "trello",
    name: "Trello",
    icon: "./brand/trello.svg",
    blurb: "Tableros, listas y tarjetas de Trello para organizar el trabajo del equipo.",
    home: "https://trello.com",
    hosts: /^https:\/\/([a-z0-9-]+\.)?(trello\.com|atlassian\.com)\//i,
  },
  {
    id: "drawio",
    name: "draw.io",
    icon: "./brand/drawio.svg",
    blurb: "Diagramas, flujos y esquemas en diagrams.net (draw.io).",
    home: "https://app.diagrams.net",
    hosts: /^https:\/\/([a-z0-9-]+\.)?(diagrams\.net|draw\.io)\//i,
  },
];

export function isPartnerApp(id: string | null | undefined): id is PartnerAppId {
  return PARTNER_APPS.some((app) => app.id === id);
}

function remembered(id: PartnerAppId, home: string, hosts: RegExp) {
  const saved = localStorage.getItem(`finext-partner-url:${id}`) || "";
  if (hosts.test(saved) && !/error|denied/i.test(saved)) return saved;
  return home;
}

export function PartnerMark({ id }: { id: PartnerAppId }) {
  const app = PARTNER_APPS.find((item) => item.id === id);
  if (!app) return null;
  return <img className="g-mark" src={app.icon} alt="" title={app.name} />;
}

export function PartnerSurface({ id, onShare }: { id: PartnerAppId; onShare: (text: string) => void }) {
  const app = PARTNER_APPS.find((item) => item.id === id)!;
  const holeRef = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState(() => remembered(app.id, app.home, app.hosts));
  const [url, setUrl] = useState(src);
  const [title, setTitle] = useState("");
  const [back, setBack] = useState(false);
  const [forward, setForward] = useState(false);
  const [ticket, setTicket] = useState(0);

  useEffect(() => {
    const embed = window.finext?.embed;
    if (!embed) return;
    const apply = (data: { name?: string; url: string; title: string; back: boolean; forward: boolean }) => {
      if (data.name && data.name !== app.id) return;
      if (!data.url) return;
      setUrl(data.url);
      setTitle(data.title);
      setBack(data.back);
      setForward(data.forward);
      if (app.hosts.test(data.url)) localStorage.setItem(`finext-partner-url:${app.id}`, data.url);
    };
    let last = "";
    const place = () => {
      const rect = holeRef.current?.getBoundingClientRect();
      if (!rect || rect.width < 2 || rect.height < 2) return;
      const key = `${Math.round(rect.x)}|${Math.round(rect.y)}|${Math.round(rect.width)}|${Math.round(rect.height)}`;
      if (key === last) return;
      last = key;
      void embed.bounds({ name: app.id, x: rect.x, y: rect.y, width: rect.width, height: rect.height });
    };
    const rect = holeRef.current?.getBoundingClientRect();
    void embed.show({
      name: app.id,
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
      void embed.hide(app.id);
    };
  }, [app.id, app.home, app.hosts, src, ticket]);

  const load = (next: string) => {
    setSrc(next);
    setTicket((value) => value + 1);
    void window.finext?.embed.load(next, app.id);
  };

  return (
    <section className="g-home g-home-fill">
      <ChromeBrowser
        name={app.id}
        url={url}
        title={title}
        back={back}
        forward={forward}
        homeUrl={app.home}
        frameRef={holeRef}
        onShare={onShare}
        onNavigate={load}
      />
    </section>
  );
}

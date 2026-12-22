import { useMemo, useState } from "react";
import { LearnVideoPlayer } from "./LearnVideoPlayer";
import { ModuleEmpty, ModulePage } from "./ModulePage";
import {
  IconBook,
  IconDownload,
  IconExternal,
  IconFiles,
  IconFolder,
  IconPlay,
  IconSearch,
  IconVideo,
} from "./icons";

export type LearnKind = "video" | "doc";
export type LearnDocFormat = "PDF" | "DOCX" | "PPTX" | "XLSX" | "MD";

export type LearnDepartment = {
  id: string;
  name: string;
  blurb: string;
  tint: string;
};

export type LearnResource = {
  id: string;
  departmentId: string;
  kind: LearnKind;
  title: string;
  summary: string;
  duration?: string;
  level: "Básico" | "Intermedio" | "Avanzado";
  format?: LearnDocFormat;
  pages?: number;
  updatedAt: string;
  tags: string[];
  /** URL de vídeo o documento */
  href?: string;
};

/** Vídeos de demostración reproducibles (catálogo público de muestras). */
const DEMO_VIDEOS = [
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/VolkswagenGTIReview.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WhatCarCanYouGetForAGrand.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
] as const;

function demoVideoFor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return DEMO_VIDEOS[hash % DEMO_VIDEOS.length]!;
}

function resolveVideoSrc(item: LearnResource) {
  return item.href || demoVideoFor(item.id);
}

export const LEARN_DEPARTMENTS: LearnDepartment[] = [
  {
    id: "grupo",
    name: "Grupo",
    blurb: "Cultura Finext, onboarding y normas del espacio.",
    tint: "#2a85ff",
  },
  {
    id: "finext",
    name: "Finext",
    blurb: "Producto, operaciones y flujos del panel Finext.",
    tint: "#1264a3",
  },
  {
    id: "tucoxe",
    name: "tucoxe.es",
    blurb: "Marketplace, CMS y atención al partner.",
    tint: "#e01e5a",
  },
  {
    id: "admin",
    name: "Admin · Contabilidad",
    blurb: "Facturación, proveedores y cierre mensual.",
    tint: "#2bac76",
  },
  {
    id: "comercial",
    name: "Comercial",
    blurb: "Ventas, clientes y playbooks de cierre.",
    tint: "#ecb22e",
  },
  {
    id: "ti",
    name: "Informática",
    blurb: "Soporte, desarrollo y seguridad interna.",
    tint: "#8b5cf6",
  },
  {
    id: "finanzas",
    name: "Finanzas",
    blurb: "Tesorería, reporting y control de gestión.",
    tint: "#0f766e",
  },
];

export const LEARN_RESOURCES: LearnResource[] = [
  // Grupo
  {
    id: "g-v1",
    departmentId: "grupo",
    kind: "video",
    title: "Bienvenida a Finext Community",
    summary: "Cómo moverte por canales, bandeja, módulos y aplicaciones conectadas.",
    duration: "12:40",
    level: "Básico",
    updatedAt: "2026-03-01",
    tags: ["onboarding", "community"],
  },
  {
    id: "g-v2",
    departmentId: "grupo",
    kind: "video",
    title: "Cultura y ritmo de trabajo del Grupo",
    summary: "Reuniones, fichajes, ausencias y cómo escalar decisiones.",
    duration: "18:05",
    level: "Básico",
    updatedAt: "2026-02-18",
    tags: ["cultura", "ritmo"],
  },
  {
    id: "g-d1",
    departmentId: "grupo",
    kind: "doc",
    title: "Manual de bienvenida",
    summary: "Checklist de los primeros 15 días: accesos, herramientas y responsables.",
    format: "PDF",
    pages: 14,
    level: "Básico",
    updatedAt: "2026-03-02",
    tags: ["manual", "onboarding"],
  },
  {
    id: "g-d2",
    departmentId: "grupo",
    kind: "doc",
    title: "Código de conducta y seguridad",
    summary: "Uso de datos, contraseñas, dispositivos y canales privados.",
    format: "PDF",
    pages: 8,
    level: "Básico",
    updatedAt: "2026-01-20",
    tags: ["seguridad", "compliance"],
  },
  // Finext
  {
    id: "f-v1",
    departmentId: "finext",
    kind: "video",
    title: "Tour del panel Finext",
    summary: "Navegación, operaciones, clientes y atajos del día a día.",
    duration: "22:15",
    level: "Básico",
    updatedAt: "2026-03-05",
    tags: ["producto", "panel"],
  },
  {
    id: "f-v2",
    departmentId: "finext",
    kind: "video",
    title: "Formalizar una operación de punta a punta",
    summary: "Estados, documentos, firmas y handoff a administración.",
    duration: "27:50",
    level: "Intermedio",
    updatedAt: "2026-02-28",
    tags: ["operaciones", "flujo"],
  },
  {
    id: "f-d1",
    departmentId: "finext",
    kind: "doc",
    title: "Guía de estados de operación",
    summary: "Qué significa cada estado y quién debe actuar.",
    format: "PDF",
    pages: 11,
    level: "Intermedio",
    updatedAt: "2026-03-04",
    tags: ["estados", "operaciones"],
  },
  {
    id: "f-d2",
    departmentId: "finext",
    kind: "doc",
    title: "Plantillas de comunicación al cliente",
    summary: "Mensajes estándar para seguimiento, incidencias y cierre.",
    format: "DOCX",
    pages: 6,
    level: "Básico",
    updatedAt: "2026-02-10",
    tags: ["plantillas", "cliente"],
  },
  // tucoxe
  {
    id: "t-v1",
    departmentId: "tucoxe",
    kind: "video",
    title: "Marketplace tucoxe: visión general",
    summary: "Catálogo, pedidos, partners y reglas de publicación.",
    duration: "16:30",
    level: "Básico",
    updatedAt: "2026-03-03",
    tags: ["marketplace"],
  },
  {
    id: "t-v2",
    departmentId: "tucoxe",
    kind: "video",
    title: "CMS: publicar y versionar contenido",
    summary: "Bloques, previsualización, SEO básico y rollout.",
    duration: "20:10",
    level: "Intermedio",
    updatedAt: "2026-02-22",
    tags: ["cms", "contenido"],
  },
  {
    id: "t-d1",
    departmentId: "tucoxe",
    kind: "doc",
    title: "Playbook de onboarding partner",
    summary: "Pasos, SLA y checklist para activar un partner nuevo.",
    format: "PDF",
    pages: 9,
    level: "Intermedio",
    updatedAt: "2026-02-26",
    tags: ["partners", "onboarding"],
  },
  {
    id: "t-d2",
    departmentId: "tucoxe",
    kind: "doc",
    title: "Matriz de categorías del catálogo",
    summary: "Taxonomía oficial y criterios de calidad de ficha.",
    format: "XLSX",
    pages: 3,
    level: "Avanzado",
    updatedAt: "2026-01-30",
    tags: ["catálogo", "calidad"],
  },
  // Admin
  {
    id: "a-v1",
    departmentId: "admin",
    kind: "video",
    title: "Ciclo de facturación mensual",
    summary: "Emisión, conciliación, proveedores y cierre contable.",
    duration: "24:00",
    level: "Intermedio",
    updatedAt: "2026-03-01",
    tags: ["facturación", "cierre"],
  },
  {
    id: "a-v2",
    departmentId: "admin",
    kind: "video",
    title: "Gestión de proveedores en Community",
    summary: "Canales, aprobaciones y documentos asociados.",
    duration: "11:45",
    level: "Básico",
    updatedAt: "2026-02-14",
    tags: ["proveedores"],
  },
  {
    id: "a-d1",
    departmentId: "admin",
    kind: "doc",
    title: "Procedimiento de facturas y gastos",
    summary: "Flujos de aprobación, plazos y excepciones.",
    format: "PDF",
    pages: 12,
    level: "Intermedio",
    updatedAt: "2026-02-27",
    tags: ["gastos", "aprobaciones"],
  },
  {
    id: "a-d2",
    departmentId: "admin",
    kind: "doc",
    title: "Checklist de cierre mensual",
    summary: "Lista operativa para no dejar partidas abiertas.",
    format: "DOCX",
    pages: 4,
    level: "Avanzado",
    updatedAt: "2026-03-06",
    tags: ["cierre", "checklist"],
  },
  // Comercial
  {
    id: "c-v1",
    departmentId: "comercial",
    kind: "video",
    title: "Discovery call eficaz",
    summary: "Preguntas clave, cualificación y siguiente paso.",
    duration: "19:20",
    level: "Intermedio",
    updatedAt: "2026-02-25",
    tags: ["ventas", "discovery"],
  },
  {
    id: "c-v2",
    departmentId: "comercial",
    kind: "video",
    title: "Demo Finext que convierte",
    summary: "Guion, objeciones frecuentes y cierre suave.",
    duration: "25:40",
    level: "Avanzado",
    updatedAt: "2026-03-07",
    tags: ["demo", "cierre"],
  },
  {
    id: "c-d1",
    departmentId: "comercial",
    kind: "doc",
    title: "Battlecard competencia",
    summary: "Posicionamiento, diferenciadores y respuestas rápidas.",
    format: "PDF",
    pages: 7,
    level: "Intermedio",
    updatedAt: "2026-02-19",
    tags: ["battlecard"],
  },
  {
    id: "c-d2",
    departmentId: "comercial",
    kind: "doc",
    title: "Presentación comercial estándar",
    summary: "Deck base para reuniones con cliente o partner.",
    format: "PPTX",
    pages: 18,
    level: "Básico",
    updatedAt: "2026-01-28",
    tags: ["pitch", "deck"],
  },
  // TI
  {
    id: "i-v1",
    departmentId: "ti",
    kind: "video",
    title: "Triaje de incidencias internas",
    summary: "Prioridades, asignación y comunicación al solicitante.",
    duration: "14:55",
    level: "Básico",
    updatedAt: "2026-03-02",
    tags: ["incidencias", "soporte"],
  },
  {
    id: "i-v2",
    departmentId: "ti",
    kind: "video",
    title: "Despliegues seguros y sala de lanzamientos",
    summary: "Checklist pre-release, rollback y anuncio al equipo.",
    duration: "21:05",
    level: "Avanzado",
    updatedAt: "2026-02-21",
    tags: ["releases", "devops"],
  },
  {
    id: "i-d1",
    departmentId: "ti",
    kind: "doc",
    title: "Runbook de acceso y dispositivos",
    summary: "Altas, bajas, MFA y inventario mínimo.",
    format: "MD",
    pages: 5,
    level: "Intermedio",
    updatedAt: "2026-02-12",
    tags: ["accesos", "mfa"],
  },
  {
    id: "i-d2",
    departmentId: "ti",
    kind: "doc",
    title: "Estándares de desarrollo Finext",
    summary: "Ramas, revisiones, entornos y naming.",
    format: "PDF",
    pages: 10,
    level: "Avanzado",
    updatedAt: "2026-03-01",
    tags: ["desarrollo", "estándares"],
  },
  // Finanzas
  {
    id: "n-v1",
    departmentId: "finanzas",
    kind: "video",
    title: "Reporting semanal de tesorería",
    summary: "Lectura de caja, alertas y seguimiento de cobros.",
    duration: "17:35",
    level: "Intermedio",
    updatedAt: "2026-02-24",
    tags: ["tesorería", "reporting"],
  },
  {
    id: "n-v2",
    departmentId: "finanzas",
    kind: "video",
    title: "OKR financieros en Community",
    summary: "Cómo se alimentan las métricas y cómo interpretar el %.",
    duration: "13:10",
    level: "Básico",
    updatedAt: "2026-03-04",
    tags: ["okr", "métricas"],
  },
  {
    id: "n-d1",
    departmentId: "finanzas",
    kind: "doc",
    title: "Política de control de gestión",
    summary: "Umbrales, escalado y responsables por partida.",
    format: "PDF",
    pages: 9,
    level: "Avanzado",
    updatedAt: "2026-02-08",
    tags: ["control", "política"],
  },
  {
    id: "n-d2",
    departmentId: "finanzas",
    kind: "doc",
    title: "Plantilla de informe mensual",
    summary: "Estructura fija para el reporting a dirección.",
    format: "XLSX",
    pages: 4,
    level: "Intermedio",
    updatedAt: "2026-03-05",
    tags: ["informe", "plantilla"],
  },
];

type Tab = "all" | "video" | "doc";

function deptOf(id: string) {
  return LEARN_DEPARTMENTS.find((d) => d.id === id);
}

function formatDate(value: string) {
  try {
    return new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return value;
  }
}

function levelClass(level: LearnResource["level"]) {
  if (level === "Básico") return "learn-level basic";
  if (level === "Intermedio") return "learn-level mid";
  return "learn-level adv";
}

function DocBadge({ format }: { format?: LearnDocFormat }) {
  return <span className={`learn-doc-badge ${(format || "PDF").toLowerCase()}`}>{format || "PDF"}</span>;
}

export function LearningSidebar(props: {
  departmentId: string | "all";
  onDepartment: (id: string | "all") => void;
  query: string;
}) {
  const q = props.query.trim().toLowerCase();
  const counts = useMemo(() => {
    const map: Record<string, number> = { all: LEARN_RESOURCES.length };
    for (const dept of LEARN_DEPARTMENTS) map[dept.id] = 0;
    for (const item of LEARN_RESOURCES) map[item.departmentId] = (map[item.departmentId] || 0) + 1;
    return map;
  }, []);

  const depts = LEARN_DEPARTMENTS.filter(
    (dept) => !q || dept.name.toLowerCase().includes(q) || dept.blurb.toLowerCase().includes(q),
  );

  return (
    <div className="sidebar-scroll sn-scroll">
      <div className="sn-block">
        <div className="sn-section-head static"><span className="sn-section-title">Recursos Didácticos</span></div>
        <button
          className={props.departmentId === "all" ? "sn-row active" : "sn-row"}
          type="button"
          onClick={() => props.onDepartment("all")}
        >
          <span className="sn-hash" aria-hidden><IconFolder size={13} /></span>
          <span className="label">Todos los departamentos</span>
          <span className="count">{counts.all}</span>
        </button>
      </div>
      <div className="sn-block">
        <div className="sn-section-head static"><span className="sn-section-title">Departamentos</span></div>
        {depts.map((dept) => (
          <button
            key={dept.id}
            className={props.departmentId === dept.id ? "sn-row active" : "sn-row"}
            type="button"
            onClick={() => props.onDepartment(dept.id)}
            title={dept.blurb}
          >
            <span className="learn-side-dot" style={{ background: dept.tint }} aria-hidden />
            <span className="label">{dept.name}</span>
            <span className="count">{counts[dept.id] || 0}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function LearningResourcesPanel(props: {
  departmentId: string | "all";
  onDepartment: (id: string | "all") => void;
  onToast?: (msg: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const department = props.departmentId === "all" ? null : deptOf(props.departmentId);

  const resources = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LEARN_RESOURCES
      .filter((item) => (props.departmentId === "all" ? true : item.departmentId === props.departmentId))
      .filter((item) => (tab === "all" ? true : item.kind === tab))
      .filter((item) => {
        if (!q) return true;
        const hay = `${item.title} ${item.summary} ${item.tags.join(" ")} ${item.format || ""}`.toLowerCase();
        return hay.includes(q);
      })
      .slice()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [props.departmentId, tab, query]);

  const videos = resources.filter((r) => r.kind === "video");
  const docs = resources.filter((r) => r.kind === "doc");
  const selected = LEARN_RESOURCES.find((r) => r.id === selectedId) || null;
  const selectedDept = selected ? deptOf(selected.departmentId) : null;
  const playing = LEARN_RESOURCES.find((r) => r.id === playingId && r.kind === "video") || null;

  const playVideo = (item: LearnResource) => {
    setSelectedId(item.id);
    setPlayingId(item.id);
  };

  const openResource = (item: LearnResource) => {
    setSelectedId(item.id);
    if (item.kind === "video") playVideo(item);
  };

  const crumbs = ["Recursos Didácticos", department?.name || "Todos los departamentos"];

  return (
    <ModulePage
      className="team-panel learn-panel"
      title="Recursos Didácticos"
      lead="Formaciones en vídeo y documentos por área del negocio. Aprende el proceso sin mezclarlo con el chat."
      crumbs={crumbs}
      actions={(
        <>
          <label className="learn-search">
            <IconSearch size={14} />
            <input
              className="search-input"
              placeholder="Buscar formaciones o documentos…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Buscar recursos didácticos"
            />
          </label>
        </>
      )}
      tabs={(
        <>
          <button type="button" className={tab === "all" ? "cu-view-tab on" : "cu-view-tab"} onClick={() => setTab("all")}>
            Todo · {resources.length}
          </button>
          <button type="button" className={tab === "video" ? "cu-view-tab on" : "cu-view-tab"} onClick={() => setTab("video")}>
            Vídeos · {videos.length}
          </button>
          <button type="button" className={tab === "doc" ? "cu-view-tab on" : "cu-view-tab"} onClick={() => setTab("doc")}>
            Documentos · {docs.length}
          </button>
        </>
      )}
    >
      {props.departmentId === "all" && !query && tab === "all" && (
        <div className="learn-dept-grid">
          {LEARN_DEPARTMENTS.map((dept) => {
            const items = LEARN_RESOURCES.filter((r) => r.departmentId === dept.id);
            const v = items.filter((r) => r.kind === "video").length;
            const d = items.filter((r) => r.kind === "doc").length;
            return (
              <button
                key={dept.id}
                type="button"
                className="learn-dept-card"
                onClick={() => props.onDepartment(dept.id)}
                style={{ ["--learn-tint" as string]: dept.tint }}
              >
                <span className="learn-dept-mark" aria-hidden>
                  <IconFolder size={18} />
                </span>
                <strong>{dept.name}</strong>
                <p>{dept.blurb}</p>
                <div className="learn-dept-meta">
                  <span><IconVideo size={12} /> {v} vídeos</span>
                  <span><IconFiles size={12} /> {d} docs</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {(props.departmentId !== "all" || query || tab !== "all") && (
        <div className={`learn-layout${selected ? " has-detail" : ""}`}>
          <div className="learn-main">
            {department && (
              <div className="learn-dept-banner" style={{ ["--learn-tint" as string]: department.tint }}>
                <div>
                  <strong>{department.name}</strong>
                  <p>{department.blurb}</p>
                </div>
                <button className="ghost-btn" type="button" onClick={() => props.onDepartment("all")}>
                  Ver todos
                </button>
              </div>
            )}

            {resources.length === 0 && (
              <ModuleEmpty
                title="Sin resultados"
                text="Prueba otro filtro o busca por título, etiqueta o tipo de documento."
                icon={<IconBook size={18} />}
              />
            )}

            {(tab === "all" || tab === "video") && videos.length > 0 && (
              <section className="learn-section">
                <h3>Formaciones en vídeo</h3>
                <div className="learn-video-grid">
                  {videos.map((item) => {
                    const tint = deptOf(item.departmentId)?.tint || "#2a85ff";
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`learn-video-card${selectedId === item.id ? " on" : ""}`}
                        onClick={() => openResource(item)}
                      >
                        <div className="learn-video-thumb" style={{ ["--learn-tint" as string]: tint }}>
                          <span className="learn-play"><IconPlay size={18} /></span>
                          <span className="learn-duration">{item.duration}</span>
                        </div>
                        <div className="learn-video-body">
                          <strong>{item.title}</strong>
                          <p>{item.summary}</p>
                          <div className="learn-card-meta">
                            <span className={levelClass(item.level)}>{item.level}</span>
                            {props.departmentId === "all" && (
                              <span className="learn-dept-chip" style={{ ["--learn-tint" as string]: tint }}>
                                {deptOf(item.departmentId)?.name}
                              </span>
                            )}
                            <span className="meta">{formatDate(item.updatedAt)}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {(tab === "all" || tab === "doc") && docs.length > 0 && (
              <section className="learn-section">
                <h3>Documentos</h3>
                <div className="learn-doc-list">
                  {docs.map((item) => {
                    const tint = deptOf(item.departmentId)?.tint || "#2a85ff";
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`learn-doc-row${selectedId === item.id ? " on" : ""}`}
                        onClick={() => openResource(item)}
                      >
                        <span className="learn-doc-ico" style={{ ["--learn-tint" as string]: tint }} aria-hidden>
                          <IconFiles size={16} />
                        </span>
                        <span className="learn-doc-copy">
                          <strong>{item.title}</strong>
                          <em>{item.summary}</em>
                        </span>
                        <DocBadge format={item.format} />
                        <span className={levelClass(item.level)}>{item.level}</span>
                        <span className="meta learn-doc-pages">{item.pages ? `${item.pages} pág.` : ""}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          {selected && (
            <aside className="learn-detail card" aria-label="Detalle del recurso">
              <div className="learn-detail-head">
                <span className={`learn-kind-pill ${selected.kind}`}>
                  {selected.kind === "video" ? <IconVideo size={13} /> : <IconFiles size={13} />}
                  {selected.kind === "video" ? "Vídeo" : "Documento"}
                </span>
                <button className="ghost-btn" type="button" onClick={() => setSelectedId(null)} aria-label="Cerrar detalle">
                  Cerrar
                </button>
              </div>
              <strong className="learn-detail-title">{selected.title}</strong>
              <p className="lead" style={{ marginTop: 6 }}>{selected.summary}</p>

              <div className="learn-detail-facts">
                <div><span className="meta">Departamento</span><b>{selectedDept?.name || "—"}</b></div>
                <div><span className="meta">Nivel</span><b>{selected.level}</b></div>
                {selected.kind === "video" ? (
                  <div><span className="meta">Duración</span><b>{selected.duration}</b></div>
                ) : (
                  <div><span className="meta">Formato</span><b>{selected.format}{selected.pages ? ` · ${selected.pages} pág.` : ""}</b></div>
                )}
                <div><span className="meta">Actualizado</span><b>{formatDate(selected.updatedAt)}</b></div>
              </div>

              {selected.tags.length > 0 && (
                <div className="learn-tags">
                  {selected.tags.map((tag) => <span key={tag} className="learn-tag">#{tag}</span>)}
                </div>
              )}

              <div className="learn-detail-actions">
                {selected.kind === "video" ? (
                  <button
                    className="primary-btn"
                    type="button"
                    onClick={() => playVideo(selected)}
                  >
                    <IconPlay size={14} /> Reproducir formación
                  </button>
                ) : (
                  <>
                    <button
                      className="primary-btn"
                      type="button"
                      onClick={() => props.onToast?.("Apertura del documento (próximo enlace al almacén)")}
                    >
                      <IconExternal size={14} /> Abrir documento
                    </button>
                    <button
                      className="ghost-btn"
                      type="button"
                      onClick={() => props.onToast?.("Descarga preparada cuando el archivo esté enlazado")}
                    >
                      <IconDownload size={14} /> Descargar
                    </button>
                  </>
                )}
              </div>
            </aside>
          )}
        </div>
      )}

      {playing && (
        <LearnVideoPlayer
          src={resolveVideoSrc(playing)}
          title={playing.title}
          subtitle={`${deptOf(playing.departmentId)?.name || "Formación"} · ${playing.level}${playing.duration ? ` · ${playing.duration}` : ""}`}
          onClose={() => setPlayingId(null)}
        />
      )}
    </ModulePage>
  );
}

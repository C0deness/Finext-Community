const { fetchFinextOkrMetrics, quarterBounds } = require("./finext-metrics.cjs");

function currentQuarter() {
  return quarterBounds().quarter;
}

function clampPct(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function progressOf(current, target) {
  const t = Number(target);
  if (!t || t <= 0) return 0;
  return clampPct((Number(current) / t) * 100);
}

function communityMetricValues(state) {
  const { startIso, endIso } = quarterBounds();
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthStartMs = monthStart.getTime();

  const releasesQ = (state.releases || []).filter((row) => row.createdAt >= start && row.createdAt < end).length;
  const signsDone = (state.signatures || []).filter((doc) => doc.status === "completed").length;
  const signsTotal = (state.signatures || []).length;
  const tasks = state.tasks || [];
  const tasksDone = tasks.filter((t) => t.status === "done").length;
  const tasksRatio = tasks.length ? (tasksDone / tasks.length) * 100 : 0;
  const people = (state.users || []).filter((u) => u.role !== "system");
  const profilesComplete = people.filter((u) => u.birthday && u.hireDate).length;
  const attendanceMonth = new Set(
    (state.attendance || [])
      .filter((row) => row.inAt >= monthStartMs)
      .map((row) => `${row.userId}:${new Date(row.inAt).toISOString().slice(0, 10)}`),
  ).size;
  const absencesApprovedQ = (state.absences || []).filter((row) => (
    row.status === "approved" && row.createdAt >= start && row.createdAt < end
  )).length;
  const kbPages = (state.kbPages || []).length;
  const incidentsResolvedQ = (state.incidents || []).filter((row) => (
    (row.status === "resolved" || row.status === "closed")
    && (row.resolvedAt || row.updatedAt) >= start
    && (row.resolvedAt || row.updatedAt) < end
  )).length;

  return {
    "community.releases_q": releasesQ,
    "community.firmas_completadas": signsDone,
    "community.firmas_completadas_ratio": signsTotal ? Math.round((signsDone / signsTotal) * 1000) / 10 : 0,
    "community.tareas_completadas_ratio": Math.round(tasksRatio * 10) / 10,
    "community.perfiles_completos": profilesComplete,
    "community.fichajes_dias_mes": attendanceMonth,
    "community.ausencias_aprobadas_q": absencesApprovedQ,
    "community.kb_paginas": kbPages,
    "community.incidencias_resueltas_q": incidentsResolvedQ,
    "community.equipo_interno": people.length,
  };
}

const OKR_SEED = [
  {
    id: "okr-finext-formalizadas",
    title: "Formalizar 120 operaciones este trimestre",
    detail: "Conteo automático de operaciones formalizadas (incl. banco / replanteada formalizada) en el trimestre en curso.",
    areaId: "area-finext",
    metricKey: "finext.formalizadas_q",
    target: 120,
    unit: "ops",
  },
  {
    id: "okr-finext-volumen",
    title: "Alcanzar 2,5 M€ de volumen formalizado",
    detail: "Suma de importe a financiar de formalizadas del trimestre (panel Finext).",
    areaId: "area-finext",
    metricKey: "finext.volumen_formalizado_q",
    target: 2_500_000,
    unit: "€",
  },
  {
    id: "okr-finext-conversion",
    title: "Conversión a formalizada ≥ 28%",
    detail: "Formalizadas del trimestre / operaciones creadas en el trimestre.",
    areaId: "area-finext",
    metricKey: "finext.conversion_formalizadas_q",
    target: 28,
    unit: "%",
  },
  {
    id: "okr-finext-colaboradores",
    title: "40 colaboradores activos con al menos 1 operación",
    detail: "Concesionarios distintos con operación creada en el trimestre.",
    areaId: "area-comercial",
    metricKey: "finext.colaboradores_activos_con_ops_q",
    target: 40,
    unit: "colaboradores",
  },
  {
    id: "okr-finext-red",
    title: "Mantener red ≥ 55 colaboradores activos",
    detail: "Colaboradores con flag activo en Finext (ficha de concesionario).",
    areaId: "area-comercial",
    metricKey: "finext.colaboradores_activos",
    target: 55,
    unit: "colaboradores",
  },
  {
    id: "okr-finext-gestion",
    title: "Gestionar 450 operaciones en el trimestre",
    detail: "Operaciones dadas de alta en Finext durante el trimestre.",
    areaId: "area-finext",
    metricKey: "finext.ops_gestionadas_q",
    target: 450,
    unit: "ops",
  },
  {
    id: "okr-releases",
    title: "8 lanzamientos internos comunicados",
    detail: "Publicaciones en Sala de lanzamientos este trimestre (ritmo de producto y pertenencia).",
    areaId: "area-ti",
    metricKey: "community.releases_q",
    target: 8,
    unit: "releases",
  },
  {
    id: "okr-firmas",
    title: "Completar 25 ciclos de firma digital",
    detail: "Documentos en módulo Firmas con estado completed.",
    areaId: "area-admin",
    metricKey: "community.firmas_completadas",
    target: 25,
    unit: "docs",
  },
  {
    id: "okr-perfiles",
    title: "Perfiles de equipo al 100% (cumple + aniversario)",
    detail: "Personas internas con cumpleaños y fecha de aniversario rellenados.",
    areaId: "area-grupo",
    metricKey: "community.perfiles_completos",
    targetMetricKey: "community.equipo_interno",
    target: null,
    unit: "personas",
  },
  {
    id: "okr-fichajes",
    title: "200 días-persona fichados este mes",
    detail: "Combinaciones únicas persona×día con fichaje de entrada en el mes en curso.",
    areaId: "area-grupo",
    metricKey: "community.fichajes_dias_mes",
    target: 200,
    unit: "días",
  },
  {
    id: "okr-kb",
    title: "Base de conocimiento con ≥ 16 páginas vivas",
    detail: "Páginas publicadas en Conocimiento (seed + equipo).",
    areaId: "area-grupo",
    metricKey: "community.kb_paginas",
    target: 16,
    unit: "páginas",
  },
  {
    id: "okr-tareas",
    title: "Cerrar ≥ 70% de tareas del tablero",
    detail: "Ratio de tareas en estado Hecho sobre el total del espacio.",
    areaId: "area-grupo",
    metricKey: "community.tareas_completadas_ratio",
    target: 70,
    unit: "%",
  },
];

function ensureOkrSeed(space, users) {
  space.okrs = Array.isArray(space.okrs) ? space.okrs : [];
  const bot = (users || []).find((u) => u.role === "system") || (users || [])[0];
  const author = bot ? bot.id : "system";
  const existing = new Set(space.okrs.map((row) => row.id));
  const quarter = currentQuarter();
  const now = Date.now();
  let added = 0;
  for (const seed of OKR_SEED) {
    if (existing.has(seed.id)) continue;
    space.okrs.push({
      id: seed.id,
      title: seed.title,
      detail: seed.detail,
      areaId: seed.areaId || null,
      ownerId: null,
      quarter,
      progress: 0,
      metricKey: seed.metricKey,
      targetMetricKey: seed.targetMetricKey || null,
      target: seed.target,
      current: 0,
      unit: seed.unit || "",
      auto: true,
      createdBy: author,
      createdAt: now,
      updatedAt: now,
    });
    added += 1;
  }
  // Upgrade legacy manual OKRs missing metricKey: leave them, but refresh auto ones.
  for (const row of space.okrs) {
    if (!row.quarter) row.quarter = quarter;
    if (row.auto == null && row.metricKey) row.auto = true;
  }
  return added;
}

function applyMetricsToOkrs(state, finextValues, options = {}) {
  const community = communityMetricValues(state);
  const prev = state.okrMetrics?.values || {};
  const values = { ...prev, ...community, ...(finextValues || {}) };
  const now = Date.now();
  let changed = false;
  for (const row of state.okrs || []) {
    if (!row.metricKey) continue;
    const current = Number(values[row.metricKey]);
    if (!Number.isFinite(current)) continue;
    let target = Number(row.target);
    if (row.targetMetricKey && Number.isFinite(Number(values[row.targetMetricKey]))) {
      target = Number(values[row.targetMetricKey]);
      if (row.target !== target) {
        row.target = target;
        changed = true;
      }
    }
    const progress = progressOf(current, target);
    if (row.current !== current || row.progress !== progress) {
      row.current = current;
      row.progress = progress;
      row.updatedAt = now;
      row.auto = true;
      row.quarter = currentQuarter();
      changed = true;
    }
  }
  state.okrMetrics = {
    syncedAt: now,
    values,
    error: options.error || null,
  };
  return changed;
}

function finextValuesFromState(state) {
  const out = {};
  for (const [key, value] of Object.entries(state.okrMetrics?.values || {})) {
    if (key.startsWith("finext.")) out[key] = value;
  }
  return out;
}

/** Recompute Community-backed OKRs immediately (keeps last Finext values). */
function refreshCommunityOkrs(state) {
  ensureOkrSeed(state, state.users);
  return applyMetricsToOkrs(state, finextValuesFromState(state));
}

async function refreshOkrs(state, userDataDir) {
  ensureOkrSeed(state, state.users);
  const finext = await fetchFinextOkrMetrics(userDataDir);
  const changed = applyMetricsToOkrs(
    state,
    finext.error ? finextValuesFromState(state) : (finext.values || {}),
    { error: finext.error || null },
  );
  return { changed: true, error: finext.error || null };
}

module.exports = {
  ensureOkrSeed,
  applyMetricsToOkrs,
  refreshCommunityOkrs,
  refreshOkrs,
  communityMetricValues,
  OKR_SEED,
};

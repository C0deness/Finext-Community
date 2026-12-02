const { loadConfig } = require("./finext-users.cjs");
const https = require("https");
const http = require("http");

function requestJson(url, { method = "GET", headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const lib = target.protocol === "https:" ? https : http;
    const payload = body == null ? null : Buffer.from(JSON.stringify(body), "utf8");
    const req = lib.request({
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port || (target.protocol === "https:" ? 443 : 80),
      path: `${target.pathname}${target.search}`,
      method,
      headers: {
        ...headers,
        ...(payload ? { "Content-Type": "application/json", "Content-Length": String(payload.length) } : {}),
      },
    }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        let data = null;
        try { data = text ? JSON.parse(text) : null; } catch { data = { message: text }; }
        if (res.statusCode && res.statusCode >= 400) {
          const message = data?.error_description || data?.msg || data?.message || data?.error || text.slice(0, 240) || `HTTP ${res.statusCode}`;
          reject(new Error(message));
          return;
        }
        resolve(data);
      });
    });
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function quarterBounds(date = new Date()) {
  const year = date.getFullYear();
  const q = Math.floor(date.getMonth() / 3) + 1;
  const startMonth = (q - 1) * 3;
  const start = new Date(year, startMonth, 1, 0, 0, 0, 0);
  const end = new Date(year, startMonth + 3, 1, 0, 0, 0, 0);
  return {
    quarter: `${year}-Q${q}`,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    yearStartIso: new Date(year, 0, 1).toISOString(),
  };
}

function isFormalizada(estado) {
  const e = String(estado || "");
  return e === "formalizada" || e === "formalizada_banco" || e === "formalizada_coche_devuelto" || e === "replanteada_formalizada";
}

function isAprobada(estado) {
  return String(estado || "").startsWith("aprobada");
}

function inRange(iso, startIso, endIso) {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return t >= new Date(startIso).getTime() && t < new Date(endIso).getTime();
}

async function restGet(config, table, query) {
  const url = `${config.url}/rest/v1/${table}?${query}`;
  return requestJson(url, {
    headers: {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      "Accept-Profile": config.schema || "finext",
      Prefer: "count=exact",
    },
  });
}

async function fetchFinextOkrMetrics(userDataDir) {
  const config = loadConfig(userDataDir);
  if (!config) {
    return { error: "Sin credenciales Supabase Finext", values: {} };
  }
  const { startIso, endIso, yearStartIso, quarter } = quarterBounds();
  try {
    const opsQuery = new URLSearchParams({
      select: "id,estado,importe_financiar,fecha_formalizada,created_at,colaborador_id",
      created_at: `gte.${yearStartIso}`,
      order: "created_at.desc",
      limit: "5000",
    });
    const colsQuery = new URLSearchParams({
      select: "id,activo",
      limit: "2000",
    });

    const [ops, colaboradores] = await Promise.all([
      restGet(config, "operaciones", opsQuery),
      restGet(config, "colaboradores", colsQuery),
    ]);

    const operaciones = Array.isArray(ops) ? ops : [];
    const cols = Array.isArray(colaboradores) ? colaboradores : [];

    const opsQ = operaciones.filter((op) => inRange(op.created_at, startIso, endIso));
    const formalizadasQ = operaciones.filter((op) => {
      const when = op.fecha_formalizada || op.created_at;
      return isFormalizada(op.estado) && inRange(when, startIso, endIso);
    });
    const aprobadasQ = opsQ.filter((op) => isAprobada(op.estado) || isFormalizada(op.estado));
    const volumenQ = formalizadasQ.reduce((sum, op) => sum + (Number(op.importe_financiar) || 0), 0);
    const colaboradoresActivos = cols.filter((c) => c.activo !== false).length;
    const colaboradoresConOpsQ = new Set(
      opsQ.map((op) => op.colaborador_id).filter(Boolean),
    ).size;
    const conversion = opsQ.length ? (formalizadasQ.length / opsQ.length) * 100 : 0;

    return {
      error: null,
      quarter,
      values: {
        "finext.ops_gestionadas_q": opsQ.length,
        "finext.formalizadas_q": formalizadasQ.length,
        "finext.aprobadas_q": aprobadasQ.length,
        "finext.volumen_formalizado_q": Math.round(volumenQ),
        "finext.conversion_formalizadas_q": Math.round(conversion * 10) / 10,
        "finext.colaboradores_activos": colaboradoresActivos,
        "finext.colaboradores_activos_con_ops_q": colaboradoresConOpsQ,
      },
    };
  } catch (error) {
    return { error: String(error.message || error), values: {} };
  }
}

module.exports = { fetchFinextOkrMetrics, quarterBounds, isFormalizada };

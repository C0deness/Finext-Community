const fs = require("fs");
const path = require("path");
const https = require("https");
const http = require("http");

const COLORS = ["#2a85ff", "#0ea5a4", "#f59e0b", "#8b5cf6", "#ef4444", "#111827", "#16a34a", "#db2777"];
const ROLE_TITLE = {
  owner: "Administrador maestro",
  admin: "Administrador",
  member: "Equipo Finext",
};
const STAFF_ROLES = new Set(["owner", "admin", "member"]);

function colorFor(id) {
  let hash = 0;
  for (const char of String(id)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

function parseEnvFile(file) {
  if (!fs.existsSync(file)) return null;
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^(NEXT_PUBLIC_SUPABASE_URL|NEXT_PUBLIC_SUPABASE_ANON_KEY|SUPABASE_SERVICE_ROLE_KEY|NEXT_PUBLIC_FINEXT_TEAM_ID)\s*=\s*(.*)$/);
    if (!match) continue;
    out[match[1]] = match[2].trim().replace(/^["']|["']$/g, "");
  }
  if (!out.NEXT_PUBLIC_SUPABASE_URL || !out.NEXT_PUBLIC_SUPABASE_ANON_KEY || !out.SUPABASE_SERVICE_ROLE_KEY || !out.NEXT_PUBLIC_FINEXT_TEAM_ID) return null;
  return {
    url: out.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, ""),
    anonKey: out.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    serviceRoleKey: out.SUPABASE_SERVICE_ROLE_KEY,
    teamId: out.NEXT_PUBLIC_FINEXT_TEAM_ID,
    schema: "finext",
  };
}

function loadConfig(userDataDir) {
  const local = path.join(userDataDir, "finext-supabase.json");
  const candidates = [
    path.join("C:", "Users", "nesto", "Desktop", "finext-final-front", ".env.local"),
    path.join(process.env.USERPROFILE || "", "Desktop", "finext-final-front", ".env.local"),
  ];
  for (const file of candidates) {
    const parsed = parseEnvFile(file);
    if (!parsed) continue;
    fs.mkdirSync(userDataDir, { recursive: true });
    fs.writeFileSync(local, JSON.stringify(parsed, null, 2));
    return parsed;
  }
  if (fs.existsSync(local)) {
    try {
      const raw = JSON.parse(fs.readFileSync(local, "utf8"));
      if (raw.url && raw.anonKey && raw.serviceRoleKey && raw.teamId) return { ...raw, schema: raw.schema || "finext" };
    } catch {
      /* continue */
    }
  }
  return null;
}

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

function profileOf(row) {
  const profile = row.profiles;
  if (Array.isArray(profile)) return profile[0] || null;
  return profile || null;
}

function mapStaff(row) {
  const profile = profileOf(row);
  const role = String(row.role || "member");
  const email = profile?.email || "";
  const name = profile?.full_name || email.split("@")[0] || "Usuario Finext";
  return {
    id: row.user_id,
    name,
    email,
    title: ROLE_TITLE[role] || "Equipo Finext",
    role,
    color: colorFor(row.user_id),
    presence: "offline",
    status: "",
    statusEmoji: "",
    phone: "",
    tz: "Europe/Madrid",
    active: row.active !== false,
  };
}

async function fetchFinextStaff(userDataDir) {
  const config = loadConfig(userDataDir);
  if (!config) {
    return { users: [], error: "No hay credenciales de Supabase Finext. Revisa finext-final-front/.env.local." };
  }
  const query = new URLSearchParams({
    select: "id,user_id,role,active,colaborador_id,profiles:user_id(email,full_name)",
    team_id: `eq.${config.teamId}`,
    role: "in.(owner,admin,member)",
    active: "eq.true",
    order: "created_at.asc",
  });
  const url = `${config.url}/rest/v1/team_members?${query}`;
  const rows = await requestJson(url, {
    headers: {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      "Accept-Profile": config.schema,
      Prefer: "return=representation",
    },
  });
  const users = (Array.isArray(rows) ? rows : [])
    .filter((row) => STAFF_ROLES.has(row.role) && !row.colaborador_id)
    .map(mapStaff);
  return { users, error: undefined };
}

async function loginFinext(userDataDir, email, password) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanPassword = String(password || "");
  if (!cleanEmail || !cleanPassword) {
    return { error: "Introduce el correo y la contraseña de Finext." };
  }
  const config = loadConfig(userDataDir);
  if (!config?.anonKey) {
    return { error: "Falta la configuración de autenticación Finext." };
  }
  let auth;
  try {
    auth = await requestJson(`${config.url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
      },
      body: { email: cleanEmail, password: cleanPassword },
    });
  } catch (error) {
    const message = String(error.message || "");
    if (/invalid login|invalid credentials|invalid_grant|email|password/i.test(message)) {
      return { error: "Correo o contraseña incorrectos." };
    }
    return { error: message || "No se pudo iniciar sesión." };
  }
  const userId = auth?.user?.id;
  if (!userId || !auth?.access_token) {
    return { error: "Finext no devolvió una sesión válida." };
  }
  const staff = await fetchFinextStaff(userDataDir);
  if (staff.error) return { error: staff.error };
  const member = (staff.users || []).find((user) => user.id === userId || String(user.email || "").toLowerCase() === cleanEmail);
  if (!member) {
    return { error: "Esta cuenta no pertenece al equipo corporativo Finext, o es de un concesionario." };
  }
  return {
    user: {
      id: member.id,
      name: member.name,
      title: member.title,
      color: member.color,
      email: member.email,
      role: member.role,
    },
    accessToken: auth.access_token,
    refreshToken: auth.refresh_token || null,
  };
}

module.exports = { fetchFinextStaff, loginFinext, loadConfig, ROLE_TITLE };

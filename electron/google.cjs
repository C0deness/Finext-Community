const fs = require("fs");
const http = require("http");
const path = require("path");
const { shell } = require("electron");

const SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/drive.readonly",
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/tasks",
].join(" ");

function createGoogle(dir) {
  fs.mkdirSync(dir, { recursive: true });
  let pending = null;

  const clientFile = path.join(dir, "google-client.json");
  const tokenFile = (profileId) => path.join(dir, `google-token-${safe(profileId)}.json`);

  function readClient() {
    if (!fs.existsSync(clientFile)) return null;
    try {
      const raw = JSON.parse(fs.readFileSync(clientFile, "utf8"));
      const block = raw.installed || raw.web || raw;
      if (!block.client_id) return null;
      return { clientId: String(block.client_id), clientSecret: String(block.client_secret || "") };
    } catch {
      return null;
    }
  }

  function readToken(profileId) {
    const file = tokenFile(profileId);
    if (!fs.existsSync(file)) return null;
    try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; }
  }

  function writeToken(profileId, token) {
    fs.writeFileSync(tokenFile(profileId), JSON.stringify(token));
  }

  function status(profileId) {
    const token = readToken(profileId);
    return {
      configured: Boolean(readClient()),
      connected: Boolean(token?.refresh_token),
      email: token?.email || "",
      name: token?.name || "",
    };
  }

  function saveClient(clientId, clientSecret) {
    const id = String(clientId || "").trim();
    const secret = String(clientSecret || "").trim();
    if (!id) return { configured: false, error: "Falta el client ID de Google." };
    fs.writeFileSync(clientFile, JSON.stringify({ installed: { client_id: id, client_secret: secret } }, null, 2));
    return { configured: true };
  }

  function importClient(raw) {
    let parsed;
    try { parsed = JSON.parse(String(raw || "")); } catch { return { configured: false, error: "El archivo no es un JSON de cliente OAuth." }; }
    const block = parsed.installed || parsed.web || parsed;
    return saveClient(block.client_id, block.client_secret);
  }

  function disconnect(profileId) {
    const file = tokenFile(profileId);
    if (fs.existsSync(file)) fs.unlinkSync(file);
    return status(profileId);
  }

  function connect(profileId) {
    if (pending) return pending;
    const client = readClient();
    if (!client) return Promise.resolve({ ...status(profileId), error: "Google no tiene registrada esta aplicación de escritorio, así que no puede abrir el acceso." });
    pending = new Promise((resolve) => {
      const server = http.createServer();
      let settled = false;
      let claimed = false;
      const finish = (result) => {
        if (settled) return;
        settled = true;
        pending = null;
        server.close();
        resolve(result);
      };
      const page = (text) => `<!doctype html><html><body style="font-family:Lato,Segoe UI,sans-serif;padding:48px"><h1>Finext Community</h1><p>${text}</p></body></html>`;
      server.on("error", (error) => finish({ ...status(profileId), error: error.message }));
      server.listen(0, "127.0.0.1", () => {
        const port = server.address().port;
        const redirect = `http://localhost:${port}`;
        const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        url.searchParams.set("client_id", client.clientId);
        url.searchParams.set("redirect_uri", redirect);
        url.searchParams.set("response_type", "code");
        url.searchParams.set("scope", SCOPES);
        url.searchParams.set("access_type", "offline");
        url.searchParams.set("prompt", "consent");
        url.searchParams.set("include_granted_scopes", "true");
        shell.openExternal(url.toString());
        const timer = setTimeout(() => finish({ ...status(profileId), error: "La ventana de Google se cerró sin completar el acceso." }), 180000);
        server.on("request", async (req, res) => {
          const incoming = new URL(req.url || "/", redirect);
          const code = incoming.searchParams.get("code");
          const err = incoming.searchParams.get("error");
          if (!code && !err) {
            res.writeHead(204);
            res.end();
            return;
          }
          clearTimeout(timer);
          if (!code) {
            res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
            res.end(page(err === "access_denied" ? "Has cancelado el acceso a Google." : "Google no devolvió el código de acceso."));
            finish({ ...status(profileId), error: err === "access_denied" ? "Has cancelado el acceso a Google." : "Google no devolvió el código de acceso." });
            return;
          }
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end(page("La cuenta de Google ya está vinculada. Puedes cerrar esta pestaña y volver a la aplicación."));
          if (claimed) return;
          claimed = true;
          try {
            const data = await tokenRequest({
              code,
              client_id: client.clientId,
              client_secret: client.clientSecret,
              redirect_uri: redirect,
              grant_type: "authorization_code",
            });
            const profile = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
              headers: { Authorization: `Bearer ${data.access_token}` },
            }).then((response) => response.json());
            writeToken(profileId, {
              refresh_token: data.refresh_token || readToken(profileId)?.refresh_token,
              access_token: data.access_token,
              expiry: Date.now() + (data.expires_in || 3600) * 1000,
              email: profile.email || "",
              name: profile.name || "",
            });
            finish(status(profileId));
          } catch (error) {
            finish({ ...status(profileId), error: error.message });
          }
        });
      });
    });
    return pending;
  }

  async function accessToken(profileId) {
    const client = readClient();
    const token = readToken(profileId);
    if (!client || !token?.refresh_token) throw new Error("Conecta la cuenta de Google.");
    if (token.access_token && token.expiry > Date.now() + 30000) return token.access_token;
    const data = await tokenRequest({
      client_id: client.clientId,
      client_secret: client.clientSecret,
      refresh_token: token.refresh_token,
      grant_type: "refresh_token",
    });
    writeToken(profileId, { ...token, access_token: data.access_token, expiry: Date.now() + (data.expires_in || 3600) * 1000 });
    return data.access_token;
  }

  async function call(profileId, action, payload = {}) {
    try {
      const token = await accessToken(profileId);
      const email = readToken(profileId)?.email || "";
      if (action === "calendar.list" || action === "calendar.upcoming") return { events: await listEvents(token, email, action === "calendar.upcoming") };
      if (action === "calendar.rsvp") return rsvp(token, email, payload);
      if (action === "calendar.create") return createEvent(token, payload);
      if (action === "drive.recent") return { files: await listFiles(token, payload.mime || "") };
      if (action === "drive.search") return { files: await searchFiles(token, payload.query || "") };
      if (action === "drive.create") return createFile(token, payload.kind, payload.name);
      if (action === "drive.unfurl") return unfurl(token, payload.url || "");
      if (action === "tasks.lists") return { lists: await taskLists(token) };
      if (action === "tasks.items") return { tasks: await taskItems(token, payload.listId) };
      if (action === "tasks.add") return addTask(token, payload);
      if (action === "tasks.done") return completeTask(token, payload);
      return { error: "Acción desconocida." };
    } catch (error) {
      return { error: error.message || "Google no respondió." };
    }
  }

  return { status, saveClient, importClient, disconnect, connect, call };
}

async function tokenRequest(fields) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || data.error || "Google rechazó la autorización.");
  return data;
}

async function googleFetch(token, url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    const reason = data.error?.message || data.error_description || "Google no completó la petición.";
    throw new Error(reason);
  }
  return data;
}

async function listEvents(token, email, soon) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + (soon ? 1 : 7));
  const url = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
  url.searchParams.set("timeMin", (soon ? new Date() : start).toISOString());
  url.searchParams.set("timeMax", end.toISOString());
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("orderBy", "startTime");
  url.searchParams.set("maxResults", "20");
  const data = await googleFetch(token, url);
  return (data.items || []).map((event) => shapeEvent(event, email));
}

function shapeEvent(event, email) {
  const mine = (event.attendees || []).find((person) => person.self || person.email === email);
  const meet = event.hangoutLink
    || (event.conferenceData?.entryPoints || []).find((point) => point.entryPointType === "video")?.uri
    || "";
  return {
    id: event.id,
    title: event.summary || "(Sin título)",
    start: event.start?.dateTime || event.start?.date || "",
    end: event.end?.dateTime || event.end?.date || "",
    allDay: Boolean(event.start?.date && !event.start?.dateTime),
    htmlLink: event.htmlLink || "",
    meetLink: meet,
    location: event.location || "",
    response: mine?.responseStatus || "",
  };
}

async function rsvp(token, email, payload) {
  const allowed = ["accepted", "tentative", "declined"];
  const response = allowed.includes(payload.response) ? payload.response : "accepted";
  const event = await googleFetch(token, `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(payload.eventId)}`);
  const attendees = event.attendees ? [...event.attendees] : [];
  const mine = attendees.find((person) => person.self || person.email === email);
  if (mine) mine.responseStatus = response;
  else attendees.push({ email, responseStatus: response });
  const updated = await googleFetch(token, `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(payload.eventId)}`, {
    method: "PATCH",
    body: JSON.stringify({ attendees }),
  });
  return { event: shapeEvent(updated, email) };
}

async function createEvent(token, payload) {
  const zone = payload.timeZone || "UTC";
  const body = {
    summary: String(payload.summary || "Reunión Finext").slice(0, 180),
    start: { dateTime: payload.start, timeZone: zone },
    end: { dateTime: payload.end, timeZone: zone },
  };
  const guests = String(payload.attendees || "").split(/[,;\s]+/).map((item) => item.trim()).filter((item) => item.includes("@"));
  if (guests.length) body.attendees = guests.map((email) => ({ email }));
  if (payload.meet) {
    body.conferenceData = {
      createRequest: {
        requestId: `finext-${Date.now()}`,
        conferenceSolutionKey: { type: "hangoutsMeet" },
      },
    };
  }
  const url = "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all";
  const event = await googleFetch(token, url, { method: "POST", body: JSON.stringify(body) });
  return { event: shapeEvent(event, "") };
}

async function listFiles(token, mime) {
  const url = new URL("https://www.googleapis.com/drive/v3/files");
  url.searchParams.set("pageSize", "20");
  url.searchParams.set("orderBy", "modifiedTime desc");
  url.searchParams.set("fields", "files(id,name,mimeType,modifiedTime,webViewLink,iconLink)");
  const query = ["trashed = false"];
  if (mime) query.push(`mimeType = '${mime}'`);
  url.searchParams.set("q", query.join(" and "));
  const data = await googleFetch(token, url);
  return data.files || [];
}

async function searchFiles(token, query) {
  const term = String(query || "").replace(/'/g, "").trim();
  if (!term) return listFiles(token, "");
  const url = new URL("https://www.googleapis.com/drive/v3/files");
  url.searchParams.set("pageSize", "20");
  url.searchParams.set("orderBy", "modifiedTime desc");
  url.searchParams.set("fields", "files(id,name,mimeType,modifiedTime,webViewLink,iconLink)");
  url.searchParams.set("q", `trashed = false and name contains '${term}'`);
  const data = await googleFetch(token, url);
  return data.files || [];
}

async function createFile(token, kind, name) {
  const mime = kind === "sheet"
    ? "application/vnd.google-apps.spreadsheet"
    : "application/vnd.google-apps.document";
  const file = await googleFetch(token, "https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink", {
    method: "POST",
    body: JSON.stringify({ name: String(name || "Sin título").slice(0, 180), mimeType: mime }),
  });
  const link = file.webViewLink || (kind === "sheet"
    ? `https://docs.google.com/spreadsheets/d/${file.id}/edit`
    : `https://docs.google.com/document/d/${file.id}/edit`);
  return { file: { ...file, webViewLink: link } };
}

async function unfurl(token, raw) {
  const url = String(raw || "");
  if (/meet\.google\.com\//.test(url)) {
    return { card: { kind: "meet", title: "Google Meet", subtitle: "Videollamada", url } };
  }
  const id = fileId(url);
  if (!id) return { card: null };
  const file = await googleFetch(token, `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?fields=id,name,mimeType,modifiedTime,webViewLink,owners(displayName)`);
  return {
    card: {
      kind: kindOf(file.mimeType),
      title: file.name,
      subtitle: file.owners?.[0]?.displayName || labelOf(file.mimeType),
      url: file.webViewLink || url,
      modifiedTime: file.modifiedTime || "",
    },
  };
}

async function taskLists(token) {
  const data = await googleFetch(token, "https://tasks.googleapis.com/tasks/v1/users/@me/lists");
  return (data.items || []).map((list) => ({ id: list.id, title: list.title }));
}

async function taskItems(token, listId) {
  const id = listId || "@default";
  const data = await googleFetch(token, `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(id)}/tasks?showCompleted=true&maxResults=40`);
  return (data.items || []).map(shapeTask);
}

async function addTask(token, payload) {
  const listId = payload.listId || "@default";
  const body = { title: String(payload.title || "Tarea").slice(0, 180) };
  if (payload.due) body.due = new Date(payload.due).toISOString();
  if (payload.notes) body.notes = String(payload.notes).slice(0, 500);
  const task = await googleFetch(token, `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  return { task: shapeTask(task) };
}

async function completeTask(token, payload) {
  const task = await googleFetch(token, `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(payload.listId || "@default")}/tasks/${encodeURIComponent(payload.taskId)}`, {
    method: "PATCH",
    body: JSON.stringify({ id: payload.taskId, status: payload.done === false ? "needsAction" : "completed" }),
  });
  return { task: shapeTask(task) };
}

function shapeTask(task) {
  return {
    id: task.id,
    title: task.title || "(Sin título)",
    notes: task.notes || "",
    due: task.due || "",
    done: task.status === "completed",
  };
}

function fileId(url) {
  const match = String(url).match(/\/d\/([a-zA-Z0-9_-]+)/) || String(url).match(/[?&]id=([a-zA-Z0-9_-]+)/) || String(url).match(/\/folders\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : "";
}

function kindOf(mime) {
  if (mime === "application/vnd.google-apps.document") return "doc";
  if (mime === "application/vnd.google-apps.spreadsheet") return "sheet";
  if (mime === "application/vnd.google-apps.presentation") return "slide";
  if (mime === "application/vnd.google-apps.folder") return "folder";
  return "file";
}

function labelOf(mime) {
  return { doc: "Documento", sheet: "Hoja de cálculo", slide: "Presentación", folder: "Carpeta", file: "Archivo" }[kindOf(mime)];
}

function safe(value) {
  return String(value || "default").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80) || "default";
}

module.exports = { createGoogle };

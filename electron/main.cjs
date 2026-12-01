const { app, BrowserWindow, WebContentsView, ipcMain, dialog, Notification, desktopCapturer, session, screen, shell } = require("electron");
const fs = require("fs");
const path = require("path");
const { createHub } = require("./hub.cjs");
const { createGoogle } = require("./google.cjs");
const { fetchFinextStaff, loginFinext } = require("./finext-users.cjs");
const { importGoogleSessionFromChrome, openGoogleLoginInChrome, waitAndImportGoogleSession } = require("./chrome-session.cjs");

const isDev = process.env.FINEEXT_DEV === "1";
const CHROME_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

app.userAgentFallback = CHROME_UA;
app.commandLine.appendSwitch("disable-blink-features", "AutomationControlled");
app.commandLine.appendSwitch("disable-features", "WebAuthentication,DialMediaRouteProvider");

function brandIcon() {
  const candidates = [
    path.join(__dirname, "icon.png"),
    path.join(__dirname, "../build/icon.ico"),
    path.join(__dirname, "../public/brand/app-icon.png"),
    path.join(__dirname, "../public/brand/finext.png"),
  ];
  return candidates.find((file) => fs.existsSync(file));
}

function createWindow(channelId) {
  const area = screen.getPrimaryDisplay().workArea;
  const width = Math.min(1440, area.width - 40);
  const height = Math.min(920, area.height - 40);
  const offset = channelId ? 36 : 0;
  const win = new BrowserWindow({
    width,
    height,
    x: area.x + Math.round((area.width - width) / 2) + offset,
    y: area.y + Math.round((area.height - height) / 2) + offset,
    minWidth: 1100,
    minHeight: 680,
    show: false,
    title: "Finext Community",
    backgroundColor: "#ffffff",
    autoHideMenuBar: true,
    icon: brandIcon(),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: true,
    },
  });
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  const hash = channelId ? `channel=${encodeURIComponent(channelId)}` : "";
  if (isDev) {
    win.loadURL(`http://localhost:5173/${hash ? `#${hash}` : ""}`);
  } else {
    win.loadFile(path.join(__dirname, "../dist/index.html"), hash ? { hash } : undefined);
  }
  win.once("ready-to-show", () => {
    win.show();
    win.focus();
  });
}

const MEDIA_PERMISSIONS = new Set([
  "media",
  "microphone",
  "camera",
  "display-capture",
  "notifications",
  "fullscreen",
  "pointerLock",
  "clipboard-sanitized-write",
  "clipboard-read",
  "geolocation",
  "mediaKeySystem",
]);

function allowAppMedia(sess) {
  // App de escritorio de confianza: permitir media (mic/cámara) sin bloqueos de Chromium.
  sess.setPermissionRequestHandler((_contents, permission, callback) => {
    callback(true);
  });
  sess.setPermissionCheckHandler((_contents, permission) => true);
  if (typeof sess.setDevicePermissionHandler === "function") {
    sess.setDevicePermissionHandler((details) => (
      details.deviceType === "microphone"
      || details.deviceType === "camera"
      || details.deviceType === "speaker"
      || MEDIA_PERMISSIONS.has(String(details.deviceType || ""))
    ));
  }
}

function prepareEmbeddedSession(partition) {
  const embedded = session.fromPartition(partition);
  embedded.setUserAgent(CHROME_UA);
  allowAppMedia(embedded);
  embedded.webRequest.onBeforeSendHeaders({ urls: ["*://*/*"] }, (details, callback) => {
    details.requestHeaders["User-Agent"] = CHROME_UA;
    for (const key of Object.keys(details.requestHeaders)) {
      const name = key.toLowerCase();
      if (name === "sec-ch-ua") details.requestHeaders[key] = '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"';
      if (name === "sec-ch-ua-mobile") details.requestHeaders[key] = "?0";
      if (name === "sec-ch-ua-platform") details.requestHeaders[key] = '"Windows"';
    }
    callback({ requestHeaders: details.requestHeaders });
  });
}

const EMBED_PARTITIONS = {
  google: "persist:finext-google",
  outlook: "persist:finext-outlook",
  finext: "persist:finext-app",
  tucoxe: "persist:finext-tucoxe",
  trello: "persist:finext-trello",
  drawio: "persist:finext-drawio",
};
const embedViews = new Map();
let embedHost = null;
let activeEmbed = "google";

function normalizeEmbed(name) {
  if (name && EMBED_PARTITIONS[name]) return name;
  return "google";
}

function embedState(name = activeEmbed) {
  const view = embedViews.get(normalizeEmbed(name));
  if (!view || view.webContents.isDestroyed()) return { name: normalizeEmbed(name), url: "", title: "", back: false, forward: false };
  const contents = view.webContents;
  return { name: normalizeEmbed(name), url: contents.getURL(), title: contents.getTitle(), back: contents.canGoBack(), forward: contents.canGoForward() };
}

function publishEmbed(name = activeEmbed) {
  if (!embedHost || embedHost.isDestroyed()) return;
  embedHost.webContents.send("embed:nav", embedState(name));
}

function ensureEmbed(name) {
  const key = normalizeEmbed(name);
  const existing = embedViews.get(key);
  if (existing && !existing.webContents.isDestroyed()) return existing;
  const view = new WebContentsView({
    webPreferences: {
      partition: EMBED_PARTITIONS[key],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      backgroundThrottling: false,
    },
  });
  view.webContents.setUserAgent(CHROME_UA);
  view.webContents.setBackgroundThrottling(false);
  view.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) setTimeout(() => {
      if (!view.webContents.isDestroyed()) view.webContents.loadURL(url);
    }, 0);
    return { action: "deny" };
  });
  const sync = () => publishEmbed(key);
  view.webContents.on("did-navigate", sync);
  view.webContents.on("did-navigate-in-page", sync);
  view.webContents.on("did-stop-loading", sync);
  view.webContents.on("page-title-updated", sync);
  embedViews.set(key, view);
  return view;
}

function placeEmbed(win, name, bounds) {
  const key = normalizeEmbed(name);
  const view = ensureEmbed(key);
  embedHost = win;
  activeEmbed = key;
  for (const [other, otherView] of embedViews) {
    if (other === key) continue;
    if (win.contentView.children.includes(otherView)) win.contentView.removeChildView(otherView);
  }
  if (!win.contentView.children.includes(view)) win.contentView.addChildView(view);
  view.setBounds({
    x: Math.max(0, Math.round(bounds.x || 0)),
    y: Math.max(0, Math.round(bounds.y || 0)),
    width: Math.max(0, Math.round(bounds.width || 0)),
    height: Math.max(0, Math.round(bounds.height || 0)),
  });
  return view;
}

app.on("web-contents-created", (_event, contents) => {
  if (contents.getType() !== "webview") return;
  contents.setWindowOpenHandler(({ url }) => {
    if (/login\.microsoftonline\.com|login\.live\.com|login\.microsoft\.com|account\.live\.com|accounts\.google\.com/i.test(url)) {
      return { action: "allow" };
    }
    if (/^https?:\/\//i.test(url)) setTimeout(() => contents.loadURL(url), 0);
    return { action: "deny" };
  });
});

app.whenReady().then(async () => {
  app.setAppUserModelId("com.finext.community");
  prepareEmbeddedSession("persist:finext-google");
  prepareEmbeddedSession("persist:finext-outlook");
  prepareEmbeddedSession("persist:finext-app");
  prepareEmbeddedSession("persist:finext-tucoxe");
  prepareEmbeddedSession("persist:finext-trello");
  prepareEmbeddedSession("persist:finext-drawio");
  const dataDir = path.join(app.getPath("userData"), "finext-community");
  fs.mkdirSync(dataDir, { recursive: true });
  const googleReset = path.join(dataDir, "google-embed-v2");
  if (!fs.existsSync(googleReset)) {
    await session.fromPartition("persist:finext-google").clearStorageData();
    fs.writeFileSync(googleReset, "1");
  }
  const outlookReset = path.join(dataDir, "outlook-embed-v3");
  if (!fs.existsSync(outlookReset)) {
    await session.fromPartition("persist:finext-outlook").clearStorageData();
    fs.writeFileSync(outlookReset, "1");
  }
  const google = createGoogle(dataDir);
  // Si el cliente apunta a un hub remoto, no hace falta abrir el hub local.
  const remoteHub = process.env.FINEEXT_REMOTE_HUB === "1" || process.env.FINEEXT_SKIP_LOCAL_HUB === "1";
  if (!remoteHub) {
    try {
      await createHub(dataDir);
    } catch (error) {
      if (error.code !== "EADDRINUSE") throw error;
    }
  }

  ipcMain.handle("finext:staff", async () => {
    const result = await fetchFinextStaff(dataDir);
    return {
      users: (result.users || []).map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        title: user.title,
        role: user.role,
        color: user.color,
      })),
      error: result.error,
    };
  });
  ipcMain.handle("finext:login", async (_event, payload) => loginFinext(dataDir, payload?.email, payload?.password));

  ipcMain.handle("google:status", (_event, profileId) => google.status(profileId));
  ipcMain.handle("google:connect", (_event, profileId) => google.connect(profileId));
  ipcMain.handle("google:disconnect", (_event, profileId) => google.disconnect(profileId));
  ipcMain.handle("google:openChromeLogin", async (_event, continueUrl) => {
    try {
      return await openGoogleLoginInChrome(continueUrl);
    } catch (error) {
      return { ok: false, error: error.message || String(error) };
    }
  });
  ipcMain.handle("google:importChromeSession", async () => {
    try {
      return await importGoogleSessionFromChrome();
    } catch (error) {
      return { ok: false, count: 0, error: error.message || String(error) };
    }
  });
  ipcMain.handle("google:waitChromeSession", async () => {
    try {
      return await waitAndImportGoogleSession();
    } catch (error) {
      return { ok: false, count: 0, error: error.message || String(error) };
    }
  });
  ipcMain.handle("google:setClient", (_event, payload) => google.saveClient(payload?.clientId, payload?.clientSecret));
  ipcMain.handle("google:importClient", async () => {
    const result = await dialog.showOpenDialog({
      title: "Cliente OAuth de Google",
      properties: ["openFile"],
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    if (result.canceled || !result.filePaths[0]) return { configured: false };
    return google.importClient(fs.readFileSync(result.filePaths[0], "utf8"));
  });
  ipcMain.handle("google:call", (_event, payload) => google.call(payload?.profileId, payload?.action, payload || {}));

  allowAppMedia(session.defaultSession);
  session.defaultSession.setDisplayMediaRequestHandler((_request, callback) => {
    desktopCapturer.getSources({ types: ["screen"] }).then((sources) => {
      callback({ video: sources[0] });
    }).catch(() => callback({}));
  });

  ipcMain.handle("files:pick", async () => {
    const result = await dialog.showOpenDialog({
      properties: ["openFile"],
      filters: [
        { name: "Archivos", extensions: ["png", "jpg", "jpeg", "gif", "webp", "pdf", "txt", "md", "csv", "json"] },
      ],
    });
    if (result.canceled || !result.filePaths[0]) return null;
    const file = result.filePaths[0];
    const stat = fs.statSync(file);
    if (stat.size > 1_200_000) return { error: "El archivo supera 1,2 MB." };
    const data = fs.readFileSync(file);
    const ext = path.extname(file).slice(1).toLowerCase();
    const mime = ext === "png" ? "image/png"
      : ext === "jpg" || ext === "jpeg" ? "image/jpeg"
      : ext === "gif" ? "image/gif"
      : ext === "webp" ? "image/webp"
      : ext === "pdf" ? "application/pdf"
      : ext === "json" ? "application/json"
      : "text/plain";
    return {
      id: `local-${Date.now()}`,
      name: path.basename(file),
      mime,
      dataUrl: `data:${mime};base64,${data.toString("base64")}`,
    };
  });

  ipcMain.on("notify", (_event, payload) => {
    if (!Notification.isSupported() || !payload) return;
    const note = new Notification({
      title: String(payload.title || "Finext Community"),
      body: String(payload.body || ""),
      icon: brandIcon(),
    });
    note.show();
  });

  ipcMain.on("window:open", (_event, channelId) => {
    if (typeof channelId === "string" && channelId) createWindow(channelId);
  });

  ipcMain.handle("embed:show", (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const name = normalizeEmbed(payload?.name);
    if (!win || !payload?.url) return embedState(name);
    const view = placeEmbed(win, name, payload.bounds || {});
    const current = view.webContents.getURL();
    if (current !== payload.url) view.webContents.loadURL(String(payload.url));
    return embedState(name);
  });
  ipcMain.handle("embed:bounds", (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || !payload) return;
    const bounds = payload.bounds || payload;
    placeEmbed(win, payload.name || activeEmbed, {
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
    });
  });
  ipcMain.handle("embed:hide", (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const name = normalizeEmbed(payload?.name || activeEmbed);
    const view = embedViews.get(name);
    if (win && view) win.contentView.removeChildView(view);
  });
  ipcMain.handle("embed:back", (_event, payload) => {
    const view = embedViews.get(normalizeEmbed(payload?.name || activeEmbed));
    if (view?.webContents.canGoBack()) view.webContents.goBack();
  });
  ipcMain.handle("embed:forward", (_event, payload) => {
    const view = embedViews.get(normalizeEmbed(payload?.name || activeEmbed));
    if (view?.webContents.canGoForward()) view.webContents.goForward();
  });
  ipcMain.handle("embed:reload", (_event, payload) => {
    embedViews.get(normalizeEmbed(payload?.name || activeEmbed))?.webContents.reload();
  });
  ipcMain.handle("embed:load", (_event, payload) => {
    const view = embedViews.get(normalizeEmbed(payload?.name || activeEmbed));
    const url = typeof payload === "string" ? payload : payload?.url;
    if (view && /^https?:\/\//i.test(url || "")) view.webContents.loadURL(url);
  });
  ipcMain.handle("embed:state", (_event, payload) => embedState(payload?.name || activeEmbed));

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");
const { session, BrowserWindow } = require("electron");
const WebSocket = require("ws");

const execFileAsync = promisify(execFile);
const DEBUG_PORT = 9334;
const GOOGLE_HOST = /(^|\.)google\.[a-z.]+$|(^|\.)youtube\.com$|(^|\.)gmail\.com$|(^|\.)googleusercontent\.com$/i;

let watchTimer = null;
let watchRunning = false;
let watchTickBusy = false;
let lastWatchStatus = { state: "idle" };
let importBusy = null;
let lastImportAt = 0;
const IMPORT_COOLDOWN_MS = 8_000;

function finextChromeProfile() {
  return path.join(process.env.LOCALAPPDATA || "", "FinextGoogleChrome");
}

function logBridge(...parts) {
  try {
    const dir = finextChromeProfile();
    fs.mkdirSync(dir, { recursive: true });
    const line = `[${new Date().toISOString()}] ${parts.map((part) => (typeof part === "string" ? part : JSON.stringify(part))).join(" ")}\n`;
    fs.appendFileSync(path.join(dir, "bridge.log"), line);
  } catch {
    /* ignore */
  }
}

function chromeExeCandidates() {
  return [
    path.join(process.env.PROGRAMFILES || "", "Google", "Chrome", "Application", "chrome.exe"),
    path.join(process.env["PROGRAMFILES(X86)"] || "", "Google", "Chrome", "Application", "chrome.exe"),
    path.join(process.env.LOCALAPPDATA || "", "Google", "Chrome", "Application", "chrome.exe"),
  ];
}

function findChromeExe() {
  return chromeExeCandidates().find((file) => fs.existsSync(file));
}

function safeGoogleUrl(continueUrl) {
  try {
    const url = new URL(String(continueUrl || "https://calendar.google.com/calendar/u/0/r"));
    if (url.protocol !== "https:") throw new Error("bad protocol");
    if (!GOOGLE_HOST.test(url.hostname)) throw new Error("bad host");
    return url.toString();
  } catch {
    return "https://calendar.google.com/calendar/u/0/r";
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function broadcast(channel, payload) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(channel, payload);
  }
}

function httpGetJson(url, timeoutMs = 2500) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => {
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("timeout"));
    });
    req.on("error", reject);
  });
}

function cdpCall(wsUrl, method, params = {}, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let timer = null;
    const socket = new WebSocket(wsUrl, { maxPayload: 50 * 1024 * 1024 });
    const messageId = 1;

    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      try { socket.close(); } catch { /* ignore */ }
      if (error) reject(error);
      else resolve(value);
    };

    timer = setTimeout(() => finish(new Error(`Tiempo agotado en ${method}`)), timeoutMs);

    socket.on("open", () => {
      socket.send(JSON.stringify({ id: messageId, method, params }));
    });

    socket.on("message", (raw) => {
      try {
        const message = JSON.parse(String(raw));
        if (message.id !== messageId) return;
        if (message.error) return finish(new Error(message.error.message || "Error CDP"));
        finish(null, message.result || {});
      } catch (error) {
        finish(error);
      }
    });

    socket.on("error", (error) => finish(error));
    socket.on("close", () => {
      if (!settled) finish(new Error("Chrome cerró la conexión CDP."));
    });
  });
}

async function getDebuggerUrl() {
  const version = await httpGetJson(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
  if (!version?.webSocketDebuggerUrl) throw new Error("Chrome no expone depuración remota.");
  return String(version.webSocketDebuggerUrl).replace("ws://localhost", "ws://127.0.0.1");
}

async function waitForDebugger(retries = 60) {
  for (let i = 0; i < retries; i += 1) {
    try {
      return await getDebuggerUrl();
    } catch {
      await sleep(250);
    }
  }
  throw new Error("Chrome de Finext no arrancó.");
}

function isPortOpen(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port }, () => {
      socket.end();
      resolve(true);
    });
    socket.on("error", () => resolve(false));
    socket.setTimeout(700, () => {
      socket.destroy();
      resolve(false);
    });
  });
}

async function listFinextChromePids() {
  const script = `
$ErrorActionPreference = 'SilentlyContinue'
Get-CimInstance Win32_Process -Filter "Name = 'chrome.exe'" | Where-Object {
  $_.CommandLine -like '*FinextGoogleChrome*'
} | ForEach-Object { $_.ProcessId }
`;
  try {
    const { stdout } = await execFileAsync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
      windowsHide: true,
      timeout: 10000,
    });
    return String(stdout || "")
      .split(/\r?\n/)
      .map((line) => Number(line.trim()))
      .filter((pid) => Number.isFinite(pid) && pid > 0);
  } catch {
    return [];
  }
}

async function killStaleFinextChrome() {
  const script = `
$ErrorActionPreference = 'SilentlyContinue'
Get-CimInstance Win32_Process -Filter "Name = 'chrome.exe'" | Where-Object {
  $_.CommandLine -like '*FinextGoogleChrome*' -or $_.CommandLine -like '*remote-debugging-port=${DEBUG_PORT}*'
} | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
`;
  try {
    await execFileAsync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
      windowsHide: true,
      timeout: 10000,
    });
  } catch {
    /* ignore */
  }
  await sleep(600);
}

async function launchFinextChrome(startUrl) {
  const chrome = findChromeExe();
  if (!chrome) throw new Error("No se encontró Google Chrome instalado.");
  const profile = finextChromeProfile();
  fs.mkdirSync(profile, { recursive: true });
  const url = startUrl || "https://accounts.google.com/";
  logBridge("launch-start", chrome, profile, url);

  const ps = `
$ErrorActionPreference = 'Stop'
$chrome = ${JSON.stringify(chrome)}
$profile = ${JSON.stringify(profile)}
$url = ${JSON.stringify(url)}
$args = @(
  "--user-data-dir=$profile",
  "--remote-debugging-port=${DEBUG_PORT}",
  "--remote-allow-origins=*",
  "--no-first-run",
  "--no-default-browser-check",
  "--disable-features=ChromeWhatsNewUI",
  "--new-window",
  $url
)
Start-Process -FilePath $chrome -ArgumentList $args -WindowStyle Normal
`;

  await execFileAsync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], {
    windowsHide: true,
    timeout: 15000,
  });
}

async function assertFinextChromeRunning() {
  const pids = await listFinextChromePids();
  if (!pids.length) {
    throw new Error("No hay ventana de Chrome Finext abierta.");
  }
  if (!(await isPortOpen(DEBUG_PORT))) {
    throw new Error("La ventana Finext de Chrome no responde.");
  }
  return pids;
}

async function focusFinextChrome() {
  const script = `
$ErrorActionPreference = 'SilentlyContinue'
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class FinextFocus {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);
}
"@
Get-Process chrome -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object {
  $cmd = (Get-CimInstance Win32_Process -Filter "ProcessId=$($_.Id)").CommandLine
  if ($cmd -like '*FinextGoogleChrome*') {
    [FinextFocus]::ShowWindowAsync($_.MainWindowHandle, 9) | Out-Null
    [FinextFocus]::SetForegroundWindow($_.MainWindowHandle) | Out-Null
  }
}
`;
  try {
    await execFileAsync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
      windowsHide: true,
      timeout: 8000,
    });
  } catch {
    /* ignore */
  }
}

async function openUrlInFinextChrome(targetUrl) {
  const wsUrl = await waitForDebugger();
  await cdpCall(wsUrl, "Target.createTarget", { url: targetUrl });
}

async function ensureFinextChrome(startUrl) {
  const already = await listFinextChromePids();
  if (already.length && await isPortOpen(DEBUG_PORT)) {
    logBridge("reuse-finext-chrome", already);
    return;
  }
  await killStaleFinextChrome();
  await launchFinextChrome(startUrl);
  await waitForDebugger();
  await assertFinextChromeRunning();
  logBridge("debug-port-ready");
}

async function readCookiesFromRunningChrome() {
  const pages = await httpGetJson(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
  const pageTargets = (Array.isArray(pages) ? pages : [])
    .filter((page) => page && page.type === "page" && page.webSocketDebuggerUrl)
    .map((page) => String(page.webSocketDebuggerUrl).replace("ws://localhost", "ws://127.0.0.1"));

  const errors = [];
  for (const pageUrl of pageTargets) {
    try {
      const result = await cdpCall(pageUrl, "Network.getAllCookies");
      if (Array.isArray(result.cookies)) return result.cookies;
    } catch (error) {
      errors.push(String(error && error.message || error));
    }
  }

  try {
    const browserUrl = await getDebuggerUrl();
    const result = await cdpCall(browserUrl, "Storage.getCookies");
    if (Array.isArray(result.cookies)) return result.cookies;
  } catch (error) {
    errors.push(String(error && error.message || error));
  }

  throw new Error(errors[0] || "No se pudieron leer cookies de Chrome.");
}

function googleCookiesOnly(cookies) {
  return cookies.filter((cookie) => {
    const domain = String(cookie.domain || "").replace(/^\./, "");
    if (!GOOGLE_HOST.test(domain)) return false;
    const name = String(cookie.name || "");
    // Ruido analytics: no aporta sesión y ensucia el jar.
    if (/^(__utm|_ga|_gid|_gcl|_gac)/i.test(name)) return false;
    return true;
  });
}

function dedupeCookies(cookies) {
  const map = new Map();
  for (const cookie of cookies) {
    const name = String(cookie.name || "");
    const domain = String(cookie.domain || "");
    const pathValue = String(cookie.path || "/");
    const key = `${name}|${domain}|${pathValue}|${isPartitionedCookie(cookie) ? "p" : "n"}`;
    map.set(key, cookie);
  }
  return [...map.values()];
}

function hasGoogleAuth(cookies) {
  return cookies.some((cookie) => {
    const name = String(cookie.name || "");
    return /^(SID|HSID|SSID|APISID|SAPISID|LSID)$/i.test(name)
      || /PSID/i.test(name)
      || /^__Secure-.*PSID/i.test(name)
      || /^__Host-GAPS$/i.test(name);
  });
}

function mapSameSite(raw, { forceCrossSite = false } = {}) {
  const value = String(raw || "").toLowerCase();
  if (forceCrossSite) return "no_restriction";
  if (value === "none" || value === "no_restriction") return "no_restriction";
  if (value === "lax") return "lax";
  if (value === "strict") return "strict";
  if (value === "unspecified" || value === "extended") return "unspecified";
  return forceCrossSite ? "no_restriction" : "lax";
}

function isPartitionedCookie(cookie) {
  const key = cookie && cookie.partitionKey;
  if (!key) return false;
  if (typeof key === "string") return key.length > 0;
  if (typeof key === "object") {
    return Boolean(key.topLevelSite || key.sourceOrigin || key.hasCrossSiteAncestor != null);
  }
  return false;
}

function isGoogleAuthCookieName(name) {
  return /^(SID|HSID|SSID|APISID|SAPISID|LSID|ACCOUNT_CHOOSER|OSID|__Host-GAPS)$/i.test(name)
    || /PSID/i.test(name)
    || /^__Secure-/i.test(name)
    || /^__Host-/i.test(name);
}

async function applyCookiesToElectron(cookies) {
  const googleSession = session.fromPartition("persist:finext-google");
  await googleSession.clearStorageData({ storages: ["cookies"] }).catch(() => {});

  let count = 0;
  let skippedPartitioned = 0;
  for (const cookie of cookies) {
    const name = String(cookie.name || "");
    const value = String(cookie.value || "");
    if (!name || !value) continue;
    // cookies.set de Electron no conserva CHIPS/partitionKey: importarlos provoca CookieMismatch.
    if (isPartitionedCookie(cookie)) {
      skippedPartitioned += 1;
      continue;
    }
    const domainRaw = String(cookie.domain || "");
    const domain = domainRaw.replace(/^\./, "") || "google.com";
    const httpOnly = Boolean(cookie.httpOnly);
    const pathValue = cookie.path || "/";
    const expirationDate = typeof cookie.expires === "number" && cookie.expires > 0 ? cookie.expires : undefined;
    const crossSite = isGoogleAuthCookieName(name) || String(cookie.sameSite || "").toLowerCase() === "none";
    const sameSite = mapSameSite(cookie.sameSite, { forceCrossSite: crossSite });

    const attempts = [];
    if (name.startsWith("__Host-")) {
      attempts.push({
        url: `https://${domain}/`,
        name,
        value,
        path: "/",
        secure: true,
        httpOnly,
        expirationDate,
        sameSite: sameSite === "lax" ? "no_restriction" : sameSite,
      });
    } else {
      attempts.push({
        url: `https://${domain}${pathValue.startsWith("/") ? pathValue : `/${pathValue}`}`,
        name,
        value,
        domain: domainRaw.startsWith(".") ? domainRaw : `.${domain}`,
        path: pathValue,
        secure: true,
        httpOnly,
        expirationDate,
        sameSite,
      });
      attempts.push({
        url: `https://${domain}/`,
        name,
        value,
        domain: `.${domain}`,
        path: "/",
        secure: true,
        httpOnly,
        expirationDate,
        sameSite,
      });
    }

    for (const payload of attempts) {
      try {
        await googleSession.cookies.set(payload);
        count += 1;
        break;
      } catch {
        /* try next shape */
      }
    }
  }
  try { await googleSession.cookies.flushStore(); } catch { /* ignore */ }
  logBridge("cookies-apply-summary", { count, skippedPartitioned, total: cookies.length });
  return count;
}

async function importGoogleSessionFromChrome(options = {}) {
  const force = Boolean(options && options.force);
  if (importBusy) return importBusy;
  if (!force && Date.now() - lastImportAt < IMPORT_COOLDOWN_MS && lastWatchStatus.state === "ready") {
    return { ok: true, count: lastWatchStatus.count || 0, cached: true };
  }

  importBusy = (async () => {
    try {
      await assertFinextChromeRunning();
    } catch (error) {
      return {
        ok: false,
        count: 0,
        waiting: true,
        error: error.message || "La ventana de Chrome de Finext no está abierta.",
      };
    }

    let cookies;
    try {
      cookies = dedupeCookies(googleCookiesOnly(await readCookiesFromRunningChrome()));
      logBridge("cookies-read", cookies.length, cookies.map((item) => item.name).slice(0, 30));
    } catch (error) {
      logBridge("cookies-error", String(error && error.message || error));
      return {
        ok: false,
        count: 0,
        waiting: true,
        error: error.message || "No se pudieron leer las cookies de Chrome.",
      };
    }

    if (!hasGoogleAuth(cookies)) {
      return {
        ok: false,
        count: 0,
        waiting: true,
        error: "Todavía no hay sesión en la ventana Finext de Chrome.",
      };
    }

    const count = await applyCookiesToElectron(cookies);
    lastImportAt = Date.now();
    logBridge("cookies-applied", count);
    if (!count) return { ok: false, count: 0, error: "No se pudieron importar las cookies de Google." };
    lastWatchStatus = { state: "ready", count, at: lastImportAt };
    return { ok: true, count };
  })();

  try {
    return await importBusy;
  } finally {
    importBusy = null;
  }
}

function stopSessionWatch() {
  if (watchTimer) {
    clearInterval(watchTimer);
    watchTimer = null;
  }
  watchRunning = false;
}

function startSessionWatch(timeoutMs = 300000) {
  stopSessionWatch();
  watchRunning = true;
  const started = Date.now();
  lastWatchStatus = { state: "waiting", at: Date.now() };
  broadcast("google:chrome-status", lastWatchStatus);
  logBridge("watch-start");

  const tick = async () => {
    if (!watchRunning || watchTickBusy) return;
    watchTickBusy = true;
    try {
      if (Date.now() - started > timeoutMs) {
        stopSessionWatch();
        lastWatchStatus = { state: "timeout", error: "Se agotó el tiempo esperando el inicio de sesión en Chrome Finext." };
        broadcast("google:chrome-status", lastWatchStatus);
        logBridge("watch-timeout");
        return;
      }
      const result = await importGoogleSessionFromChrome();
      if (result.ok) {
        stopSessionWatch();
        lastWatchStatus = { state: "ready", count: result.count, at: Date.now() };
        broadcast("google:chrome-session", lastWatchStatus);
        broadcast("google:chrome-status", lastWatchStatus);
        logBridge("watch-ready", result.count);
        return;
      }
      lastWatchStatus = { state: "waiting", error: result.error, at: Date.now() };
      broadcast("google:chrome-status", lastWatchStatus);
    } catch (error) {
      logBridge("watch-error", String(error && error.message || error));
      lastWatchStatus = { state: "waiting", error: String(error && error.message || error), at: Date.now() };
      broadcast("google:chrome-status", lastWatchStatus);
    } finally {
      watchTickBusy = false;
    }
  };

  void tick();
  watchTimer = setInterval(() => { void tick(); }, 2000);
}

async function openGoogleLoginInChrome(continueUrl) {
  const target = safeGoogleUrl(continueUrl);
  const loginUrl = "https://accounts.google.com/";
  logBridge("openGoogleLoginInChrome", target, loginUrl);
  await ensureFinextChrome(loginUrl);
  await assertFinextChromeRunning();
  try {
    await openUrlInFinextChrome(loginUrl);
  } catch (error) {
    logBridge("createTarget-failed", String(error && error.message || error));
  }
  await focusFinextChrome();
  startSessionWatch();
  return { ok: true, separateProfile: true, watching: true };
}

async function waitAndImportGoogleSession(timeoutMs = 300000) {
  // Compatibilidad: si el watcher ya resolvió, devolver listo.
  if (lastWatchStatus.state === "ready") return { ok: true, count: lastWatchStatus.count || 0 };
  startSessionWatch(timeoutMs);
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (lastWatchStatus.state === "ready") return { ok: true, count: lastWatchStatus.count || 0 };
    if (lastWatchStatus.state === "timeout") {
      return { ok: false, count: 0, error: lastWatchStatus.error || "Tiempo agotado." };
    }
    await sleep(1000);
  }
  return {
    ok: false,
    count: 0,
    error: "Se agotó el tiempo. Inicia sesión en la ventana Finext de Chrome y pulsa «Ya inicié sesión en Chrome».",
  };
}

function getChromeWatchStatus() {
  return lastWatchStatus;
}

module.exports = {
  importGoogleSessionFromChrome,
  openGoogleLoginInChrome,
  waitAndImportGoogleSession,
  startSessionWatch,
  stopSessionWatch,
  getChromeWatchStatus,
};

/** Import/export compatible con Google Chrome / Edge Password Manager (CSV). */

export type ChromePasswordRow = {
  name: string;
  url: string;
  username: string;
  password: string;
  note: string;
};

function escapeCsv(value: string) {
  const text = String(value ?? "");
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let i = 0;
  let inQuotes = false;
  const input = text.replace(/^\uFEFF/, "");

  while (i < input.length) {
    const ch = input[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      cell += ch;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === ",") {
      row.push(cell);
      cell = "";
      i += 1;
      continue;
    }
    if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i += 1;
      row.push(cell);
      cell = "";
      if (row.some((item) => item.trim())) rows.push(row);
      row = [];
      i += 1;
      continue;
    }
    cell += ch;
    i += 1;
  }
  row.push(cell);
  if (row.some((item) => item.trim())) rows.push(row);
  return rows;
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

function mapHeader(header: string[]): Record<string, number> {
  const map: Record<string, number> = {};
  header.forEach((raw, index) => {
    const key = normalizeHeader(raw);
    if (key === "name" || key === "title" || key === "hostname") map.name = index;
    else if (key === "url" || key === "origin" || key === "login_uri") map.url = index;
    else if (key === "username" || key === "user" || key === "login_username" || key === "login") map.username = index;
    else if (key === "password" || key === "login_password") map.password = index;
    else if (key === "note" || key === "notes" || key === "comment") map.note = index;
  });
  return map;
}

export function toChromeCsv(rows: ChromePasswordRow[]) {
  const lines = ["name,url,username,password,note"];
  for (const row of rows) {
    lines.push([
      escapeCsv(row.name),
      escapeCsv(row.url),
      escapeCsv(row.username),
      escapeCsv(row.password),
      escapeCsv(row.note || ""),
    ].join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}

export function fromChromeCsv(text: string): ChromePasswordRow[] {
  const table = parseCsvRows(text);
  if (!table.length) return [];
  const header = table[0] || [];
  const looksHeader = header.some((cell) => /name|url|username|password|note|title/i.test(cell));
  const start = looksHeader ? 1 : 0;
  const cols = looksHeader
    ? mapHeader(header)
    : { name: 0, url: 1, username: 2, password: 3, note: 4 };

  if (cols.url == null && cols.username == null && cols.password == null) {
    throw new Error("El CSV no parece un export de Chrome (faltan columnas url/username/password).");
  }

  const out: ChromePasswordRow[] = [];
  for (const row of table.slice(start)) {
    const get = (key: keyof typeof cols) => {
      const index = cols[key];
      return index == null ? "" : String(row[index] ?? "").trim();
    };
    const password = get("password");
    const username = get("username");
    const url = get("url");
    const name = get("name") || hostFromUrl(url) || username || "Sin título";
    if (!password && !username && !url) continue;
    out.push({
      name: name.slice(0, 120),
      url: url.slice(0, 500),
      username: username.slice(0, 200),
      password,
      note: get("note").slice(0, 4000),
    });
  }
  return out;
}

export function fromChromeJson(text: string): ChromePasswordRow[] {
  const parsed = JSON.parse(text) as unknown;
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray((parsed as { passwords?: unknown[] })?.passwords)
      ? (parsed as { passwords: unknown[] }).passwords
      : Array.isArray((parsed as { logins?: unknown[] })?.logins)
        ? (parsed as { logins: unknown[] }).logins
        : null;
  if (!list) throw new Error("El JSON no contiene una lista de contraseñas.");
  return list.map((item) => {
    const row = (item && typeof item === "object") ? item as Record<string, unknown> : {};
    const url = String(row.url || row.origin || row.login_uri || "").trim();
    const username = String(row.username || row.user || row.login_username || "").trim();
    const password = String(row.password || row.login_password || "").trim();
    const note = String(row.note || row.notes || "").trim();
    const name = String(row.name || row.title || hostFromUrl(url) || username || "Sin título").trim();
    return {
      name: name.slice(0, 120),
      url: url.slice(0, 500),
      username: username.slice(0, 200),
      password,
      note: note.slice(0, 4000),
    };
  }).filter((row) => row.password || row.username || row.url);
}

export function parsePasswordFile(filename: string, text: string): ChromePasswordRow[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".json")) return fromChromeJson(text);
  return fromChromeCsv(text);
}

export function hostFromUrl(url: string) {
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function downloadTextFile(filename: string, content: string, mime = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 1500);
}

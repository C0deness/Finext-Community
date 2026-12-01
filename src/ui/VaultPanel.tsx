import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CommunityState, User, VaultEntry, VaultState } from "../types";
import {
  IconAt,
  IconBank,
  IconCheck,
  IconCloud,
  IconCode,
  IconCopy,
  IconDownload,
  IconEdit,
  IconExternal,
  IconEye,
  IconEyeOff,
  IconFolder,
  IconGenerate,
  IconKey,
  IconLock,
  IconMail,
  IconMenu,
  IconPlus,
  IconSearch,
  IconServer,
  IconSettings,
  IconShield,
  IconShieldOff,
  IconStar,
  IconTrash,
  IconUnlock,
  IconUpload,
  IconUser,
  IconVault,
  IconWait,
} from "./icons";
import {
  checkVerifier,
  deriveVaultKey,
  generatePassword,
  makeVerifier,
  newSalt,
  openJson,
  sealJson,
  type VaultSecret,
} from "../vaultCrypto";
import {
  downloadTextFile,
  hostFromUrl,
  parsePasswordFile,
  toChromeCsv,
} from "../vaultImportExport";

const FOLDERS = ["General", "Correo", "Cloud", "Bancos", "Redes", "APIs", "Infra", "Otros"] as const;
const LOCK_MS = 10 * 60 * 1000;

const FOLDER_META: Record<string, { icon: ReactNode; tint: string }> = {
  General: { icon: <IconFolder size={14} />, tint: "#2a85ff" },
  Correo: { icon: <IconMail size={14} />, tint: "#e01e5a" },
  Cloud: { icon: <IconCloud size={14} />, tint: "#1d9bd1" },
  Bancos: { icon: <IconBank size={14} />, tint: "#2bac76" },
  Redes: { icon: <IconAt size={14} />, tint: "#ecb22e" },
  APIs: { icon: <IconCode size={14} />, tint: "#8b5cf6" },
  Infra: { icon: <IconServer size={14} />, tint: "#616061" },
  Otros: { icon: <IconStar size={14} />, tint: "#ababad" },
};

export function canManageVault(user: User) {
  return /owner|admin/i.test(`${user.role || ""}`) || /administrador|maestro|director|ceo|cto/i.test(`${user.title || ""}`);
}

export function canAccessVault(user: User, vault?: VaultState | null) {
  if (canManageVault(user)) return true;
  return Boolean(vault?.accessUserIds?.includes(user.id));
}

type Props = {
  state: CommunityState;
  me: User;
  onSetup: (payload: { salt: string; verifier: string; accessUserIds: string[] }) => void;
  onSetAccess: (userIds: string[]) => void;
  onUpsert: (entry: VaultEntry) => void;
  onDelete: (id: string) => void;
  onToast: (text: string) => void;
};

type Draft = {
  id?: string;
  title: string;
  username: string;
  password: string;
  url: string;
  folder: string;
  tags: string;
  notes: string;
};

const emptyDraft = (): Draft => ({
  title: "",
  username: "",
  password: "",
  url: "",
  folder: "General",
  tags: "",
  notes: "",
});

function hashHue(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h % 360;
}

function entryInitials(title: string) {
  const parts = title.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] || ""}${parts[1]![0] || ""}`.toUpperCase();
}

function hostOf(url: string) {
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function passwordScore(password: string) {
  if (!password) return { score: 0, label: "Vacía", tone: "weak" as const };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (score <= 2) return { score, label: "Débil", tone: "weak" as const };
  if (score <= 4) return { score, label: "Media", tone: "mid" as const };
  return { score, label: "Fuerte", tone: "strong" as const };
}

function formatRelative(ts: number) {
  const diff = Date.now() - ts;
  if (diff < 60_000) return "ahora";
  if (diff < 3_600_000) return `hace ${Math.floor(diff / 60_000)} min`;
  if (diff < 86_400_000) return `hace ${Math.floor(diff / 3_600_000)} h`;
  if (diff < 7 * 86_400_000) return `hace ${Math.floor(diff / 86_400_000)} d`;
  return new Date(ts).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}

function VaultShell({
  children,
  title = "Gestor de Contraseñas",
  subtitle,
  actions,
}: {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <section className="panel vault-panel">
      <header className="vault-top">
        <div className="vault-top-brand">
          <span className="vault-mark" aria-hidden><IconVault size={20} /></span>
          <div>
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
        </div>
        {actions ? <div className="vault-top-actions">{actions}</div> : null}
      </header>
      {children}
    </section>
  );
}

function AccessPicker({
  people,
  meId,
  accessDraft,
  setAccessDraft,
}: {
  people: User[];
  meId: string;
  accessDraft: string[];
  setAccessDraft: (next: string[] | ((curr: string[]) => string[])) => void;
}) {
  return (
    <div className="vault-access-list">
      {people.map((user) => {
        const admin = canManageVault(user);
        const checked = accessDraft.includes(user.id) || user.id === meId || admin;
        const locked = user.id === meId || admin;
        return (
          <label key={user.id} className={`vault-person${checked ? " on" : ""}${locked ? " locked" : ""}`}>
            <span className="vault-person-av" style={{ background: `hsl(${hashHue(user.id)} 55% 42%)` }}>
              {entryInitials(user.name)}
            </span>
            <span className="vault-person-meta">
              <strong>{user.name}</strong>
              <em>{admin ? "Admin · acceso fijo" : user.title || user.role || "miembro"}</em>
            </span>
            <input
              type="checkbox"
              checked={checked}
              disabled={locked}
              onChange={(e) => {
                setAccessDraft((curr) => (
                  e.target.checked
                    ? [...new Set([...curr, user.id])]
                    : curr.filter((id) => id !== user.id)
                ));
              }}
            />
          </label>
        );
      })}
    </div>
  );
}

export function VaultPanel(props: Props) {
  const vault = props.state.vault || { salt: "", verifier: "", accessUserIds: [], entries: [] };
  const allowed = canAccessVault(props.me, vault) && !vault.denied;
  const manager = canManageVault(props.me);
  const configured = Boolean(vault.salt && vault.verifier);

  const [passphrase, setPassphrase] = useState("");
  const [passphrase2, setPassphrase2] = useState("");
  const [showMaster, setShowMaster] = useState(false);
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState("Todas");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [showDraftPass, setShowDraftPass] = useState(false);
  const [aclOpen, setAclOpen] = useState(false);
  const [revealed, setRevealed] = useState<Record<string, VaultSecret>>({});
  const [showPassword, setShowPassword] = useState<Record<string, boolean>>({});
  const [accessDraft, setAccessDraft] = useState<string[]>(vault.accessUserIds || []);
  const [copied, setCopied] = useState<string | null>(null);
  const lockTimer = useRef(0);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setAccessDraft(vault.accessUserIds || []);
  }, [vault.accessUserIds?.join("|")]);

  useEffect(() => {
    if (!key) return;
    window.clearTimeout(lockTimer.current);
    lockTimer.current = window.setTimeout(() => {
      setKey(null);
      setRevealed({});
      setShowPassword({});
      setDraft(null);
      setSelectedId(null);
      props.onToast("Bóveda bloqueada por inactividad");
    }, LOCK_MS);
    return () => window.clearTimeout(lockTimer.current);
  }, [key, revealed, draft, props]);

  const people = useMemo(
    () => props.state.users.filter((user) => user.role !== "system"),
    [props.state.users],
  );

  const folderCounts = useMemo(() => {
    const map: Record<string, number> = { Todas: (vault.entries || []).length };
    for (const name of FOLDERS) map[name] = 0;
    for (const entry of vault.entries || []) {
      const keyName = FOLDERS.includes(entry.folder as typeof FOLDERS[number]) ? entry.folder : "Otros";
      map[keyName] = (map[keyName] || 0) + 1;
    }
    return map;
  }, [vault.entries]);

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (vault.entries || [])
      .filter((entry) => (folder === "Todas" ? true : entry.folder === folder))
      .filter((entry) => {
        if (!q) return true;
        const hay = `${entry.title} ${entry.username} ${entry.url} ${entry.folder} ${(entry.tags || []).join(" ")}`.toLowerCase();
        return hay.includes(q);
      })
      .slice()
      .sort((a, b) => a.title.localeCompare(b.title, "es"));
  }, [vault.entries, query, folder]);

  useEffect(() => {
    if (selectedId && !entries.some((item) => item.id === selectedId)) {
      setSelectedId(entries[0]?.id || null);
    }
  }, [entries, selectedId]);

  const selected = entries.find((item) => item.id === selectedId) || null;
  const draftStrength = draft ? passwordScore(draft.password) : null;

  const lock = () => {
    setKey(null);
    setPassphrase("");
    setPassphrase2("");
    setRevealed({});
    setShowPassword({});
    setDraft(null);
    setSelectedId(null);
    setError("");
    setAclOpen(false);
  };

  const setup = async () => {
    if (passphrase.length < 10) {
      setError("La frase maestra debe tener al menos 10 caracteres.");
      return;
    }
    if (passphrase !== passphrase2) {
      setError("Las frases maestras no coinciden.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const salt = newSalt();
      const nextKey = await deriveVaultKey(passphrase, salt);
      const verifier = await makeVerifier(nextKey);
      const accessUserIds = [...new Set([props.me.id, ...accessDraft])];
      props.onSetup({ salt, verifier, accessUserIds });
      setKey(nextKey);
      props.onToast("Bóveda creada. Guarda la frase maestra en un lugar seguro.");
      setPassphrase("");
      setPassphrase2("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la bóveda");
    } finally {
      setBusy(false);
    }
  };

  const unlock = async () => {
    if (!vault.salt || !vault.verifier) return;
    setBusy(true);
    setError("");
    try {
      const nextKey = await deriveVaultKey(passphrase, vault.salt);
      const ok = await checkVerifier(nextKey, vault.verifier);
      if (!ok) {
        setError("Frase maestra incorrecta.");
        setBusy(false);
        return;
      }
      setKey(nextKey);
      setPassphrase("");
      props.onToast("Bóveda desbloqueada");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo desbloquear");
    } finally {
      setBusy(false);
    }
  };

  const reveal = async (entry: VaultEntry) => {
    if (!key) return;
    if (revealed[entry.id]) {
      setShowPassword((curr) => ({ ...curr, [entry.id]: !curr[entry.id] }));
      return;
    }
    try {
      const secret = await openJson<VaultSecret>(key, entry.secret);
      setRevealed((curr) => ({ ...curr, [entry.id]: secret }));
      setShowPassword((curr) => ({ ...curr, [entry.id]: true }));
    } catch {
      props.onToast("No se pudo descifrar esta entrada");
    }
  };

  const flashCopied = (token: string) => {
    setCopied(token);
    window.setTimeout(() => setCopied((curr) => (curr === token ? null : curr)), 1600);
  };

  const copySecret = async (entry: VaultEntry, field: "password" | "username") => {
    if (!key) return;
    try {
      let secret = revealed[entry.id];
      if (!secret) {
        secret = await openJson<VaultSecret>(key, entry.secret);
        setRevealed((curr) => ({ ...curr, [entry.id]: secret! }));
      }
      const value = field === "password" ? secret.password : entry.username;
      await navigator.clipboard.writeText(value || "");
      flashCopied(`${entry.id}-${field}`);
      props.onToast(field === "password" ? "Contraseña copiada · se limpia en 30 s" : "Usuario copiado");
      if (field === "password") {
        window.setTimeout(() => {
          void navigator.clipboard.writeText("").catch(() => undefined);
        }, 30_000);
      }
    } catch {
      props.onToast("No se pudo copiar");
    }
  };

  const openEdit = async (entry?: VaultEntry) => {
    if (!key) return;
    setError("");
    setShowDraftPass(false);
    if (!entry) {
      setDraft({ ...emptyDraft(), folder: folder === "Todas" ? "General" : folder, password: generatePassword(20) });
      return;
    }
    try {
      const secret = revealed[entry.id] || await openJson<VaultSecret>(key, entry.secret);
      setRevealed((curr) => ({ ...curr, [entry.id]: secret }));
      setDraft({
        id: entry.id,
        title: entry.title,
        username: entry.username,
        password: secret.password,
        url: entry.url,
        folder: entry.folder || "General",
        tags: (entry.tags || []).join(", "),
        notes: secret.notes || "",
      });
    } catch {
      props.onToast("No se pudo abrir la entrada");
    }
  };

  const exportPasswords = async () => {
    if (!key) return;
    setBusy(true);
    try {
      const rows = [];
      for (const entry of vault.entries || []) {
        const secret = revealed[entry.id] || await openJson<VaultSecret>(key, entry.secret);
        rows.push({
          name: entry.title,
          url: entry.url,
          username: entry.username,
          password: secret.password || "",
          note: secret.notes || "",
        });
      }
      const stamp = new Date().toISOString().slice(0, 10);
      downloadTextFile(`Finext Passwords ${stamp}.csv`, toChromeCsv(rows));
      props.onToast(`Exportadas ${rows.length} contraseñas (CSV Chrome)`);
    } catch {
      props.onToast("No se pudo exportar el CSV");
    } finally {
      setBusy(false);
    }
  };

  const importPasswords = async (file: File | null) => {
    if (!key || !file) return;
    setBusy(true);
    setError("");
    try {
      const text = await file.text();
      const rows = parsePasswordFile(file.name, text);
      if (!rows.length) {
        setError("El archivo no tiene contraseñas reconocibles.");
        setBusy(false);
        return;
      }
      let imported = 0;
      for (const row of rows) {
        const secret = await sealJson(key, { password: row.password, notes: row.note } satisfies VaultSecret);
        const now = Date.now();
        const title = row.name || hostFromUrl(row.url) || row.username || "Importada";
        const entry: VaultEntry = {
          id: `vault-${crypto.randomUUID()}`,
          title: title.slice(0, 120),
          username: row.username,
          url: row.url,
          folder: "General",
          tags: ["importado"],
          secret,
          createdAt: now,
          updatedAt: now,
          createdBy: props.me.id,
          updatedBy: props.me.id,
        };
        props.onUpsert(entry);
        setRevealed((curr) => ({ ...curr, [entry.id]: { password: row.password, notes: row.note } }));
        imported += 1;
      }
      props.onToast(`Importadas ${imported} contraseñas desde ${file.name}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo importar el archivo");
      props.onToast("Importación fallida");
    } finally {
      setBusy(false);
      if (importRef.current) importRef.current.value = "";
    }
  };

  const saveDraft = async () => {
    if (!key || !draft) return;
    const title = draft.title.trim();
    if (!title) {
      setError("El título es obligatorio.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const secret = await sealJson(key, { password: draft.password, notes: draft.notes } satisfies VaultSecret);
      const now = Date.now();
      const entry: VaultEntry = {
        id: draft.id || `vault-${crypto.randomUUID()}`,
        title,
        username: draft.username.trim(),
        url: draft.url.trim(),
        folder: draft.folder || "General",
        tags: draft.tags.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 12),
        secret,
        createdAt: draft.id ? (vault.entries.find((item) => item.id === draft.id)?.createdAt || now) : now,
        updatedAt: now,
        createdBy: draft.id ? (vault.entries.find((item) => item.id === draft.id)?.createdBy || props.me.id) : props.me.id,
        updatedBy: props.me.id,
      };
      props.onUpsert(entry);
      setRevealed((curr) => ({ ...curr, [entry.id]: { password: draft.password, notes: draft.notes } }));
      setSelectedId(entry.id);
      setDraft(null);
      props.onToast(draft.id ? "Credencial actualizada" : "Credencial guardada");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setBusy(false);
    }
  };

  if (!allowed) {
    return (
      <VaultShell subtitle="Acceso restringido del equipo">
        <div className="vault-gate">
          <div className="vault-gate-card">
            <div className="vault-gate-icon deny" aria-hidden><IconShieldOff size={26} /></div>
            <h3>Sin permiso de bóveda</h3>
            <p>Esta zona guarda credenciales cifradas del equipo. Solo entran usuarios autorizados por un administrador Finext.</p>
          </div>
        </div>
      </VaultShell>
    );
  }

  if (!configured) {
    return (
      <VaultShell subtitle="Configuración inicial del equipo">
        <div className="vault-gate">
          {!manager ? (
            <div className="vault-gate-card">
              <div className="vault-gate-icon wait" aria-hidden><IconWait size={26} /></div>
              <h3>Bóveda pendiente</h3>
              <p>Un administrador debe crear la frase maestra del equipo antes de poder guardar credenciales.</p>
            </div>
          ) : (
            <div className="vault-gate-card vault-setup">
              <div className="vault-gate-icon ok" aria-hidden><IconShield size={26} /></div>
              <h3>Crear bóveda del equipo</h3>
              <p>
                Cifrado local AES-256-GCM. El hub solo almacena ciphertext.
                La frase maestra no se guarda: si la pierdes, no hay recuperación.
              </p>
              <div className="vault-setup-grid">
                <label className="field">
                  Frase maestra
                  <div className="vault-pass-row">
                    <input
                      type={showMaster ? "text" : "password"}
                      value={passphrase}
                      onChange={(e) => setPassphrase(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Mínimo 10 caracteres"
                    />
                    <button className="vault-icon-btn" type="button" onClick={() => setShowMaster((v) => !v)} title={showMaster ? "Ocultar" : "Ver"}>
                      {showMaster ? <IconEyeOff size={15} /> : <IconEye size={15} />}
                    </button>
                  </div>
                </label>
                <label className="field">
                  Repetir frase maestra
                  <input
                    type={showMaster ? "text" : "password"}
                    value={passphrase2}
                    onChange={(e) => setPassphrase2(e.target.value)}
                    autoComplete="new-password"
                  />
                </label>
              </div>
              <div className="vault-access-box">
                <div className="vault-section-head">
                  <h4>Quién puede acceder</h4>
                  <span>{accessDraft.length || 1} seleccionados</span>
                </div>
                <AccessPicker people={people} meId={props.me.id} accessDraft={accessDraft} setAccessDraft={setAccessDraft} />
              </div>
              {error && <p className="vault-error">{error}</p>}
              <button className="primary-btn vault-cta" type="button" disabled={busy} onClick={() => void setup()}>
                {busy ? "Creando bóveda…" : "Crear bóveda cifrada"}
              </button>
            </div>
          )}
        </div>
      </VaultShell>
    );
  }

  if (!key) {
    return (
      <VaultShell subtitle="Desbloquea para ver y gestionar credenciales">
        <div className="vault-gate">
          <div className="vault-gate-card unlock">
            <div className="vault-gate-icon lock" aria-hidden><IconLock size={26} /></div>
            <h3>Bóveda bloqueada</h3>
            <div className="vault-stat-row">
              <span><b>{(vault.entries || []).length}</b> credenciales</span>
              <span><b>{Math.max(1, (vault.accessUserIds || []).length)}</b> con acceso</span>
              <span><b>AES-256</b> en local</span>
            </div>
            <label className="field">
              Frase maestra del equipo
              <div className="vault-pass-row">
                <input
                  type={showMaster ? "text" : "password"}
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  autoComplete="current-password"
                  autoFocus
                  onKeyDown={(e) => { if (e.key === "Enter") void unlock(); }}
                  placeholder="Introduce la frase maestra"
                />
                <button className="vault-icon-btn" type="button" onClick={() => setShowMaster((v) => !v)} title={showMaster ? "Ocultar" : "Ver"}>
                  {showMaster ? <IconEyeOff size={15} /> : <IconEye size={15} />}
                </button>
              </div>
            </label>
            {error && <p className="vault-error">{error}</p>}
            <button className="primary-btn vault-cta" type="button" disabled={busy || !passphrase} onClick={() => void unlock()}>
              {busy ? "Comprobando…" : (<><IconUnlock size={16} /> Desbloquear bóveda</>)}
            </button>
          </div>
        </div>
      </VaultShell>
    );
  }

  const selectedSecret = selected ? revealed[selected.id] : undefined;
  const selectedVisible = Boolean(selected && showPassword[selected.id] && selectedSecret);
  const selectedFolder = selected ? (FOLDER_META[selected.folder] || FOLDER_META.Otros) : null;

  return (
    <VaultShell
      subtitle={`${(vault.entries || []).length} credenciales · se bloquea sola a los 10 min`}
      actions={(
        <>
          <button className="ghost-btn" type="button" disabled={busy} onClick={() => importRef.current?.click()} title="Importar CSV/JSON de Chrome">
            <IconUpload size={15} /> Importar
          </button>
          <button className="ghost-btn" type="button" disabled={busy || !(vault.entries || []).length} onClick={() => void exportPasswords()} title="Exportar CSV compatible con Chrome">
            <IconDownload size={15} /> Exportar
          </button>
          {manager && (
            <button className="ghost-btn" type="button" onClick={() => setAclOpen(true)}><IconSettings size={15} /> Accesos</button>
          )}
          <button className="ghost-btn" type="button" onClick={lock}><IconLock size={15} /> Bloquear</button>
          <button className="primary-btn" type="button" onClick={() => void openEdit()}><IconPlus size={15} /> Nueva</button>
          <input
            ref={importRef}
            type="file"
            accept=".csv,.json,text/csv,application/json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0] || null;
              void importPasswords(file);
            }}
          />
        </>
      )}
    >
      <div className="vault-workspace">
        <aside className="vault-nav">
          <button
            type="button"
            className={`vault-nav-item${folder === "Todas" ? " active" : ""}`}
            onClick={() => setFolder("Todas")}
          >
            <span className="vault-nav-ico" style={{ background: "var(--primary-soft)", color: "var(--primary)" }}><IconMenu size={14} /></span>
            <span className="vault-nav-label">Todas</span>
            <span className="vault-nav-count">{folderCounts.Todas || 0}</span>
          </button>
          {FOLDERS.map((name) => {
            const meta = FOLDER_META[name]!;
            const count = folderCounts[name] || 0;
            return (
              <button
                key={name}
                type="button"
                className={`vault-nav-item${folder === name ? " active" : ""}`}
                onClick={() => setFolder(name)}
              >
                <span className="vault-nav-ico" style={{ background: `${meta.tint}22`, color: meta.tint }}>{meta.icon}</span>
                <span className="vault-nav-label">{name}</span>
                <span className="vault-nav-count">{count}</span>
              </button>
            );
          })}
        </aside>

        <div className="vault-main">
          <div className="vault-searchbar">
            <span className="vault-search-ico" aria-hidden><IconSearch size={16} /></span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar título, usuario, URL o etiqueta…"
            />
            {query ? (
              <button type="button" className="vault-icon-btn" onClick={() => setQuery("")}>Limpiar</button>
            ) : null}
          </div>

          <div className="vault-split">
            <div className="vault-list">
              {!entries.length ? (
                <div className="vault-empty">
                  <strong>Sin resultados</strong>
                  <p>{query || folder !== "Todas" ? "Prueba otra carpeta o búsqueda." : "Crea la primera credencial del equipo."}</p>
                  <button className="primary-btn" type="button" onClick={() => void openEdit()}>Añadir credencial</button>
                </div>
              ) : (
                entries.map((entry) => {
                  const meta = FOLDER_META[entry.folder] || FOLDER_META.Otros!;
                  const host = hostOf(entry.url);
                  const active = entry.id === selectedId;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      className={`vault-row${active ? " active" : ""}`}
                      onClick={() => setSelectedId(entry.id)}
                    >
                      <span className="vault-row-av" style={{ background: `hsl(${hashHue(entry.title)} 52% 40%)` }}>
                        {entryInitials(entry.title)}
                      </span>
                      <span className="vault-row-body">
                        <strong>{entry.title}</strong>
                        <em>{entry.username || host || "Sin usuario"}{host ? ` · ${host}` : ""}</em>
                      </span>
                      <span className="vault-row-tag" style={{ color: meta.tint, background: `${meta.tint}18` }}>
                        {entry.folder}
                      </span>
                      <span className="vault-row-quick" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className={`vault-mini${copied === `${entry.id}-username` ? " done" : ""}`}
                          title="Copiar usuario"
                          onClick={() => void copySecret(entry, "username")}
                        >
                          {copied === `${entry.id}-username` ? <IconCheck size={13} /> : <IconUser size={13} />}
                        </button>
                        <button
                          type="button"
                          className={`vault-mini${copied === `${entry.id}-password` ? " done" : ""}`}
                          title="Copiar contraseña"
                          onClick={() => void copySecret(entry, "password")}
                        >
                          {copied === `${entry.id}-password` ? <IconCheck size={13} /> : <IconKey size={13} />}
                        </button>
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="vault-detail">
              {!selected ? (
                <div className="vault-detail-empty">
                  <div className="vault-gate-icon lock" aria-hidden><IconKey size={26} /></div>
                  <strong>Selecciona una credencial</strong>
                  <p>El detalle, la contraseña y las notas aparecen aquí.</p>
                </div>
              ) : (
                <>
                  <div className="vault-detail-head">
                    <span className="vault-row-av lg" style={{ background: `hsl(${hashHue(selected.title)} 52% 40%)` }}>
                      {entryInitials(selected.title)}
                    </span>
                    <div className="vault-detail-titles">
                      <h3>{selected.title}</h3>
                      <p>
                        <span className="vault-row-tag" style={{ color: selectedFolder!.tint, background: `${selectedFolder!.tint}18` }}>
                          {selected.folder}
                        </span>
                        <span className="meta">Actualizada {formatRelative(selected.updatedAt)}</span>
                      </p>
                    </div>
                  </div>

                  {(selected.tags || []).length > 0 && (
                    <div className="vault-tags">
                      {selected.tags.map((tag) => <span key={tag}>{tag}</span>)}
                    </div>
                  )}

                  <div className="vault-detail-fields">
                    <div className="vault-field-card">
                      <span className="vault-label">Usuario</span>
                      <div className="vault-value-row">
                        <code>{selected.username || "—"}</code>
                        <button
                          className={`vault-icon-btn${copied === `${selected.id}-username` ? " done" : ""}`}
                          type="button"
                          title="Copiar usuario"
                          onClick={() => void copySecret(selected, "username")}
                        >
                          {copied === `${selected.id}-username` ? <IconCheck size={15} /> : <IconCopy size={15} />}
                        </button>
                      </div>
                    </div>

                    <div className="vault-field-card">
                      <span className="vault-label">Contraseña</span>
                      <div className="vault-value-row">
                        <code className="vault-pass">{selectedVisible ? selectedSecret!.password : "••••••••••••••••"}</code>
                        <button className="vault-icon-btn" type="button" title={selectedVisible ? "Ocultar" : "Mostrar"} onClick={() => void reveal(selected)}>
                          {selectedVisible ? <IconEyeOff size={15} /> : <IconEye size={15} />}
                        </button>
                        <button
                          className={`vault-icon-btn${copied === `${selected.id}-password` ? " done" : ""}`}
                          type="button"
                          title="Copiar contraseña"
                          onClick={() => void copySecret(selected, "password")}
                        >
                          {copied === `${selected.id}-password` ? <IconCheck size={15} /> : <IconCopy size={15} />}
                        </button>
                      </div>
                    </div>

                    {selected.url ? (
                      <div className="vault-field-card">
                        <span className="vault-label">Sitio web</span>
                        <div className="vault-value-row">
                          <a href={selected.url.startsWith("http") ? selected.url : `https://${selected.url}`} target="_blank" rel="noreferrer">
                            {hostOf(selected.url) || selected.url}
                          </a>
                          <button
                            className="vault-icon-btn"
                            type="button"
                            title="Abrir"
                            onClick={() => {
                              const href = selected.url.startsWith("http") ? selected.url : `https://${selected.url}`;
                              window.open(href, "_blank", "noopener,noreferrer");
                            }}
                          >
                            <IconExternal size={15} />
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {selectedVisible && selectedSecret?.notes ? (
                      <div className="vault-field-card">
                        <span className="vault-label">Notas</span>
                        <p className="vault-notes">{selectedSecret.notes}</p>
                      </div>
                    ) : null}
                  </div>

                  <div className="vault-detail-actions">
                    <button className="primary-btn" type="button" onClick={() => void openEdit(selected)}><IconEdit size={15} /> Editar</button>
                    {!selectedVisible && (
                      <button className="ghost-btn" type="button" onClick={() => void reveal(selected)}><IconEye size={15} /> Revelar</button>
                    )}
                    <button
                      className="ghost-btn danger"
                      type="button"
                      onClick={() => {
                        if (window.confirm(`¿Eliminar «${selected.title}» de forma permanente?`)) {
                          props.onDelete(selected.id);
                          setSelectedId(null);
                        }
                      }}
                    >
                      <IconTrash size={15} /> Eliminar
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {aclOpen && (
        <div className="modal-back" onMouseDown={() => setAclOpen(false)}>
          <div className="modal vault-modal" onMouseDown={(event) => event.stopPropagation()}>
            <h2>Acceso a la bóveda</h2>
            <p className="modal-lead">Los administradores siempre entran. Marca el resto del equipo autorizado.</p>
            <AccessPicker people={people} meId={props.me.id} accessDraft={accessDraft} setAccessDraft={setAccessDraft} />
            <div className="modal-actions">
              <button className="ghost-btn" type="button" onClick={() => setAclOpen(false)}>Cancelar</button>
              <button
                className="primary-btn"
                type="button"
                onClick={() => {
                  const ids = [...new Set([...accessDraft, ...people.filter(canManageVault).map((user) => user.id)])];
                  props.onSetAccess(ids);
                  setAclOpen(false);
                  props.onToast("Accesos de bóveda actualizados");
                }}
              >
                Guardar accesos
              </button>
            </div>
          </div>
        </div>
      )}

      {draft && (
        <div className="modal-back" onMouseDown={() => setDraft(null)}>
          <form
            className="modal vault-modal"
            onMouseDown={(event) => event.stopPropagation()}
            onSubmit={(event) => { event.preventDefault(); void saveDraft(); }}
          >
            <h2>{draft.id ? "Editar credencial" : "Nueva credencial"}</h2>
            <p className="modal-lead">Se cifra en este dispositivo antes de sincronizar con el hub.</p>
            <div className="vault-form-grid">
              <label className="field span-2">
                Título
                <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required placeholder="Outlook corporativo" autoFocus />
              </label>
              <label className="field">
                Usuario / email
                <input value={draft.username} onChange={(e) => setDraft({ ...draft, username: e.target.value })} placeholder="user@finextgp.es" />
              </label>
              <label className="field">
                Carpeta
                <select value={draft.folder} onChange={(e) => setDraft({ ...draft, folder: e.target.value })}>
                  {FOLDERS.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="field span-2">
                Contraseña
                <div className="vault-pass-row">
                  <input
                    type={showDraftPass ? "text" : "password"}
                    value={draft.password}
                    onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                  />
                  <button className="vault-icon-btn" type="button" title={showDraftPass ? "Ocultar" : "Ver"} onClick={() => setShowDraftPass((v) => !v)}>
                    {showDraftPass ? <IconEyeOff size={15} /> : <IconEye size={15} />}
                  </button>
                  <button className="vault-icon-btn" type="button" title="Generar" onClick={() => setDraft({ ...draft, password: generatePassword(20) })}>
                    <IconGenerate size={15} />
                  </button>
                </div>
                {draftStrength && (
                  <div className={`vault-strength ${draftStrength.tone}`}>
                    <span className="vault-strength-track">
                      <i style={{ width: `${Math.min(100, (draftStrength.score / 6) * 100)}%` }} />
                    </span>
                    <span>{draftStrength.label}</span>
                  </div>
                )}
              </label>
              <label className="field span-2">
                URL
                <input value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} placeholder="https://" />
              </label>
              <label className="field span-2">
                Etiquetas
                <input value={draft.tags} onChange={(e) => setDraft({ ...draft, tags: e.target.value })} placeholder="prod, shared, rotación…" />
              </label>
              <label className="field span-2">
                Notas
                <textarea value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={4} placeholder="Recuperación, MFA, contexto…" />
              </label>
            </div>
            {error && <p className="vault-error">{error}</p>}
            <div className="modal-actions">
              <button className="ghost-btn" type="button" onClick={() => setDraft(null)}>Cancelar</button>
              <button className="primary-btn" type="submit" disabled={busy}>{busy ? "Guardando…" : "Guardar cifrado"}</button>
            </div>
          </form>
        </div>
      )}
    </VaultShell>
  );
}

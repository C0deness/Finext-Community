import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Channel, CommunityState, HuddleMap, MoreView, Rail, User, WorkspaceAppId } from "../types";
import { AppMark, GOOGLE_APPS } from "./GoogleWorkspace";
import {
  IconAnnounce,
  IconAt,
  IconBell,
  IconBook,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconCompose,
  IconDirectory,
  IconFiles,
  IconHash,
  IconLater,
  IconLock,
  IconMic,
  IconMore,
  IconPlus,
  IconSearch,
  IconStar,
} from "./icons";
import type { ActivityFilter, FilesFilter, LaterFilter } from "./RailPanels";
import type { InboxTab } from "../types";
import { PARTNER_APPS, PartnerMark } from "./PartnerApps";
import type { NotifyMode, SideSection } from "./ChannelMenu";

export const SIDEBAR_W_KEY = "finext-community-sidebar-w";
export const SIDEBAR_COLLAPSE_KEY = "finext-community-sidebar-collapsed";
export const SIDEBAR_UI_KEY = "finext-community-sidebar-ui-v2";
export const SIDEBAR_MIN = 200;
export const SIDEBAR_MAX = 420;
export const SIDEBAR_DEFAULT = 270;

export function loadSidebarWidth() {
  try {
    const value = Number(localStorage.getItem(SIDEBAR_W_KEY));
    if (Number.isFinite(value) && value >= SIDEBAR_MIN && value <= SIDEBAR_MAX) return value;
  } catch { /* ignore */ }
  return SIDEBAR_DEFAULT;
}

export function loadSidebarCollapsed() {
  try {
    // Primera vez: desplegada. Después respeta la elección del botón.
    if (localStorage.getItem(SIDEBAR_UI_KEY) !== "1") {
      localStorage.setItem(SIDEBAR_UI_KEY, "1");
      if (localStorage.getItem(SIDEBAR_COLLAPSE_KEY) == null) {
        localStorage.setItem(SIDEBAR_COLLAPSE_KEY, "0");
      }
    }
    return localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

function titleOf(channel: Channel, users: User[], meId: string) {
  if (channel.kind === "voice") return channel.displayName || channel.name;
  if (channel.kind === "channel") return channel.displayName || `#${channel.name}`;
  if (channel.displayName) return channel.displayName;
  const others = channel.memberIds.filter((id) => id !== meId).map((id) => users.find((user) => user.id === id)?.name || "Usuario");
  return others.join(", ") || "Mensaje directo";
}

function unread(state: CommunityState, channelId: string, meId: string) {
  const readAt = state.reads[`${meId}:${channelId}`] ?? 0;
  return state.messages.filter((message) => message.channelId === channelId && !message.parentId && !message.deleted && message.userId !== meId && message.createdAt > readAt).length;
}

function Avatar({ user, small }: { user: User; small?: boolean }) {
  const letters = user.name
    .split(/\s+/)
    .map((part) => part[0] || "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const status = user.presence === "online" ? "En línea" : user.presence === "away" ? "Ausente" : "Desconectado";
  return (
    <span className={small ? "avatar-sm" : "avatar"} style={{ background: user.color }} title={`${user.name} · ${status}`}>
      <span className="avatar-initials" aria-hidden>{letters}</span>
      <i className={`presence ${user.presence || "offline"}`} aria-hidden />
    </span>
  );
}

export function Chevron({ open }: { open: boolean }) {
  return <IconChevronRight size={14} className={open ? "sn-chevron open" : "sn-chevron"} />;
}

export function SideSectionHeader(props: {
  id: string;
  title: string;
  open: boolean;
  onToggle: () => void;
  actions?: ReactNode;
}) {
  return (
    <div className="sn-section-head" data-section={props.id}>
      <button type="button" className="sn-section-toggle" onClick={props.onToggle} aria-expanded={props.open}>
        <Chevron open={props.open} />
        <span className="sn-section-title">{props.title}</span>
      </button>
      {props.actions && <div className="sn-section-actions">{props.actions}</div>}
    </div>
  );
}

export function SideCollapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className={open ? "sn-collapse open" : "sn-collapse"} aria-hidden={!open}>
      <div className="sn-collapse-inner">{children}</div>
    </div>
  );
}

export function ChannelRow(props: {
  channel: Channel;
  state: CommunityState;
  me: User;
  active: boolean;
  onOpen: (id: string) => void;
  onMenu: (id: string, x: number, y: number) => void;
  onWindow: (id: string) => void;
}) {
  const { channel, state, me, active } = props;
  const count = unread(state, channel.id, me.id);
  const other = channel.kind !== "channel" ? state.users.find((user) => channel.memberIds.includes(user.id) && user.id !== me.id) : undefined;
  const label = channel.kind === "channel" ? channel.name : titleOf(channel, state.users, me.id);
  return (
    <button
      className={["sn-row", active ? "active" : "", count > 0 ? "unread" : ""].filter(Boolean).join(" ")}
      type="button"
      onClick={(event) => {
        if (event.ctrlKey) props.onWindow(channel.id);
        else props.onOpen(channel.id);
      }}
      onContextMenu={(event) => { event.preventDefault(); props.onMenu(channel.id, event.clientX, event.clientY); }}
    >
      {channel.kind === "voice" ? (
        <span className="sn-voice" aria-hidden title={channel.private ? "Canal de voz privado" : "Canal de voz"}>
          {channel.private ? <IconLock size={13} /> : <IconMic size={13} />}
        </span>
      ) : channel.kind === "channel" ? (
        channel.id === "c-fichajes" || channel.name === "fichajes" ? (
          <span className="sn-clock" aria-hidden title="Fichajes">
            <IconClock size={13} />
          </span>
        ) : (
          <span className={channel.private ? "sn-lock" : "sn-hash"} aria-hidden>
            {channel.private ? <IconLock size={13} /> : <IconHash size={13} />}
          </span>
        )
      ) : other ? (
        <Avatar user={other} small />
      ) : (
        <span className="sn-hash"><IconAt size={13} /></span>
      )}
      <span className="label">{channel.kind === "voice" ? (channel.displayName || label) : label}</span>
      {channel.starredBy.includes(me.id) && <span className="star" title="Destacado"><IconStar size={11} /></span>}
      {count > 0 && !active && <span className="count">{count > 99 ? "99+" : count}</span>}
      <span
        className="sn-row-more"
        role="presentation"
        onClick={(event) => { event.stopPropagation(); props.onMenu(channel.id, event.clientX, event.clientY); }}
      >
        <IconMore size={14} />
      </span>
    </button>
  );
}

type NavProps = {
  rail: Rail;
  state: CommunityState;
  me: User;
  activeId?: string;
  filter: string;
  onOpen: (id: string, rail?: Rail) => void;
  onPerson: (id: string) => void;
  onCreate: () => void;
  onBrowse: () => void;
  onNewDm: () => void;
  activeApp: WorkspaceAppId | null;
  onApp: (id: WorkspaceAppId) => void;
  onDirectory: () => void;
  notifyMap: Record<string, NotifyMode>;
  sections: SideSection[];
  collapsedSections: Record<string, boolean>;
  onToggleSection: (id: string) => void;
  onMenu: (id: string, x: number, y: number) => void;
  onWindow: (id: string) => void;
  rooms?: HuddleMap;
  onModule?: (id: MoreView) => void;
  activeModule?: MoreView | null;
};

export function SideNavList(props: NavProps) {
  const { rail, state, me, activeId, filter, onOpen, onPerson, onCreate, onBrowse, onNewDm, activeApp, onApp, onDirectory, notifyMap, sections, collapsedSections, onToggleSection, onMenu, onWindow, rooms, onModule, activeModule } = props;
  const q = filter.trim().toLowerCase();
  const mine = state.channels.filter((channel) => channel.memberIds.includes(me.id));
  const match = (channel: Channel) => titleOf(channel, state.users, me.id).toLowerCase().includes(q) || channel.name.toLowerCase().includes(q) || String(channel.displayName || "").toLowerCase().includes(q);
  const placed = new Set(sections.flatMap((section) => section.channelIds));
  const visible = (channel: Channel) => notifyMap[channel.id] !== "mute" || channel.id === activeId;
  const starred = mine.filter((channel) => channel.starredBy.includes(me.id) && match(channel) && visible(channel));
  const channels = mine.filter((channel) => channel.kind === "channel" && match(channel) && visible(channel) && !placed.has(channel.id));
  const voiceChannels = mine.filter((channel) => channel.kind === "voice" && match(channel) && visible(channel));
  const dms = mine.filter((channel) => (channel.kind === "dm" || channel.kind === "group") && match(channel));
  const row = (channel: Channel) => (
    <ChannelRow key={channel.id} channel={channel} state={state} me={me} active={channel.id === activeId} onOpen={onOpen} onMenu={onMenu} onWindow={onWindow} />
  );
  const voiceRow = (channel: Channel) => {
    const inRoom = rooms?.[channel.id] || [];
    return (
      <div key={channel.id} className={`sn-voice-wrap${channel.id === activeId ? " active" : ""}`}>
        <ChannelRow channel={channel} state={state} me={me} active={channel.id === activeId} onOpen={onOpen} onMenu={onMenu} onWindow={onWindow} />
        {inRoom.length > 0 && (
          <ul className="sn-voice-roster">
            {inRoom.map((id) => {
              const user = state.users.find((item) => item.id === id);
              if (!user) return null;
              return (
                <li key={id}>
                  <span className="sn-voice-dot" style={{ background: user.color }} aria-hidden>
                    {(user.name.split(/\s+/)[0] || "?")[0]?.toUpperCase()}
                  </span>
                  <span className="sn-voice-name">{user.name}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  };

  return (
    <div className="sidebar-scroll sn-scroll">
      {starred.length > 0 && (
        <div className="sn-block">
          <SideSectionHeader id="__starred" title="Destacados" open={!collapsedSections.__starred} onToggle={() => onToggleSection("__starred")} />
          <SideCollapse open={!collapsedSections.__starred}>{starred.map(row)}</SideCollapse>
        </div>
      )}

      {rail !== "dms" && (
        <>
          {onModule && (!q || "anuncios directorio conocimiento empresa".includes(q)) && (
            <div className="sn-block">
              <SideSectionHeader
                id="__empresa"
                title="Empresa"
                open={!collapsedSections.__empresa}
                onToggle={() => onToggleSection("__empresa")}
              />
              <SideCollapse open={!collapsedSections.__empresa}>
                {([
                  ["announcements", "Anuncios", <IconAnnounce size={13} key="a" />],
                  ["directory", "Directorio", <IconDirectory size={13} key="d" />],
                  ["kb", "Conocimiento", <IconBook size={13} key="k" />],
                ] as const).filter(([, label]) => !q || label.toLowerCase().includes(q) || "empresa".includes(q)).map(([id, label, icon]) => (
                  <button
                    key={id}
                    type="button"
                    className={activeModule === id ? "sn-row active" : "sn-row"}
                    onClick={() => onModule(id)}
                  >
                    <span className="sn-hash">{icon}</span>
                    <span className="label">{label}</span>
                  </button>
                ))}
              </SideCollapse>
            </div>
          )}

          {sections.map((section) => {
            const items = section.channelIds
              .map((id) => mine.find((channel) => channel.id === id))
              .filter((channel): channel is Channel => Boolean(channel && channel.kind !== "voice" && match(channel) && visible(channel)));
            if (!items.length && !q) return null;
            if (!items.length) return null;
            const open = !collapsedSections[section.id];
            return (
              <div className="sn-block" key={section.id}>
                <SideSectionHeader id={section.id} title={section.name} open={open} onToggle={() => onToggleSection(section.id)} />
                <SideCollapse open={open}>{items.map(row)}</SideCollapse>
              </div>
            );
          })}

          <div className="sn-block">
            <SideSectionHeader
              id="__channels"
              title="Canales"
              open={!collapsedSections.__channels}
              onToggle={() => onToggleSection("__channels")}
              actions={
                <>
                  <button className="sn-icon" type="button" title="Explorar canales" onClick={onBrowse}>
                    <IconSearch size={14} />
                  </button>
                  <button className="sn-icon" type="button" title="Crear canal" onClick={onCreate}>
                    <IconPlus size={14} />
                  </button>
                </>
              }
            />
            <SideCollapse open={!collapsedSections.__channels}>
              {channels.map(row)}
              <button className="sn-row sn-add" type="button" onClick={onBrowse}>
                <span className="sn-hash"><IconPlus size={13} /></span>
                <span className="label">Añadir canales</span>
              </button>
            </SideCollapse>
          </div>

          {(voiceChannels.length > 0 || !q) && (
            <div className="sn-block">
              <SideSectionHeader
                id="__voice"
                title="Canales de voz"
                open={!collapsedSections.__voice}
                onToggle={() => onToggleSection("__voice")}
              />
              <SideCollapse open={!collapsedSections.__voice}>
                {voiceChannels.map(voiceRow)}
                {!voiceChannels.length && (
                  <div className="sn-row sn-static-hint">
                    <span className="label">Sin salas de voz aún</span>
                  </div>
                )}
              </SideCollapse>
            </div>
          )}

          {(GOOGLE_APPS.some((app) => app.name.toLowerCase().includes(q)) || PARTNER_APPS.some((app) => app.name.toLowerCase().includes(q)) || !q || "outlook".includes(q) || "conectar aplicaciones".includes(q) || "finext".includes(q) || "tucoxe".includes(q)) && (
            <div className="sn-block">
              <SideSectionHeader
                id="__apps"
                title="Aplicaciones"
                open={!collapsedSections.__apps}
                onToggle={() => onToggleSection("__apps")}
              />
              <SideCollapse open={!collapsedSections.__apps}>
                {PARTNER_APPS.filter((app) => !q || app.name.toLowerCase().includes(q) || app.id.includes(q)).map((app) => (
                  <button key={app.id} className={activeApp === app.id ? "sn-row active" : "sn-row"} type="button" onClick={() => onApp(app.id)}>
                    <PartnerMark id={app.id} />
                    <span className="label">{app.name}</span>
                  </button>
                ))}
                {GOOGLE_APPS.filter((app) => !q || app.name.toLowerCase().includes(q)).map((app) => (
                  <button key={app.id} className={activeApp === app.id ? "sn-row active" : "sn-row"} type="button" onClick={() => onApp(app.id)}>
                    <AppMark id={app.id} />
                    <span className="label">{app.name}</span>
                  </button>
                ))}
                {(!q || "outlook".includes(q)) && (
                  <button className={activeApp === "outlook" ? "sn-row active" : "sn-row"} type="button" onClick={() => onApp("outlook")}>
                    <img className="g-mark" src="./brand/outlook.png" alt="" />
                    <span className="label">Outlook</span>
                  </button>
                )}
                {(!q || "conectar aplicaciones".includes(q)) && (
                  <button className="sn-row" type="button" onClick={onDirectory}><span className="sn-hash"><IconPlus size={13} /></span><span className="label">Conectar aplicaciones</span></button>
                )}
              </SideCollapse>
            </div>
          )}
        </>
      )}

      {rail === "dms" && (
        <>
          <div className="sn-block">
            <SideSectionHeader
              id="__dms"
              title="Mensajes directos"
              open={!collapsedSections.__dms}
              onToggle={() => onToggleSection("__dms")}
              actions={<button className="sn-icon" type="button" title="Nuevo mensaje" onClick={onNewDm}><IconPlus size={14} /></button>}
            />
            <SideCollapse open={!collapsedSections.__dms}>
              {dms.filter(visible).map(row)}
            </SideCollapse>
          </div>
          <div className="sn-block">
            <SideSectionHeader id="__team" title="Equipo" open={!collapsedSections.__team} onToggle={() => onToggleSection("__team")} />
            <SideCollapse open={!collapsedSections.__team}>
              {state.users.filter((user) => user.id !== me.id && user.name.toLowerCase().includes(q)).map((user) => (
                <button key={user.id} className="sn-row" type="button" onClick={() => onPerson(user.id)}>
                  <Avatar user={user} small />
                  <span className="label">{user.statusEmoji ? `${user.statusEmoji} ` : ""}{user.name}</span>
                  <span className={`presence-dot ${user.presence}`} />
                </button>
              ))}
            </SideCollapse>
          </div>
        </>
      )}
    </div>
  );
}

export function SideChoices<T extends string>({ title, value, options, onChange }: { title: string; value: T; options: [T, string][]; onChange: (value: T) => void }) {
  return (
    <div className="sidebar-scroll sn-scroll">
      <div className="sn-block">
        <div className="sn-section-head static"><span className="sn-section-title">{title}</span></div>
        {options.map(([id, label]) => (
          <button key={id} className={value === id ? "sn-row active" : "sn-row"} type="button" onClick={() => onChange(id)}>
            <span className="label">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Actividad + Archivos + Más tarde como subsecciones de Bandeja. */
export function InboxSidebar(props: {
  tab: InboxTab;
  onTab: (tab: InboxTab) => void;
  activityFilter: ActivityFilter;
  onActivityFilter: (value: ActivityFilter) => void;
  filesFilter: FilesFilter;
  onFilesFilter: (value: FilesFilter) => void;
  laterFilter: LaterFilter;
  onLaterFilter: (value: LaterFilter) => void;
  activityCount: number;
  savedCount: number;
  dueCount: number;
}) {
  const tabs: { id: InboxTab; label: string; icon: ReactNode; hint?: string }[] = [
    { id: "activity", label: "Actividad", icon: <IconBell size={13} />, hint: props.activityCount ? String(props.activityCount) : undefined },
    { id: "files", label: "Archivos", icon: <IconFiles size={13} /> },
    { id: "later", label: "Más tarde", icon: <IconLater size={13} />, hint: props.dueCount ? String(props.dueCount) : props.savedCount ? String(props.savedCount) : undefined },
  ];

  const filters =
    props.tab === "activity"
      ? ([
          ["all", "Todo"],
          ["mentions", "Menciones"],
          ["threads", "Hilos"],
          ["reactions", "Reacciones"],
        ] as [ActivityFilter, string][])
      : props.tab === "files"
        ? ([
            ["all", "Todos"],
            ["images", "Imágenes"],
            ["docs", "Documentos"],
            ["other", "Otros"],
          ] as [FilesFilter, string][])
        : ([
            ["saved", `Guardados${props.savedCount ? ` · ${props.savedCount}` : ""}`],
            ["reminders", `Recordatorios${props.dueCount ? ` · ${props.dueCount}` : ""}`],
            ["done", "Completados"],
          ] as [LaterFilter, string][]);

  return (
    <div className="sidebar-scroll sn-scroll">
      <div className="sn-block">
        <div className="sn-section-head static"><span className="sn-section-title">Bandeja</span></div>
        {tabs.map((item) => (
          <button
            key={item.id}
            className={props.tab === item.id ? "sn-row active" : "sn-row"}
            type="button"
            onClick={() => props.onTab(item.id)}
          >
            <span className="sn-hash" aria-hidden>{item.icon}</span>
            <span className="label">{item.label}</span>
            {item.hint ? <span className="count">{item.hint}</span> : null}
          </button>
        ))}
      </div>
      <div className="sn-block">
        <div className="sn-section-head static">
          <span className="sn-section-title">
            {props.tab === "activity" ? "Filtro de actividad" : props.tab === "files" ? "Tipo de archivo" : "Seguimiento"}
          </span>
        </div>
        {filters.map(([id, label]) => (
          <button
            key={id}
            className={
              (props.tab === "activity" && props.activityFilter === id)
              || (props.tab === "files" && props.filesFilter === id)
              || (props.tab === "later" && props.laterFilter === id)
                ? "sn-row active"
                : "sn-row"
            }
            type="button"
            onClick={() => {
              if (props.tab === "activity") props.onActivityFilter(id as ActivityFilter);
              else if (props.tab === "files") props.onFilesFilter(id as FilesFilter);
              else props.onLaterFilter(id as LaterFilter);
            }}
          >
            <span className="label">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function StaticList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="sidebar-scroll sn-scroll">
      <div className="sn-block">
        <div className="sn-section-head static"><span className="sn-section-title">{title}</span></div>
        {items.map((item, index) => (
          <button key={item} className={index === 0 ? "sn-row active" : "sn-row"} type="button"><span className="label">{item}</span></button>
        ))}
      </div>
    </div>
  );
}

export function SidebarChrome(props: {
  spaceName: string;
  collapsed: boolean;
  width: number;
  filter: string;
  onFilter: (value: string) => void;
  onToggleSpace: () => void;
  onToggleCollapse: () => void;
  onCompose: () => void;
  onResize: (width: number) => void;
  children: ReactNode;
}) {
  const dragging = useRef(false);
  const [dragW, setDragW] = useState<number | null>(null);
  const width = dragW ?? props.width;

  useEffect(() => {
    const onMove = (event: MouseEvent) => {
      if (!dragging.current) return;
      const rail = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--rail-w")) || 72;
      const next = Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, event.clientX - rail));
      setDragW(next);
    };
    const onUp = () => {
      if (!dragging.current) return;
      dragging.current = false;
      document.body.classList.remove("sn-resizing");
      setDragW((curr) => {
        if (curr != null) props.onResize(curr);
        return null;
      });
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [props.onResize]);

  if (props.collapsed) return null;

  return (
    <aside
      className="sidebar sn-shell"
      style={{ ["--sidebar-w" as string]: `${width}px`, width }}
    >
      <div className="sn-workspace-bar">
        <button className="workspace" type="button" onClick={props.onToggleSpace}>
          <span className="name">{props.spaceName}</span>
          <span className="caret" aria-hidden><IconChevronDown size={14} /></span>
        </button>
        <button className="sn-compose-btn" type="button" title="Nuevo mensaje" onClick={props.onCompose} aria-label="Nuevo mensaje">
          <IconCompose size={16} />
        </button>
        <button
          className="sn-collapse-btn"
          type="button"
          title="Ocultar barra lateral"
          aria-label="Ocultar barra lateral"
          onClick={props.onToggleCollapse}
        >
          <IconChevronLeft size={16} />
        </button>
      </div>
      {props.filter.trim() ? (
        <div className="filter-box sn-filter">
          <input value={props.filter} onChange={(e) => props.onFilter(e.target.value)} placeholder="Filtrar…" aria-label="Filtrar barra lateral" />
        </div>
      ) : null}
      {props.children}
      <div
        className="sn-resize"
        role="separator"
        aria-orientation="vertical"
        aria-label="Redimensionar barra lateral"
        onMouseDown={(event) => {
          event.preventDefault();
          dragging.current = true;
          document.body.classList.add("sn-resizing");
        }}
      />
    </aside>
  );
}

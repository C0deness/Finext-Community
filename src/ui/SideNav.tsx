import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Channel, CommunityState, Rail, User, WorkspaceAppId } from "../types";
import { AppMark, GOOGLE_APPS } from "./GoogleWorkspace";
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
  return (
    <span className={small ? "avatar-sm" : "avatar"} style={{ background: user.color }} aria-hidden>
      <span className="avatar-initials">{letters}</span>
      <i className={`presence ${user.presence}`} />
    </span>
  );
}

export function Chevron({ open }: { open: boolean }) {
  return (
    <svg className={open ? "sn-chevron open" : "sn-chevron"} viewBox="0 0 20 20" aria-hidden>
      <path d="M7.5 5.5 12 10l-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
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
  onSplit: (id: string) => void;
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
        if (event.ctrlKey && event.altKey) props.onSplit(channel.id);
        else if (event.ctrlKey) props.onWindow(channel.id);
        else props.onOpen(channel.id);
      }}
      onContextMenu={(event) => { event.preventDefault(); props.onMenu(channel.id, event.clientX, event.clientY); }}
    >
      {channel.kind === "channel" ? (
        <span className={channel.private ? "sn-lock" : "sn-hash"} aria-hidden>{channel.private ? "🔒" : "#"}</span>
      ) : other ? (
        <Avatar user={other} small />
      ) : (
        <span className="sn-hash">@</span>
      )}
      <span className="label">{label}</span>
      {channel.starredBy.includes(me.id) && <span className="star" title="Destacado">★</span>}
      {count > 0 && !active && <span className="count">{count > 99 ? "99+" : count}</span>}
      <span
        className="sn-row-more"
        role="presentation"
        onClick={(event) => { event.stopPropagation(); props.onMenu(channel.id, event.clientX, event.clientY); }}
      >
        ⋯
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
  onSplit: (id: string) => void;
  onWindow: (id: string) => void;
};

export function SideNavList(props: NavProps) {
  const { rail, state, me, activeId, filter, onOpen, onPerson, onCreate, onBrowse, onNewDm, activeApp, onApp, onDirectory, notifyMap, sections, collapsedSections, onToggleSection, onMenu, onSplit, onWindow } = props;
  const q = filter.trim().toLowerCase();
  const mine = state.channels.filter((channel) => channel.memberIds.includes(me.id));
  const match = (channel: Channel) => titleOf(channel, state.users, me.id).toLowerCase().includes(q) || channel.name.toLowerCase().includes(q);
  const placed = new Set(sections.flatMap((section) => section.channelIds));
  const visible = (channel: Channel) => notifyMap[channel.id] !== "mute" || channel.id === activeId;
  const starred = mine.filter((channel) => channel.starredBy.includes(me.id) && match(channel) && visible(channel));
  const channels = mine.filter((channel) => channel.kind === "channel" && match(channel) && visible(channel) && !placed.has(channel.id));
  const dms = mine.filter((channel) => channel.kind !== "channel" && match(channel));
  const row = (channel: Channel) => (
    <ChannelRow key={channel.id} channel={channel} state={state} me={me} active={channel.id === activeId} onOpen={onOpen} onMenu={onMenu} onSplit={onSplit} onWindow={onWindow} />
  );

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
          {sections.map((section) => {
            const items = section.channelIds
              .map((id) => mine.find((channel) => channel.id === id))
              .filter((channel): channel is Channel => Boolean(channel && match(channel) && visible(channel)));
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
                    <svg viewBox="0 0 20 20" aria-hidden><path d="M9 15a6 6 0 1 1 0-12 6 6 0 0 1 0 12zm7 2-3.2-3.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
                  </button>
                  <button className="sn-icon" type="button" title="Crear canal" onClick={onCreate}>
                    <svg viewBox="0 0 20 20" aria-hidden><path d="M10 4v12M4 10h12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                  </button>
                </>
              }
            />
            <SideCollapse open={!collapsedSections.__channels}>
              {channels.map(row)}
              <button className="sn-row sn-add" type="button" onClick={onBrowse}>
                <span className="sn-hash">＋</span>
                <span className="label">Añadir canales</span>
              </button>
            </SideCollapse>
          </div>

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
                  <button className="sn-row" type="button" onClick={onDirectory}><span className="sn-hash">＋</span><span className="label">Conectar aplicaciones</span></button>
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
              actions={<button className="sn-icon" type="button" title="Nuevo mensaje" onClick={onNewDm}><svg viewBox="0 0 20 20" aria-hidden><path d="M10 4v12M4 10h12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>}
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
          <span className="caret" aria-hidden>▾</span>
        </button>
        <button className="sn-compose-btn" type="button" title="Nuevo mensaje" onClick={props.onCompose} aria-label="Nuevo mensaje">
          <svg viewBox="0 0 20 20" aria-hidden>
            <path d="M4 15.5 5.2 11l8.6-8.6a1.5 1.5 0 0 1 2.1 2.1L7.3 13.1 4 15.5z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M12.2 4.2 15.8 7.8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
        <button
          className="sn-collapse-btn"
          type="button"
          title="Ocultar barra lateral"
          aria-label="Ocultar barra lateral"
          onClick={props.onToggleCollapse}
        >
          <svg viewBox="0 0 20 20" aria-hidden>
            <path d="M7 4h9v12H7M4 4v12M13.5 7.5 10 10l3.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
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

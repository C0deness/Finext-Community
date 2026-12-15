import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useCommunity } from "./net";
import { formatDay, formatTime, initials, renderRich, sameDay, stripSignMarker } from "./text";
import { resolveSignDocFromMessage, SignRequestCard } from "./ui/SignRequestCard";
import type { Attachment, Channel, CommunityState, GoogleAppId, InboxTab, Message, MoreView, Profile, Rail, SignDocument, User, WorkspaceAppId } from "./types";
import { ChannelMenu, type NotifyMode, type SideSection } from "./ui/ChannelMenu";
import { ChannelBrowser, ConversationEditor } from "./ui/ChannelBrowser";
import { Attachments, Composer, EMOJIS } from "./ui/Composer";
import { FilePreviewModal } from "./ui/FilePreview";
import { FileThumb } from "./ui/FileThumb";
import { AppMark, GOOGLE_APPS, GoogleSurface, GoogleUnfurls, useGoogle } from "./ui/GoogleWorkspace";
import { OutlookSurface } from "./ui/OutlookWorkspace";
import { isPartnerApp, PartnerSurface } from "./ui/PartnerApps";
import { Huddle } from "./ui/Huddle";
import { VoiceChannelView } from "./ui/VoiceChannelView";
import { canSeeApprovals, canSeeIncidents } from "./access";
import {
  IconAbsence,
  IconAdmin,
  IconAnnounce,
  IconApprove,
  IconAt,
  IconBell,
  IconBook,
  IconBug,
  IconCake,
  IconCanvas,
  IconCheck,
  IconClip,
  IconClock,
  IconClose,
  IconCompose,
  IconDirectory,
  IconDm,
  IconExpandSidebar,
  IconGraduate,
  IconHash,
  IconHelp,
  IconHome,
  IconLabels,
  IconList,
  IconLock,
  IconMore,
  IconPeople,
  IconPlus,
  IconPoll,
  IconPrefs,
  IconReply,
  IconRocket,
  IconSearch,
  IconSidebar,
  IconSign,
  IconSmile,
  IconSplit,
  IconStar,
  IconStarFilled,
  IconTarget,
  IconTasks,
  IconTheme,
  IconToday,
  IconVault,
  IconVideo,
  IconWorkflow,
} from "./ui/icons";
import { PrefsPanel, type NotifyDefaults } from "./ui/PrefsPanel";
import { CanvasesPanel, FlowDialog, TaskDetail, TaskModal, TasksBoard } from "./ui/Productivity";
import { ActivityPanel, collectActivity, FilesPanel, LaterPanel, mentionsMe, type ActivityFilter, type FilesFilter, type LaterFilter } from "./ui/RailPanels";
import { AdminPanel, ClipsPanel, ListsPanel, WorkflowsPanel } from "./ui/SlackProducts";
import {
  AbsencesPanel,
  AccessAdminBlock,
  AnnouncementsPanel,
  ApprovalsPanel,
  BirthdaysPanel,
  DirectoryPanel,
  IncidentsPanel,
  KnowledgePanel,
  OkrsPanel,
  ReleasesPanel,
} from "./ui/TeamModules";
import { DailyDashboard } from "./ui/DailyDashboard";
import { VaultPanel } from "./ui/VaultPanel";
import { LearningResourcesPanel, LearningSidebar } from "./ui/LearningResources";
import { SignPanel } from "./ui/SignPanel";
import { AttendanceModals, FICHAJES_CHANNEL_ID, resolveHoursTarget, type AttendanceModal } from "./ui/AttendanceModals";
import { LoginParticles } from "./ui/LoginParticles";
import { parsePollCommand, PollCard, PollModal } from "./ui/PollCard";
import { SearchPanel } from "./ui/SearchPanel";
import {
  InboxSidebar,
  loadSidebarCollapsed,
  loadSidebarWidth,
  SidebarChrome,
  SideNavList,
  SIDEBAR_COLLAPSE_KEY,
  SIDEBAR_W_KEY,
  StaticList,
} from "./ui/SideNav";
import { TopBar } from "./ui/TopBar";
import { buildOrgSections, ORG_SECTION_FLAG, ORG_SECTION_KEY } from "./org";

const PROFILE_KEY = "finext-community-profile-auth";
const DRAFT_KEY = "finext-community-drafts";
const PREF_KEY = "finext-community-prefs";
const NOTIFY_KEY = "finext-community-channel-notify";
const NOTIFY_DEFAULTS_KEY = "finext-community-notify-defaults";
const SECTION_KEY = ORG_SECTION_KEY;
const COLLAPSE_KEY = "finext-community-section-collapse";

type Prefs = { compact: boolean; notify: boolean; labels: boolean };

function loadProfile(): Profile | null {
  try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || "null"); } catch { return null; }
}
function loadDrafts(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}"); } catch { return {}; }
}
function loadPrefs(): Prefs {
  try { return { compact: false, notify: true, labels: true, ...JSON.parse(localStorage.getItem(PREF_KEY) || "{}") }; } catch { return { compact: false, notify: true, labels: true }; }
}

export function App() {
  const [profile, setProfile] = useState<Profile | null>(loadProfile);
  if (!profile) {
    return <Welcome onReady={(next) => { localStorage.setItem(PROFILE_KEY, JSON.stringify(next)); setProfile(next); }} />;
  }
  return <Workspace profile={profile} onProfile={(next) => { localStorage.setItem(PROFILE_KEY, JSON.stringify(next)); setProfile(next); }} onSignOut={() => { localStorage.removeItem(PROFILE_KEY); setProfile(null); }} />;
}

function Welcome({ onReady }: { onReady: (profile: Profile) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="welcome">
      <div className="welcome-fade" aria-hidden />
      <LoginParticles />
      <div className="welcome-shell">
        <img
          className="welcome-logo"
          src="./brand/finext-community-logo.png"
          alt="finext Community"
          width={340}
        />
        <form
          className="welcome-card"
          onSubmit={(e) => {
            e.preventDefault();
            if (!email.trim() || !password || busy) return;
            setBusy(true);
            setError("");
            void window.finext?.login(email.trim(), password).then((result) => {
              setBusy(false);
              if (result?.error || !result?.user) {
                setError(result?.error || "No se pudo iniciar sesión.");
                return;
              }
              onReady({
                id: result.user.id,
                name: result.user.name,
                title: result.user.title,
                color: result.user.color,
                email: result.user.email,
              });
            }).catch((err) => {
              setBusy(false);
              setError(err instanceof Error ? err.message : "No se pudo iniciar sesión.");
            });
          }}
        >
          <p className="welcome-lead">Inicia sesión con tu correo y contraseña de Finext. Solo entra el equipo corporativo.</p>
          <label className="field">
            Correo
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus placeholder="tu@finextgp.es" autoComplete="username" />
          </label>
          <label className="field">
            Contraseña
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Tu contraseña Finext" autoComplete="current-password" />
          </label>
          {error && <p className="g-error">{error}</p>}
          <button className="welcome-submit" type="submit" disabled={busy || !email.trim() || !password}>
            {busy ? "Comprobando…" : "Iniciar sesión"}
          </button>
        </form>
      </div>
    </div>
  );
}

function Workspace({ profile, onProfile, onSignOut }: { profile: Profile; onProfile: (profile: Profile) => void; onSignOut: () => void }) {
  const { state, rooms, status, send, onEvent, hubUrl, reconnectHub } = useCommunity(profile);
  const [rail, setRail] = useState<Rail>("home");
  const [homeSurface, setHomeSurface] = useState<"dashboard" | "chat">(() => {
    try {
      const params = new URLSearchParams(location.hash.replace(/^#/, ""));
      return params.get("channel") ? "chat" : "dashboard";
    } catch {
      return "dashboard";
    }
  });
  const [more, setMore] = useState<MoreView>("today");
  const [learnDept, setLearnDept] = useState<string | "all">("all");
  const [moreOpen, setMoreOpen] = useState(false);
  const [createMenu, setCreateMenu] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [flowOpen, setFlowOpen] = useState(false);
  const createRoot = useRef<HTMLDivElement>(null);
  const createPopRef = useRef<HTMLDivElement>(null);
  const moreBtnRef = useRef<HTMLButtonElement>(null);
  const plusBtnRef = useRef<HTMLButtonElement>(null);
  const morePopRef = useRef<HTMLDivElement>(null);
  const [createPopStyle, setCreatePopStyle] = useState<CSSProperties>({});
  const [morePopStyle, setMorePopStyle] = useState<CSSProperties>({});
  const [channelId, setChannelId] = useState(() => new URLSearchParams(location.hash.replace(/^#/, "")).get("channel") || "c-general");
  const [splitId, setSplitId] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [toast, setToast] = useState("");
  const [detailsFocus, setDetailsFocus] = useState<"topic" | "members">("topic");
  const [notifyMap, setNotifyMap] = useState<Record<string, NotifyMode>>(() => {
    try { return JSON.parse(localStorage.getItem(NOTIFY_KEY) || "{}"); } catch { return {}; }
  });
  const [sections, setSections] = useState<SideSection[]>(() => {
    try {
      const raw = localStorage.getItem(SECTION_KEY) || localStorage.getItem("finext-community-sections") || "[]";
      return JSON.parse(raw);
    } catch { return []; }
  });
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem(COLLAPSE_KEY) || "{}"); } catch { return {}; }
  });
  const [sidebarWidth, setSidebarWidth] = useState(loadSidebarWidth);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(loadSidebarCollapsed);
  const [notifyDefaults, setNotifyDefaults] = useState<NotifyDefaults>(() => {
    try { return { desktop: true, mentionsOnly: false, dnd: false, ...JSON.parse(localStorage.getItem(NOTIFY_DEFAULTS_KEY) || "{}") }; }
    catch { return { desktop: true, mentionsOnly: false, dnd: false }; }
  });
  const [browseOpen, setBrowseOpen] = useState(false);
  const [editor, setEditor] = useState<{ channelId: string; mode: "rename" | "info" } | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [splitPickOpen, setSplitPickOpen] = useState(false);
  const [focusSignId, setFocusSignId] = useState<string | null>(null);
  const [dmOpen, setDmOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [attendanceModal, setAttendanceModal] = useState<AttendanceModal | null>(null);
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [inHuddle, setInHuddle] = useState(false);
  const [voiceMic, setVoiceMic] = useState(true);
  const [dividers, setDividers] = useState<Record<string, number>>({});
  const [jumpId, setJumpId] = useState<string | null>(() => new URLSearchParams(location.hash.replace(/^#/, "")).get("msg"));
  const [inboxTab, setInboxTab] = useState<InboxTab>("activity");
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>("all");
  const [filesFilter, setFilesFilter] = useState<FilesFilter>("all");
  const [laterFilter, setLaterFilter] = useState<LaterFilter>("saved");
  const [drafts, setDrafts] = useState(loadDrafts);
  const [prefs, setPrefs] = useState(loadPrefs);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const [typing, setTyping] = useState<Record<string, { userId: string; at: number }>>({});
  const [pendingChat, setPendingChat] = useState<string | null>(null);
  const [googleView, setGoogleView] = useState<WorkspaceAppId | "directory" | null>(null);
  const [spaceOpen, setSpaceOpen] = useState(false);
  const [workspaceDialog, setWorkspaceDialog] = useState<{ mode: "create" | "rename"; name: string } | null>(null);
  const [person, setPerson] = useState<User | null>(null);
  const google = useGoogle(profile.id, prefs.notify);
  const seen = useRef<string | null>(null);
  const holdUnread = useRef<string | null>(null);
  const fired = useRef(new Set<string>());
  const sidebarBeforeEmbed = useRef<boolean | null>(null);
  const me = state?.users.find((user) => user.id === profile.id) ?? null;

  useLayoutEffect(() => {
    if (!createMenu || !plusBtnRef.current) return;
    const place = () => {
      const rect = plusBtnRef.current!.getBoundingClientRect();
      const width = 340;
      const left = Math.min(window.innerWidth - width - 12, Math.max(8, rect.right + 10));
      const maxHeight = Math.min(520, window.innerHeight - 24);
      let bottom = window.innerHeight - rect.bottom;
      if (bottom + maxHeight > window.innerHeight - 12) bottom = 12;
      setCreatePopStyle({ position: "fixed", left, bottom, width, maxHeight, zIndex: 80 });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [createMenu]);

  useLayoutEffect(() => {
    if (!moreOpen || !moreBtnRef.current) return;
    const place = () => {
      const rect = moreBtnRef.current!.getBoundingClientRect();
      const width = 260;
      const left = Math.min(window.innerWidth - width - 12, Math.max(8, rect.right + 10));
      const maxHeight = Math.min(560, window.innerHeight - 24);
      let bottom = window.innerHeight - rect.bottom;
      if (bottom + 120 > window.innerHeight) bottom = 12;
      setMorePopStyle({ position: "fixed", left, bottom, width, maxHeight, zIndex: 80 });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [moreOpen]);

  useEffect(() => {
    if (!createMenu && !moreOpen) return;
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (createRoot.current?.contains(target)) return;
      if (createPopRef.current?.contains(target)) return;
      if (plusBtnRef.current?.contains(target)) return;
      if (moreBtnRef.current?.contains(target)) return;
      if (morePopRef.current?.contains(target)) return;
      setCreateMenu(false);
      setMoreOpen(false);
    };
    const timer = window.setTimeout(() => window.addEventListener("mousedown", close), 0);
    return () => { window.clearTimeout(timer); window.removeEventListener("mousedown", close); };
  }, [createMenu, moreOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === "k") { event.preventDefault(); setSearchOpen(true); }
      if ((event.ctrlKey || event.metaKey) && key === "/") { event.preventDefault(); setHelpOpen(true); }
      if ((event.ctrlKey || event.metaKey) && key === "n" && !event.shiftKey) {
        const tag = (event.target as HTMLElement | null)?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA") { event.preventDefault(); setCreateMenu(false); setDmOpen(true); setGoogleView(null); }
      }
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && key === "d") {
        event.preventDefault();
        setSidebarCollapsed((curr) => {
          const next = !curr;
          localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? "1" : "0");
          return next;
        });
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
        setThreadId(null);
        setDetails(false);
        setMoreOpen(false);
        setCreateMenu(false);
        setPollOpen(false);
        setHelpOpen(false);
        setSpaceOpen(false);
        setPerson(null);
        setMenu(null);
        setSplitPickOpen(false);
        setSplitId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const apply = () => {
      const params = new URLSearchParams(location.hash.replace(/^#/, ""));
      const next = params.get("channel");
      const msg = params.get("msg");
      if (next) {
        holdUnread.current = null;
        setChannelId(next);
        setGoogleView(null);
        setThreadId(null);
      }
      if (msg) setJumpId(msg);
    };
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, []);

  useEffect(() => onEvent((event) => {
    if (event.type !== "typing") return;
    setTyping((curr) => ({ ...curr, [event.channelId]: { userId: event.userId, at: Date.now() } }));
  }), [onEvent]);

  useEffect(() => {
    if (!state?.channels?.length) return;
    const org = buildOrgSections(state.channels);
    if (!org.length) return;
    const forced = localStorage.getItem(ORG_SECTION_FLAG) !== "1";
    setSections((curr) => {
      const hasOrg = curr.some((section) => section.id.startsWith("sec-area-"));
      if (!forced && hasOrg) {
        // Mantener secciones org y rellenar ids nuevos sin borrar custom.
        const byId = new Map(curr.map((section) => [section.id, section]));
        const merged = org.map((section) => {
          const prev = byId.get(section.id);
          return prev
            ? { ...prev, channelIds: [...new Set([...section.channelIds, ...prev.channelIds])] }
            : section;
        });
        const extras = curr.filter((section) => !section.id.startsWith("sec-area-"));
        const next = [...merged, ...extras];
        localStorage.setItem(SECTION_KEY, JSON.stringify(next));
        return next;
      }
      const extras = curr.filter((section) => !section.id.startsWith("sec-area-") && !org.some((item) => item.name === section.name));
      const next = [...org, ...extras];
      localStorage.setItem(SECTION_KEY, JSON.stringify(next));
      localStorage.setItem(ORG_SECTION_FLAG, "1");
      return next;
    });
  }, [state?.channels, state?.activeWorkspaceId]);

  useEffect(() => {
    if (!state || !me) return;
    const latest = [...state.messages].sort((a, b) => b.createdAt - a.createdAt)[0];
    if (!latest) return;
    const channel = state.channels.find((item) => item.id === latest.channelId);
    const mode = notifyMap[latest.channelId] || "all";
    const mentioned = mentionsMe(latest.text, me);
    const isDm = channel?.kind === "dm" || channel?.kind === "group";
    const allowDesktop = notifyDefaults.desktop && !notifyDefaults.dnd;
    const allowByDefault = !notifyDefaults.mentionsOnly || mentioned || isDm;
    if (seen.current && latest.id !== seen.current && latest.userId !== me.id && allowDesktop && allowByDefault && mode !== "mute" && (mode === "all" || mentioned || isDm)) {
      const visible = latest.channelId === channelId && document.hasFocus() && !latest.parentId;
      if (!visible) {
        const author = state.users.find((user) => user.id === latest.userId);
        window.finext?.notify(mentioned ? `${author?.name || "Finext"} te ha mencionado` : (author?.name || "Finext Community"), latest.text || "Nuevo archivo");
      }
    }
    seen.current = latest.id;
  }, [state, channelId, me, notifyDefaults, notifyMap]);

  useEffect(() => {
    if (!state || !me) return;
    const timer = window.setInterval(() => {
      for (const reminder of state.reminders) {
        if (reminder.userId !== me.id) continue;
        if (reminder.done || reminder.at > Date.now()) {
          fired.current.delete(reminder.id);
          continue;
        }
        if (fired.current.has(reminder.id)) continue;
        fired.current.add(reminder.id);
        if (notifyDefaults.desktop && !notifyDefaults.dnd) window.finext?.notify("Recordatorio", reminder.text);
        setLaterFilter("reminders");
        setInboxTab("later");
        setRail("inbox");
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [state, me, notifyDefaults]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const meta = event.ctrlKey || event.metaKey;
      const tag = (event.target as HTMLElement | null)?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || (event.target as HTMLElement | null)?.isContentEditable;
      if (event.key === "Escape") {
        setSearchOpen(false);
        setBrowseOpen(false);
        setEditor(null);
        setMenu(null);
        setCreateMenu(false);
        setMoreOpen(false);
        setDetails(false);
        setThreadId(null);
        return;
      }
      if (!meta || typing) return;
      if (event.key.toLowerCase() === "k" && !event.shiftKey) {
        event.preventDefault();
        setSearchOpen(true);
        setQuery("");
      }
      if (event.key.toLowerCase() === "k" && event.shiftKey) {
        event.preventDefault();
        setDmOpen(true);
      }
      if (event.key.toLowerCase() === "a" && event.shiftKey) {
        event.preventDefault();
        setInboxTab("activity");
        setRail("inbox");
        setGoogleView(null);
      }
      if (event.key.toLowerCase() === "l" && event.shiftKey) {
        event.preventDefault();
        setBrowseOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (channelId && holdUnread.current !== channelId) send({ type: "op", op: { type: "read.mark", channelId } });
  }, [channelId, state?.messages.length, send]);

  useEffect(() => {
    if (!pendingChat || !state?.channels.some((channel) => channel.id === pendingChat)) return;
    setChannelId(pendingChat);
    setRail("dms");
    setThreadId(null);
    setPendingChat(null);
  }, [pendingChat, state]);

  useEffect(() => {
    const inChat = (rail === "home" || rail === "dms") && !googleView;
    if (!inChat && splitId) setSplitId(null);
  }, [rail, googleView, splitId]);

  const saveDraft = (id: string, value: string) => {
    setDrafts((curr) => {
      const next = { ...curr, [id]: value };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
      return next;
    });
  };
  const savePrefs = (next: Prefs) => {
    setPrefs(next);
    localStorage.setItem(PREF_KEY, JSON.stringify(next));
  };

  if (!state || !me) {
    return <div className="empty"><h2>Conectando con Finext Community…</h2><p>{status === "on" ? "Cargando el espacio." : "Buscando el servidor local."}</p></div>;
  }

  const workspaces = state.workspaces || [];
  const spaceName = workspaces.find((item) => item.id === state.activeWorkspaceId)?.name || "Finext";
  const channel = state.channels.find((item) => item.id === channelId && item.memberIds.includes(me.id))
    ?? state.channels.find((item) => item.memberIds.includes(me.id));
  const visibleChannels = state.channels.filter((item) => item.memberIds.includes(me.id));
  const huddleIds = rooms[channel?.id ?? ""] ?? [];
  const typingHit = typing[channel?.id ?? ""];
  const typingName = typingHit && Date.now() - typingHit.at < 2500
    ? state.users.find((user) => user.id === typingHit.userId)?.name
    : "";
  const activityItems = collectActivity(state, me);
  const activityCount = activityItems.filter((item) => item.at > (state.reads[`${me.id}:activity`] ?? 0)).length;
  const dueCount = state.reminders.filter((item) => item.userId === me.id && !item.done && item.at <= Date.now()).length;
  const savedCount = state.saved.filter((item) => item.userId === me.id).length;
  const showDashboard = rail === "home" && homeSurface === "dashboard" && !googleView;
  const showChat = ((rail === "home" && homeSurface === "chat") || rail === "dms") && !googleView;
  const split = splitId && splitId !== channel?.id
    ? state.channels.find((item) => item.id === splitId && item.memberIds.includes(me.id))
    : undefined;
  const columns = sidebarCollapsed
    ? ["var(--rail-w)", "minmax(0,1fr)"]
    : ["var(--rail-w)", `${sidebarWidth}px`, "minmax(0,1fr)"];
  if (showChat && split) columns.push("minmax(0,1fr)");
  if (showChat && threadId) columns.push("var(--thread-w)");
  if (showChat && details) columns.push("320px");

  const toggleSidebar = () => {
    setSidebarCollapsed((curr) => {
      const next = !curr;
      localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? "1" : "0");
      sidebarBeforeEmbed.current = null;
      return next;
    });
    // El WebContentsView nativo no hereda el layout CSS: forzar recálculo tras el paint.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    });
  };
  const saveSidebarWidth = (width: number) => {
    setSidebarWidth(width);
    localStorage.setItem(SIDEBAR_W_KEY, String(width));
  };

  const maximizeForEmbed = () => {
    setDetails(false);
    setThreadId(null);
    setSidebarCollapsed((curr) => {
      if (sidebarBeforeEmbed.current == null) sidebarBeforeEmbed.current = curr;
      if (!curr) localStorage.setItem(SIDEBAR_COLLAPSE_KEY, "1");
      return true;
    });
  };

  const hideAllEmbeds = () => {
    void window.finext?.embed.hide("google");
    void window.finext?.embed.hide("outlook");
    void window.finext?.embed.hide("finext");
    void window.finext?.embed.hide("tucoxe");
    void window.finext?.embed.hide("trello");
    void window.finext?.embed.hide("drawio");
  };

  const restoreAfterEmbed = () => {
    hideAllEmbeds();
    if (sidebarBeforeEmbed.current == null) return;
    const prev = sidebarBeforeEmbed.current;
    sidebarBeforeEmbed.current = null;
    setSidebarCollapsed(prev);
    localStorage.setItem(SIDEBAR_COLLAPSE_KEY, prev ? "1" : "0");
  };

  const openInbox = (tab: InboxTab = "activity") => {
    setInboxTab(tab);
    setRail("inbox");
    setGoogleView(null);
    restoreAfterEmbed();
    if (tab === "activity") send({ type: "op", op: { type: "read.mark", channelId: "activity" } });
  };

  const openConnectedApp = (id: WorkspaceAppId | "directory") => {
    setGoogleView(id);
    setRail("home");
    if (id === "directory") {
      restoreAfterEmbed();
      setThreadId(null);
      setDetails(false);
      return;
    }
    maximizeForEmbed();
  };

  const joinVoice = (id: string) => {
    setVoiceMic(true);
    send({ type: "huddle.join", channelId: id });
    setInHuddle(true);
  };

  const leaveHuddle = (id = channelId) => {
    if (id) send({ type: "huddle.leave", channelId: id });
    setInHuddle(false);
    setVoiceMic(true);
  };

  const openChannel = (id: string, nextRail?: Rail) => {
    const next = state.channels.find((item) => item.id === id);
    if (inHuddle && channelId && channelId !== id) {
      leaveHuddle(channelId);
    }
    if (id === splitId) setSplitId(channelId && channelId !== id ? channelId : null);
    holdUnread.current = null;
    setDividers((curr) => ({ ...curr, [id]: state.reads[`${me.id}:${id}`] ?? 0 }));
    setChannelId(id);
    setGoogleView(null);
    restoreAfterEmbed();
    setThreadId(null);
    const kind = next?.kind;
    const targetRail = nextRail || (kind === "dm" || kind === "group" ? "dms" : "home");
    setRail(targetRail);
    if (targetRail === "home") setHomeSurface("chat");
    if (kind === "voice") {
      joinVoice(id);
      note(`Entraste a ${next?.displayName || next?.name || "canal de voz"}`);
    }
  };

  const openDashboard = () => {
    if (inHuddle && channelId) leaveHuddle(channelId);
    hideAllEmbeds();
    setGoogleView(null);
    restoreAfterEmbed();
    setThreadId(null);
    setDetails(false);
    setSplitPickOpen(false);
    setHomeSurface("dashboard");
    setRail("home");
    setMore("today");
  };

  const openInSplit = (id: string) => {
    if (!id || id === channel?.id) {
      setMenu(null);
      setSplitPickOpen(true);
      return;
    }
    setSplitId(id);
    setSplitPickOpen(false);
    setGoogleView(null);
    if (rail !== "home" && rail !== "dms") {
      setRail(channel?.kind === "dm" || channel?.kind === "group" ? "dms" : "home");
    }
    note("Vista dividida abierta");
    setMenu(null);
  };

  const closeSplit = () => {
    setSplitId(null);
    setSplitPickOpen(false);
    note("Vista dividida cerrada");
  };

  const openMoreView = (id: MoreView) => {
    hideAllEmbeds();
    setGoogleView(null);
    setSplitId(null);
    setSplitPickOpen(false);
    setThreadId(null);
    setDetails(false);
    setMore(id);
    setRail("more");
    setMoreOpen(false);
  };

  const openSignDocument = (docId: string) => {
    setFocusSignId(docId);
    openMoreView("sign");
    note("Abriendo documento para firmar");
  };

  const markUnread = (message: Message) => {
    holdUnread.current = message.channelId;
    send({ type: "op", op: { type: "read.mark", channelId: message.channelId, at: message.createdAt - 1 } });
    setDividers((curr) => ({ ...curr, [message.channelId]: message.createdAt - 1 }));
    note("Marcado como no leído");
  };

  const createPoll = (targetId: string, question: string, options: string[], anonymous = false) => {
    send({
      type: "op",
      op: {
        type: "poll.create",
        channelId: targetId,
        question,
        options,
        anonymous,
      },
    });
    note("Encuesta publicada");
  };

  const post = (targetId: string, text: string, attachments: Attachment[], parentId: string | null, scheduleAt?: number) => {
    const trimmed = text.trim();
    if (scheduleAt && Number.isFinite(scheduleAt) && scheduleAt > Date.now() + 5000) {
      send({
        type: "op",
        op: {
          type: "message.add",
          channelId: targetId,
          parentId,
          text,
          attachments,
          scheduleAt,
        },
      });
      note(`Mensaje programado · ${new Date(scheduleAt).toLocaleString("es-ES", { weekday: "short", hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" })}`);
      return;
    }
    if (/^\/(?:poll|encuesta)\b/i.test(trimmed)) {
      const parsed = parsePollCommand(trimmed);
      if (parsed) {
        createPoll(targetId, parsed.question, parsed.options, false);
        return;
      }
      setPollOpen(true);
      note("Completa la encuesta o usa /poll pregunta | A | B");
      return;
    }
    if (/^\/g(?:doc|sheet|meet|evento|tarea)\b/i.test(trimmed)) {
      void runGoogle(targetId, trimmed, parentId);
      return;
    }
    if (trimmed.startsWith("/topic ") && channel) {
      send({ type: "op", op: { type: "channel.update", id: targetId, topic: trimmed.slice(7) } });
      return;
    }
    if (trimmed.startsWith("/rename ") && channel) {
      send({ type: "op", op: { type: "channel.update", id: targetId, name: trimmed.slice(8).trim() } });
      note("Nombre actualizado");
      return;
    }
    if (trimmed.startsWith("/desc ") && channel) {
      send({ type: "op", op: { type: "channel.update", id: targetId, description: trimmed.slice(6) } });
      note("Descripción actualizada");
      return;
    }
    if (trimmed.startsWith("/status ")) {
      send({ type: "op", op: { type: "user.update", status: trimmed.slice(8) } });
      return;
    }
    if (/^\/firma(?:r|s)?\b/i.test(trimmed) || /^\/sign(?:now)?\b/i.test(trimmed)) {
      openMoreView("sign");
      note("Abriendo módulo de firmas");
      return;
    }
    if (/^\/entrar\b/i.test(trimmed)) {
      setAttendanceModal({ kind: "in" });
      return;
    }
    if (/^\/salir\b/i.test(trimmed)) {
      setAttendanceModal({ kind: "out" });
      return;
    }
    const hoursCmd = trimmed.match(/^\/horas(?:\s+(.+))?$/i);
    if (hoursCmd) {
      const resolved = resolveHoursTarget(state, me, hoursCmd[1]);
      if (resolved.error) {
        setAttendanceModal({ kind: "error", title: "Horas", message: resolved.error });
        return;
      }
      setAttendanceModal({ kind: "hours", target: resolved.target, adminView: resolved.adminView });
      return;
    }
    const remind = trimmed.match(/^\/remind\s+(\d+)\s*(m|h)\s+(.+)/i);
    if (remind) {
      const amount = Number(remind[1]) * (remind[2].toLowerCase() === "h" ? 3600000 : 60000);
      send({ type: "op", op: { type: "reminder.add", at: Date.now() + amount, text: remind[3], messageId: parentId } });
      return;
    }
    const invite = trimmed.match(/^\/invitar\s+(.+)/i);
    if (invite && channel) {
      const person = state.users.find((user) => user.name.toLowerCase() === invite[1].trim().toLowerCase());
      if (person) send({ type: "op", op: { type: "channel.invite", id: targetId, userId: person.id } });
      return;
    }
    let body = text;
    if (trimmed === "/shrug" || trimmed.startsWith("/shrug ")) body = `${trimmed.replace(/^\/shrug\s?/, "")} ¯\\_(ツ)_/¯`.trim();
    if (trimmed.startsWith("/me ")) body = `_${trimmed.slice(4)}_`;
    send({ type: "op", op: { type: "message.add", channelId: targetId, parentId, text: body, attachments } });
  };

  const runGoogle = async (targetId: string, trimmed: string, parentId: string | null) => {
    const publish = (body: string) => send({ type: "op", op: { type: "message.add", channelId: targetId, parentId, text: body, attachments: [] } });
    const fail = (error: unknown) => {
      window.finext?.notify("Google", typeof error === "string" ? error : "No se pudo completar la acción.");
    };
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const doc = trimmed.match(/^\/gdoc(?:\s+(.+))?$/i);
    const sheet = trimmed.match(/^\/gsheet(?:\s+(.+))?$/i);
    const meet = trimmed.match(/^\/gmeet(?:\s+(.+))?$/i);
    const event = trimmed.match(/^\/gevento(?:\s+(.+))?$/i);
    const task = trimmed.match(/^\/gtarea(?:\s+(.+))?$/i);
    if (doc || sheet) {
      const kind = doc ? "doc" : "sheet";
      const data = await google.call("drive.create", { kind, name: (doc?.[1] || sheet?.[1] || "").trim() || (kind === "doc" ? "Documento de Finext" : "Hoja de Finext") });
      if (typeof data.error === "string") { fail(data.error); openConnectedApp(kind === "doc" ? "docs" : "sheets"); return; }
      const file = data.file as { name: string; webViewLink: string };
      publish(`${kind === "doc" ? "Documento" : "Hoja de cálculo"}: ${file.name}\n${file.webViewLink}`);
      return;
    }
    if (meet || event) {
      const begin = new Date(Date.now() + (meet ? 0 : 60 * 60 * 1000));
      const finish = new Date(begin.getTime() + 60 * 60 * 1000);
      const data = await google.call("calendar.create", {
        summary: (meet?.[1] || event?.[1] || "Reunión Finext").trim(),
        start: begin.toISOString(),
        end: finish.toISOString(),
        meet: Boolean(meet),
        timeZone: zone,
      });
      if (typeof data.error === "string") { fail(data.error); openConnectedApp(meet ? "meet" : "calendar"); return; }
      const item = data.event as { title: string; meetLink: string; htmlLink: string };
      const link = item.meetLink || item.htmlLink;
      publish(`${meet ? "Google Meet" : "Google Calendar"}: ${item.title}${link ? `\n${link}` : ""}`);
      if (meet && item.meetLink) window.open(item.meetLink);
      return;
    }
    if (task) {
      const data = await google.call("tasks.add", { title: (task[1] || "Tarea").trim(), listId: "@default" });
      if (typeof data.error === "string") { fail(data.error); openConnectedApp("tasks"); return; }
      const item = data.task as { title: string };
      publish(`Tarea de Google: ${item.title}`);
    }
  };

  const shareInChannel = (text: string) => {
    if (!channel) return;
    send({ type: "op", op: { type: "message.add", channelId: channel.id, parentId: null, text, attachments: [] } });
    setGoogleView(null);
    restoreAfterEmbed();
  };

  const startMeet = async (target: Channel | undefined = channel) => {
    if (!target) return;
    note("Creando Meet…");
    const begin = new Date();
    const finish = new Date(begin.getTime() + 45 * 60 * 1000);
    const data = await google.call("calendar.create", {
      summary: `Reunión · ${titleOf(target, state.users, me.id)}`,
      start: begin.toISOString(),
      end: finish.toISOString(),
      meet: true,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    if (typeof data.error === "string") {
      const fallback = "https://meet.google.com/new";
      send({ type: "op", op: { type: "message.add", channelId: target.id, parentId: null, text: `Google Meet (enlace rápido)\n${fallback}`, attachments: [] } });
      window.open(fallback);
      note("Meet abierto (conecta avisos Google para enlaces de Calendar)");
      window.finext?.notify("Google Meet", data.error);
      return;
    }
    const item = data.event as { title: string; meetLink: string; htmlLink: string };
    const link = item.meetLink || item.htmlLink;
    send({ type: "op", op: { type: "message.add", channelId: target.id, parentId: null, text: `Google Meet: ${item.title}${link ? `\n${link}` : ""}`, attachments: [] } });
    if (item.meetLink) window.open(item.meetLink);
    note("Meet listo");
  };

  const note = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast((curr) => curr === text ? "" : curr), 2200);
  };
  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    note(label);
    setMenu(null);
  };
  const setMode = (id: string, mode: NotifyMode) => {
    setNotifyMap((curr) => {
      const next = { ...curr, [id]: mode };
      localStorage.setItem(NOTIFY_KEY, JSON.stringify(next));
      return next;
    });
    note(mode === "all" ? "Avisos de todas las publicaciones" : mode === "mentions" ? "Solo avisos de menciones" : "Canal silenciado y oculto");
    if (mode === "mute") setMenu(null);
  };
  const moveToSection = (id: string, sectionId: string) => {
    setSections((curr) => {
      const next = curr.map((section) => ({
        ...section,
        channelIds: section.id === sectionId ? [...new Set([...section.channelIds, id])] : section.channelIds.filter((item) => item !== id),
      }));
      localStorage.setItem(SECTION_KEY, JSON.stringify(next));
      return next;
    });
    note("Canal movido de sección");
    setMenu(null);
  };
  const createSection = (id: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setSections((curr) => {
      const cleaned = curr.map((section) => ({ ...section, channelIds: section.channelIds.filter((item) => item !== id) }));
      const next = [...cleaned, { id: `sec-${crypto.randomUUID()}`, name: clean, channelIds: [id] }];
      localStorage.setItem(SECTION_KEY, JSON.stringify(next));
      return next;
    });
    note(`Sección «${clean}» creada`);
    setMenu(null);
  };
  const renameSection = (sectionId: string) => {
    const current = sections.find((section) => section.id === sectionId);
    if (!current) return;
    const next = window.prompt("Nombre de la sección", current.name);
    if (next == null) return;
    const clean = next.trim();
    if (!clean) return;
    setSections((curr) => {
      const updated = curr.map((section) => (section.id === sectionId ? { ...section, name: clean } : section));
      localStorage.setItem(SECTION_KEY, JSON.stringify(updated));
      return updated;
    });
    note("Sección renombrada");
    setMenu(null);
  };
  const deleteSection = (sectionId: string) => {
    const current = sections.find((section) => section.id === sectionId);
    if (!current) return;
    if (!window.confirm(`¿Eliminar la sección «${current.name}»? Los canales no se borran.`)) return;
    setSections((curr) => {
      const updated = curr.filter((section) => section.id !== sectionId);
      localStorage.setItem(SECTION_KEY, JSON.stringify(updated));
      return updated;
    });
    note("Sección eliminada");
    setMenu(null);
  };
  const renameConversation = (target: Channel) => {
    setEditor({ channelId: target.id, mode: "rename" });
    setMenu(null);
  };
  const editConversationInfo = (target: Channel) => {
    setEditor({ channelId: target.id, mode: "info" });
    setMenu(null);
  };
  const saveNotifyDefaults = (next: NotifyDefaults) => {
    setNotifyDefaults(next);
    localStorage.setItem(NOTIFY_DEFAULTS_KEY, JSON.stringify(next));
  };
  const toggleSectionCollapse = (sectionId: string) => {
    setCollapsedSections((curr) => {
      const next = { ...curr, [sectionId]: !curr[sectionId] };
      localStorage.setItem(COLLAPSE_KEY, JSON.stringify(next));
      return next;
    });
  };
  const deleteConversation = (target: Channel) => {
    if (target.id === "c-general") return;
    const label = titleOf(target, state.users, me.id);
    if (!window.confirm(`¿Eliminar «${label}»? Se borrarán también sus mensajes.`)) return;
    send({ type: "op", op: { type: "channel.delete", id: target.id } });
    if (channelId === target.id || splitId === target.id) {
      const next = state.channels.find((item) => item.id !== target.id && item.memberIds.includes(me.id));
      if (channelId === target.id && next) setChannelId(next.id);
      if (splitId === target.id) setSplitId(null);
    }
    note("Conversación eliminada");
    setMenu(null);
  };
  const menuChannel = menu ? state.channels.find((item) => item.id === menu.id) : undefined;

  const startChat = (memberIds: string[], name?: string) => {
    const ids = [...new Set([me.id, ...memberIds])];
    const id = ids.length === 2 ? ["dm", ...ids].sort().join(":") : `gdm:${[...ids].sort().join(":")}`;
    send({ type: "op", op: { type: "dm.open", memberIds, name: name || undefined } });
    setPendingChat(id);
    setDmOpen(false);
  };

  return (
    <div className={`app${prefs.compact ? " compact" : ""}${prefs.labels ? "" : " icons-only"}${sidebarCollapsed ? " side-collapsed" : ""}`}>
      <TopBar
        query={query}
        onQuery={setQuery}
        onSearch={() => setSearchOpen(true)}
        onHelp={() => setHelpOpen(true)}
        onProfile={() => setProfileOpen(true)}
        spaceName={spaceName}
        profile={<Avatar user={me} small />}
      />
      <div className="app-body" style={{ gridTemplateColumns: columns.join(" ") }}>
      <nav className="rail" aria-label="Secciones">
        <button className="rail-mark" type="button" title={spaceName} onClick={() => { setSpaceOpen((open) => !open); setPerson(null); }}>
          <img src="./brand/logo-dark-streamline.png" alt="" />
        </button>
        {sidebarCollapsed && (
          <RailButton label="Menú" active={false} onClick={toggleSidebar}>
            <IconExpandSidebar />
          </RailButton>
        )}
        <RailButton label="Inicio" active={rail === "home" && !googleView} onClick={openDashboard}><IconHome /></RailButton>
        <RailButton label="Mensajes" active={rail === "dms"} onClick={() => { hideAllEmbeds(); setRail("dms"); setGoogleView(null); restoreAfterEmbed(); }}><IconDm /></RailButton>
        <RailButton
          label="Bandeja"
          active={rail === "inbox"}
          badge={activityCount + dueCount}
          onClick={() => { hideAllEmbeds(); openInbox(inboxTab); }}
        >
          <IconBell />
        </RailButton>
        <div className="rail-spacer" aria-hidden />
        <div className="rail-footer">
          <button
            ref={moreBtnRef}
            type="button"
            className={rail === "more" || moreOpen ? "rail-item active" : "rail-item"}
            aria-label="Más"
            title="Más"
            aria-expanded={moreOpen}
            onClick={() => { setMoreOpen((v) => !v); setCreateMenu(false); }}
          >
            <IconMore />
            <span>Más</span>
          </button>
          <div className="rail-create" ref={createRoot}>
            <button
              ref={plusBtnRef}
              className={createMenu ? "rail-plus open" : "rail-plus"}
              type="button"
              title="Crear"
              aria-label="Crear"
              aria-expanded={createMenu}
              onClick={() => { setCreateMenu((open) => !open); setMoreOpen(false); }}
            >
              {createMenu ? <IconClose size={18} /> : <IconPlus size={18} />}
            </button>
            {prefs.labels && <span className="rail-footer-label">Crear</span>}
          </div>
          <button
            className="rail-me"
            type="button"
            title={`${me.name}. ${status === "on" ? `Conectado · ${hubUrl}` : "Reconectando"}`}
            aria-label="Tu perfil"
            onClick={() => setProfileOpen(true)}
          >
            <Avatar user={me} />
          </button>
          {prefs.labels && <span className="rail-footer-label">Tu perfil</span>}
        </div>
      </nav>
      {createMenu && createPortal(
        <CreateMenu
          menuRef={createPopRef}
          style={createPopStyle}
          onMessage={() => { setCreateMenu(false); hideAllEmbeds(); setGoogleView(null); setDmOpen(true); }}
          onChannel={() => { setCreateMenu(false); hideAllEmbeds(); setGoogleView(null); setRail("home"); setCreateOpen(true); }}
          onHuddle={() => {
            setCreateMenu(false);
            if (!channel) { note("Abre un canal para iniciar la junta"); return; }
            hideAllEmbeds();
            setGoogleView(null);
            setRail("home");
            send({ type: "huddle.join", channelId: channel.id });
            setInHuddle(true);
          }}
          onCanvas={() => { setCreateMenu(false); openMoreView("canvas"); }}
          onList={() => { setCreateMenu(false); openMoreView("lists"); }}
          onFlow={() => { setCreateMenu(false); openMoreView("workflows"); }}
          onPoll={() => {
            setCreateMenu(false);
            if (!channel) { note("Abre un canal para crear la encuesta"); return; }
            hideAllEmbeds();
            setGoogleView(null);
            setRail("home");
            setPollOpen(true);
          }}
          onInvite={() => { setCreateMenu(false); openMoreView("people"); }}
        />,
        document.body,
      )}
      {moreOpen && createPortal(
        <div className="more-pop" ref={morePopRef} style={morePopStyle} onMouseDown={(event) => event.stopPropagation()}>
          <button type="button" onClick={() => savePrefs({ ...prefs, labels: true })}><IconLabels size={16} /><b>Iconos y texto</b>{prefs.labels && <IconCheck size={14} />}</button>
          <button type="button" onClick={() => savePrefs({ ...prefs, labels: false })}><IconMore size={16} /><b>Solo iconos</b>{!prefs.labels && <IconCheck size={14} />}</button>
          <button type="button" onClick={() => { toggleSidebar(); setMoreOpen(false); }}><IconSidebar size={16} /><b>{sidebarCollapsed ? "Mostrar barra lateral" : "Ocultar barra lateral"}</b><span>Ctrl+⇧D</span></button>
          {([
            ["today", "Panel diario", <IconToday size={16} key="today" />],
            ["announcements", "Anuncios", <IconAnnounce size={16} key="ann" />],
            ["directory", "Directorio", <IconDirectory size={16} key="dir" />],
            ["kb", "Conocimiento", <IconBook size={16} key="kb" />],
            ["absences", "Ausencias", <IconAbsence size={16} key="abs" />],
            ...(canSeeApprovals(me, state) ? [["approvals", "Decisiones", <IconApprove size={16} key="apr" />] as const] : []),
            ["learning", "Recursos Didácticos", <IconGraduate size={16} key="learn" />],
            ...(canSeeIncidents(me, state) ? [["incidents", "Incidencias", <IconBug size={16} key="inc" />] as const] : []),
            ["releases", "Lanzamientos", <IconRocket size={16} key="rel" />],
            ["birthdays", "Cumples", <IconCake size={16} key="cake" />],
            ["okrs", "OKR / Metas", <IconTarget size={16} key="okr" />],
            ["tasks", "Tareas", <IconTasks size={16} key="t" />],
            ["lists", "Listas", <IconList size={16} key="l" />],
            ["canvas", "Lienzos", <IconCanvas size={16} key="c" />],
            ["workflows", "Flujos", <IconWorkflow size={16} key="w" />],
            ["clips", "Clips", <IconClip size={16} key="cl" />],
            ["vault", "Gestor de Contraseñas", <IconVault size={16} key="v" />],
            ["sign", "Firmas", <IconSign size={16} key="s" />],
            ["people", "Personas", <IconPeople size={16} key="p" />],
            ["admin", "Admin", <IconAdmin size={16} key="a" />],
            ["prefs", "Preferencias", <IconPrefs size={16} key="pr" />],
          ] as const).map(([id, label, icon]) => (
            <button key={id} type="button" onClick={() => openMoreView(id as MoreView)}>{icon}<b>{label}</b></button>
          ))}
          <button type="button" onClick={() => { setHelpOpen(true); setMoreOpen(false); }}><IconHelp size={16} /><b>Atajos</b><span>Ctrl+/</span></button>
          <button type="button" onClick={() => {
            document.documentElement.classList.toggle("dark");
            const on = document.documentElement.classList.contains("dark");
            localStorage.setItem("finext-community-theme", on ? "dark" : "light");
            setDark(on);
            setMoreOpen(false);
          }}><IconTheme size={16} /><b>{dark ? "Tema claro" : "Tema oscuro"}</b></button>
        </div>,
        document.body,
      )}

      <SidebarChrome
        spaceName={spaceName}
        collapsed={sidebarCollapsed}
        width={sidebarWidth}
        filter={filter}
        onFilter={setFilter}
        onToggleSpace={() => { setSpaceOpen((open) => !open); setPerson(null); }}
        onToggleCollapse={toggleSidebar}
        onCompose={() => { setDmOpen(true); setGoogleView(null); }}
        onResize={saveSidebarWidth}
      >
        {(rail === "home" || rail === "dms") && (
          <SideNavList
            rail={rail}
            state={state}
            me={me}
            activeId={googleView || (rail === "home" && homeSurface === "dashboard") ? undefined : channel?.id}
            filter={filter}
            onOpen={(id, nextRail) => openChannel(id, nextRail)}
            onPerson={(id) => startChat([id])}
            onCreate={() => setCreateOpen(true)}
            onBrowse={() => setBrowseOpen(true)}
            onNewDm={() => setDmOpen(true)}
            activeApp={googleView && googleView !== "directory" ? googleView : null}
            onApp={(id) => openConnectedApp(id)}
            onDirectory={() => openConnectedApp("directory")}
            notifyMap={notifyMap}
            sections={sections}
            collapsedSections={collapsedSections}
            onToggleSection={toggleSectionCollapse}
            onMenu={(id, x, y) => setMenu({ id, x, y })}
            onWindow={(id) => { window.finext?.openWindow(id); setMenu(null); }}
            rooms={rooms}
            onModule={(id) => openMoreView(id)}
            activeModule={null}
          />
        )}
        {rail === "inbox" && (
          <InboxSidebar
            tab={inboxTab}
            onTab={(tab) => {
              setInboxTab(tab);
              if (tab === "activity") send({ type: "op", op: { type: "read.mark", channelId: "activity" } });
            }}
            activityFilter={activityFilter}
            onActivityFilter={setActivityFilter}
            filesFilter={filesFilter}
            onFilesFilter={setFilesFilter}
            laterFilter={laterFilter}
            onLaterFilter={setLaterFilter}
            activityCount={activityCount}
            savedCount={savedCount}
            dueCount={dueCount}
          />
        )}
        {rail === "more" && more === "learning" && (
          <LearningSidebar
            departmentId={learnDept}
            onDepartment={setLearnDept}
            query={filter}
          />
        )}
        {rail === "more" && more !== "learning" && <StaticList title={{
          today: "Panel diario",
          announcements: "Anuncios",
          directory: "Directorio",
          absences: "Ausencias",
          approvals: "Decisiones",
          kb: "Conocimiento",
          learning: "Recursos Didácticos",
          incidents: "Incidencias",
          releases: "Lanzamientos",
          birthdays: "Cumples",
          okrs: "OKR / Metas",
          tasks: "Tareas",
          lists: "Listas",
          canvas: "Lienzos",
          workflows: "Flujos",
          clips: "Clips",
          vault: "Gestor de Contraseñas",
          sign: "Firmas",
          people: "Personas",
          admin: "Admin",
          prefs: "Preferencias",
        }[more] || "Más"} items={["Todo el espacio"]} />}
      </SidebarChrome>

      <main className="main">
        {googleView === "outlook" && rail === "home" && <OutlookSurface onShare={shareInChannel} />}
        {isPartnerApp(googleView) && rail === "home" && (
          <PartnerSurface id={googleView} onShare={shareInChannel} />
        )}
        {googleView && googleView !== "outlook" && !isPartnerApp(googleView) && rail === "home" && (
          <GoogleSurface view={googleView} google={google} onOpen={(id) => openConnectedApp(id)} onShare={shareInChannel} />
        )}
        {showDashboard && (
          <DailyDashboard
            state={state}
            me={me}
            onOpenChannel={(id) => openChannel(id)}
            onOpenModule={(id) => {
              if (id === "inbox") { openInbox("later"); return; }
              if (id === "activity") { openInbox("activity"); return; }
              if (id === "sign" || id === "tasks" || id === "absences" || id === "releases" || id === "learning" || id === "okrs" || id === "approvals" || id === "announcements" || id === "directory" || id === "kb") {
                openMoreView(id as MoreView);
              }
            }}
          />
        )}
        {showChat && channel && channel.kind === "voice" && (
          <VoiceChannelView
            state={state}
            channel={channel}
            me={me}
            spaceName={spaceName}
            participantIds={huddleIds}
            connected={inHuddle}
            micOn={voiceMic}
            onJoin={() => joinVoice(channel.id)}
            onLeave={() => leaveHuddle(channel.id)}
            onToggleMic={() => setVoiceMic((on) => !on)}
          />
        )}
        {showChat && channel && channel.kind !== "voice" && (
          <Conversation
            state={state}
            channel={channel}
            me={me}
            threadId={threadId}
            dividerAt={dividers[channel.id] ?? null}
            jumpId={jumpId}
            typingName={typingName || ""}
            huddleCount={huddleIds.length}
            inHuddle={inHuddle}
            draft={drafts[channel.id] || ""}
            onDraft={(value) => saveDraft(channel.id, value)}
            onOpenChannel={(name) => {
              const found = visibleChannels.find((item) => item.name === name);
              if (found) openChannel(found.id);
            }}
            onThread={setThreadId}
            onSend={(text, attachments, parentId, scheduleAt) => post(channel.id, text, attachments, parentId, scheduleAt)}
            onType={() => send({ type: "typing", channelId: channel.id })}
            onReact={(id, emoji) => send({ type: "op", op: { type: "message.react", id, emoji } })}
            onVote={(messageId, optionId) => send({ type: "op", op: { type: "poll.vote", messageId, optionId } })}
            onClosePoll={(messageId) => { send({ type: "op", op: { type: "poll.close", messageId } }); note("Encuesta cerrada"); }}
            onPin={(id) => { const pinned = state.messages.find((item) => item.id === id)?.pinned; send({ type: "op", op: { type: "message.pin", id } }); note(pinned ? "Fijado quitado" : "Mensaje fijado"); }}
            onSave={(id) => { const saved = state.saved.some((item) => item.userId === me.id && item.messageId === id); send({ type: "op", op: { type: "message.save", id } }); note(saved ? "Quitado de Más tarde" : "Guardado para más tarde"); }}
            onEdit={(id, text) => { send({ type: "op", op: { type: "message.edit", id, text } }); note("Mensaje editado"); }}
            onDelete={(id) => { send({ type: "op", op: { type: "message.delete", id } }); note("Mensaje eliminado"); }}
            onTask={(message) => {
              send({ type: "op", op: { type: "task.add", title: message.text.slice(0, 120) || "Tarea", detail: message.text, channelId: message.channelId, assigneeId: me.id } });
              openMoreView("tasks");
              note("Tarea creada");
            }}
            onRemind={(message) => { send({ type: "op", op: { type: "reminder.add", at: Date.now() + 3600000, text: message.text.slice(0, 180) || "Mensaje guardado", messageId: message.id } }); note("Recordatorio en 1 hora"); }}
            onCopy={(text, label) => { void copyText(text, label); }}
            onStar={() => send({ type: "op", op: { type: "channel.star", id: channel.id } })}
            onDetails={() => setDetails((v) => !v)}
            onSearch={() => setSearchOpen(true)}
            onHuddle={() => { send({ type: "huddle.join", channelId: channel.id }); setInHuddle(true); }}
            onMeet={() => void startMeet()}
            onSplit={() => setSplitPickOpen(true)}
            splitActive={Boolean(split)}
            profileId={profile.id}
            onHeaderMenu={(x, y) => { setMenu({ id: channel.id, x, y }); setSpaceOpen(false); setPerson(null); }}
            onOpenPerson={setPerson}
            onUnread={markUnread}
            onCloseSplit={split ? closeSplit : undefined}
            signatures={state.signatures || []}
            onOpenSign={openSignDocument}
          />
        )}
        {rail === "inbox" && inboxTab === "activity" && (
          <ActivityPanel
            state={state}
            me={me}
            filter={activityFilter}
            onOpen={(message) => {
              openChannel(message.channelId);
              setThreadId(message.parentId || (message.userId === me.id ? message.id : null));
              setJumpId(message.id);
            }}
            onSave={(id) => {
              const saved = state.saved.some((item) => item.userId === me.id && item.messageId === id);
              send({ type: "op", op: { type: "message.save", id } });
              note(saved ? "Quitado de Más tarde" : "Guardado para más tarde");
            }}
            onRemind={(message) => {
              send({ type: "op", op: { type: "reminder.add", at: Date.now() + 3600000, text: message.text.slice(0, 180) || "Mensaje guardado", messageId: message.id } });
              note("Recordatorio en 1 hora");
              setLaterFilter("reminders");
              setInboxTab("later");
            }}
            onMarkRead={() => send({ type: "op", op: { type: "read.mark", channelId: "activity" } })}
          />
        )}
        {rail === "inbox" && inboxTab === "later" && (
          <LaterPanel
            state={state}
            me={me}
            filter={laterFilter}
            onOpen={(message) => { openChannel(message.channelId); setJumpId(message.id); setThreadId(message.parentId); }}
            onDone={(id) => { send({ type: "op", op: { type: "reminder.done", id } }); note("Recordatorio hecho"); }}
            onSnooze={(id, at) => { fired.current.delete(id); send({ type: "op", op: { type: "reminder.snooze", id, at } }); note("Recordatorio pospuesto"); }}
            onDeleteReminder={(id) => { fired.current.delete(id); send({ type: "op", op: { type: "reminder.delete", id } }); note("Recordatorio eliminado"); }}
            onUnsave={(id) => { send({ type: "op", op: { type: "message.save", id } }); note("Quitado de Más tarde"); }}
            onCreateReminder={() => setFlowOpen(true)}
            onRemindMessage={(message) => {
              send({ type: "op", op: { type: "reminder.add", at: Date.now() + 3600000, text: message.text.slice(0, 180) || "Mensaje guardado", messageId: message.id } });
              note("Recordatorio en 1 hora");
              setLaterFilter("reminders");
            }}
          />
        )}
        {rail === "inbox" && inboxTab === "files" && (
          <FilesPanel
            state={state}
            me={me}
            filter={filesFilter}
            channels={visibleChannels}
            onOpen={(message) => { openChannel(message.channelId); setJumpId(message.id); setThreadId(message.parentId); }}
            onUpload={(channelId, files, text) => {
              send({ type: "op", op: { type: "message.add", channelId, parentId: null, text: text || "Archivo compartido", attachments: files } });
              note(files.length === 1 ? "Archivo subido" : `${files.length} archivos subidos`);
              openChannel(channelId);
            }}
          />
        )}
        {rail === "more" && more === "tasks" && (
          <TasksBoard state={state} me={me} onCreate={() => setTaskOpen(true)} onOpen={setTaskId} onMove={(id, status) => send({ type: "op", op: { type: "task.update", id, status } })} onGoogle={() => openConnectedApp("tasks")} />
        )}
        {rail === "more" && more === "canvas" && (
          <CanvasesPanel channels={visibleChannels} onSave={(id, canvas) => { send({ type: "op", op: { type: "channel.update", id, canvas } }); note("Lienzo guardado"); }} onOpen={openChannel} />
        )}
        {rail === "more" && more === "lists" && (
          <ListsPanel
            state={state}
            me={me}
            channels={visibleChannels}
            onCreate={(title, channelId) => { send({ type: "op", op: { type: "list.create", title, channelId } }); note("Lista creada"); }}
            onAddItem={(id, text) => send({ type: "op", op: { type: "list.addItem", id, text } })}
            onToggle={(id, itemId) => send({ type: "op", op: { type: "list.toggleItem", id, itemId } })}
            onDelete={(id) => send({ type: "op", op: { type: "list.delete", id } })}
          />
        )}
        {rail === "more" && more === "workflows" && (
          <WorkflowsPanel
            state={state}
            channels={visibleChannels}
            onCreate={(name, channelId, steps) => { send({ type: "op", op: { type: "workflow.create", name, channelId, steps } }); note("Flujo creado"); }}
            onRun={(id) => { send({ type: "op", op: { type: "workflow.run", id } }); note("Flujo ejecutado"); }}
            onToggle={(id) => send({ type: "op", op: { type: "workflow.toggle", id } })}
            onDelete={(id) => send({ type: "op", op: { type: "workflow.delete", id } })}
          />
        )}
        {rail === "more" && more === "clips" && (
          <ClipsPanel
            state={state}
            me={me}
            channelId={channel?.id || null}
            onCreate={(payload) => { send({ type: "op", op: { type: "clip.create", ...payload } }); note("Clip publicado"); }}
            onDelete={(id) => send({ type: "op", op: { type: "clip.delete", id } })}
          />
        )}
        {rail === "more" && more === "people" && <People state={state} me={me} onChat={(id) => startChat([id])} />}
        {rail === "more" && more === "vault" && (
          <VaultPanel
            state={state}
            me={me}
            onSetup={(payload) => {
              send({ type: "op", op: { type: "vault.setup", ...payload } });
              note("Bóveda creada");
            }}
            onSetAccess={(userIds) => {
              send({ type: "op", op: { type: "vault.setAccess", accessUserIds: userIds } });
              note("Acceso a bóveda actualizado");
            }}
            onUpsert={(entry) => send({ type: "op", op: { type: "vault.upsert", entry } })}
            onDelete={(id) => {
              send({ type: "op", op: { type: "vault.delete", id } });
              note("Credencial eliminada");
            }}
            onToast={note}
          />
        )}
        {rail === "more" && more === "sign" && (
          <SignPanel
            state={state}
            me={me}
            channelId={channel?.id || null}
            focusDocId={focusSignId}
            onFocusConsumed={() => setFocusSignId(null)}
            onCreate={(payload) => send({ type: "op", op: { type: "sign.create", ...payload } })}
            onSign={(id, signerId, signatureDataUrl) => {
              send({ type: "op", op: { type: "sign.sign", id, signerId, signatureDataUrl } });
              window.finext?.notify("Firmas", "Has firmado el documento");
            }}
            onDecline={(id, signerId) => {
              send({ type: "op", op: { type: "sign.decline", id, signerId } });
              note("Firma rechazada");
            }}
            onCancel={(id) => {
              send({ type: "op", op: { type: "sign.cancel", id } });
              note("Solicitud cancelada");
            }}
            onDelete={(id) => {
              send({ type: "op", op: { type: "sign.delete", id } });
              note("Documento eliminado");
            }}
            onToast={note}
            onOpenChannel={openChannel}
          />
        )}
        {rail === "more" && more === "today" && (
          <DailyDashboard
            state={state}
            me={me}
            onOpenChannel={(id) => openChannel(id)}
            onOpenModule={(id) => {
              if (id === "inbox") { openInbox("later"); return; }
              if (id === "activity") { openInbox("activity"); return; }
              if (id === "sign" || id === "tasks" || id === "absences" || id === "releases" || id === "learning" || id === "okrs" || id === "approvals" || id === "announcements" || id === "directory" || id === "kb") {
                openMoreView(id as MoreView);
              }
            }}
          />
        )}
        {rail === "more" && more === "announcements" && (
          <AnnouncementsPanel
            state={state}
            me={me}
            onSend={(op) => send({ type: "op", op })}
            onToast={note}
            onOpenChannel={(id) => openChannel(id)}
          />
        )}
        {rail === "more" && more === "directory" && (
          <DirectoryPanel
            state={state}
            me={me}
            onSend={(op) => send({ type: "op", op })}
            onToast={note}
            onChat={(id) => startChat([id])}
          />
        )}
        {rail === "more" && more === "absences" && (
          <AbsencesPanel state={state} me={me} onSend={(op) => send({ type: "op", op })} onToast={note} />
        )}
        {rail === "more" && more === "approvals" && (
          <ApprovalsPanel state={state} me={me} onSend={(op) => send({ type: "op", op })} onToast={note} />
        )}
        {rail === "more" && more === "kb" && (
          <KnowledgePanel
            state={state}
            me={me}
            onSend={(op) => send({ type: "op", op })}
            onToast={note}
            onOpenLearning={() => openMoreView("learning")}
          />
        )}
        {rail === "more" && more === "learning" && (
          <LearningResourcesPanel
            departmentId={learnDept}
            onDepartment={setLearnDept}
            onToast={note}
          />
        )}
        {rail === "more" && more === "incidents" && (
          <IncidentsPanel state={state} me={me} onSend={(op) => send({ type: "op", op })} onToast={note} />
        )}
        {rail === "more" && more === "releases" && (
          <ReleasesPanel state={state} me={me} onSend={(op) => send({ type: "op", op })} onToast={note} />
        )}
        {rail === "more" && more === "birthdays" && <BirthdaysPanel state={state} />}
        {rail === "more" && more === "okrs" && (
          <OkrsPanel state={state} me={me} onSend={(op) => send({ type: "op", op })} onToast={note} />
        )}
        {rail === "more" && more === "admin" && (
          <AdminPanel
            state={state}
            me={me}
            hubUrl={hubUrl}
            onRefreshUsers={() => send({ type: "op", op: { type: "users.refresh" } })}
            onSetAreaLead={(areaId, userId) => {
              send({ type: "op", op: { type: "area.setLead", areaId, userId } });
              note(userId ? "Responsable de área asignado" : "Responsable de área quitado");
            }}
            onOpenChannel={openChannel}
            accessBlock={(
              <AccessAdminBlock
                state={state}
                me={me}
                onSend={(op) => send({ type: "op", op })}
                onToast={note}
              />
            )}
          />
        )}
        {rail === "more" && more === "prefs" && (
          <PrefsPanel
            prefs={prefs}
            notify={notifyDefaults}
            onPrefs={savePrefs}
            onNotify={saveNotifyDefaults}
            hubUrl={hubUrl}
            onHubUrl={(url) => {
              try {
                reconnectHub(url);
                note(`Conectando a ${url}`);
              } catch (error) {
                note(error instanceof Error ? error.message : "URL de hub inválida");
              }
            }}
          />
        )}
      </main>

      {showChat && split && (
        <section className="main split-pane">
          <Conversation
            state={state}
            channel={split}
            me={me}
            threadId={null}
            dividerAt={dividers[split.id] ?? null}
            jumpId={jumpId}
            typingName=""
            huddleCount={rooms[split.id]?.length || 0}
            inHuddle={inHuddle}
            draft={drafts[split.id] || ""}
            onDraft={(value) => saveDraft(split.id, value)}
            onOpenChannel={(name) => {
              const found = visibleChannels.find((item) => item.name === name);
              if (found) openChannel(found.id);
            }}
            onThread={setThreadId}
            onSend={(text, attachments, parentId, scheduleAt) => post(split.id, text, attachments, parentId, scheduleAt)}
            onType={() => send({ type: "typing", channelId: split.id })}
            onReact={(id, emoji) => send({ type: "op", op: { type: "message.react", id, emoji } })}
            onVote={(messageId, optionId) => send({ type: "op", op: { type: "poll.vote", messageId, optionId } })}
            onClosePoll={(messageId) => { send({ type: "op", op: { type: "poll.close", messageId } }); note("Encuesta cerrada"); }}
            onPin={(id) => { const pinned = state.messages.find((item) => item.id === id)?.pinned; send({ type: "op", op: { type: "message.pin", id } }); note(pinned ? "Fijado quitado" : "Mensaje fijado"); }}
            onSave={(id) => { const saved = state.saved.some((item) => item.userId === me.id && item.messageId === id); send({ type: "op", op: { type: "message.save", id } }); note(saved ? "Quitado de Más tarde" : "Guardado para más tarde"); }}
            onEdit={(id, text) => { send({ type: "op", op: { type: "message.edit", id, text } }); note("Mensaje editado"); }}
            onDelete={(id) => { send({ type: "op", op: { type: "message.delete", id } }); note("Mensaje eliminado"); }}
            onTask={(message) => { send({ type: "op", op: { type: "task.add", title: message.text.slice(0, 120) || "Tarea", detail: message.text, channelId: message.channelId, assigneeId: me.id } }); openMoreView("tasks"); note("Tarea creada"); }}
            onRemind={(message) => { send({ type: "op", op: { type: "reminder.add", at: Date.now() + 3600000, text: message.text.slice(0, 180) || "Mensaje guardado", messageId: message.id } }); note("Recordatorio en 1 hora"); }}
            onCopy={(text, label) => { void copyText(text, label); }}
            onStar={() => send({ type: "op", op: { type: "channel.star", id: split.id } })}
            onDetails={() => setDetails(true)}
            onSearch={() => setSearchOpen(true)}
            onHuddle={() => { send({ type: "huddle.join", channelId: split.id }); setInHuddle(true); }}
            onMeet={() => void startMeet(split)}
            profileId={profile.id}
            onHeaderMenu={(x, y) => { setMenu({ id: split.id, x, y }); setSpaceOpen(false); setPerson(null); }}
            onCloseSplit={closeSplit}
            onSplit={() => setSplitPickOpen(true)}
            splitActive
            onOpenPerson={setPerson}
            onUnread={markUnread}
            signatures={state.signatures || []}
            onOpenSign={openSignDocument}
          />
        </section>
      )}

      {showChat && threadId && channel && (
        <Thread
          state={state}
          me={me}
          parentId={threadId}
          draft={drafts[`thread:${threadId}`] || ""}
          onDraft={(value) => saveDraft(`thread:${threadId}`, value)}
          onClose={() => setThreadId(null)}
          onSend={(text, attachments, scheduleAt) => post(channel.id, text, attachments, threadId, scheduleAt)}
          onReact={(id, emoji) => send({ type: "op", op: { type: "message.react", id, emoji } })}
        />
      )}
      {showChat && details && channel && (
        <Details
          state={state}
          channel={channel}
          me={me}
          focus={detailsFocus}
          onClose={() => setDetails(false)}
          onRename={() => renameConversation(channel)}
          onTopic={(topic) => send({ type: "op", op: { type: "channel.update", id: channel.id, topic } })}
          onDescription={(description) => send({ type: "op", op: { type: "channel.update", id: channel.id, description } })}
          onInvite={(userId) => send({ type: "op", op: { type: "channel.invite", id: channel.id, userId } })}
          onRemoveMember={(userId) => send({ type: "op", op: { type: "channel.removeMember", id: channel.id, userId } })}
          onLeave={() => { send({ type: "op", op: { type: "channel.leave", id: channel.id } }); setDetails(false); setChannelId("c-general"); }}
          onDelete={() => { deleteConversation(channel); setDetails(false); }}
          onTogglePrivate={() => send({ type: "op", op: { type: "channel.update", id: channel.id, private: !channel.private } })}
          onSetLead={(userId) => {
            send({ type: "op", op: { type: "channel.update", id: channel.id, leadUserId: userId } });
            note(userId ? "Responsable asignado" : "Responsable quitado");
          }}
          onBookmark={(title, href) => send({ type: "op", op: { type: "bookmark.add", channelId: channel.id, title, href } })}
          onRemoveBookmark={(id) => send({ type: "op", op: { type: "bookmark.remove", id } })}
          onOpenMessage={(id) => setThreadId(state.messages.find((message) => message.id === id)?.parentId || null)}
        />
      )}
      {inHuddle && channel && (
        <Huddle
          me={me}
          channelId={channel.id}
          channelLabel={channel.kind === "voice" ? (channel.displayName || channel.name) : titleOf(channel, state.users, me.id)}
          peers={huddleIds.filter((id) => id !== me.id).map((id) => state.users.find((user) => user.id === id)).filter((user): user is User => Boolean(user))}
          send={send}
          onEvent={onEvent}
          mode={channel.kind === "voice" ? "voice" : "meeting"}
          chrome={channel.kind !== "voice"}
          micEnabled={channel.kind === "voice" ? voiceMic : undefined}
          onLeave={() => leaveHuddle(channel.id)}
        />
      )}
      {searchOpen && (
        <SearchPanel
          state={state}
          me={me}
          query={query}
          setQuery={setQuery}
          onClose={() => setSearchOpen(false)}
          onOpenMessage={(message) => { openChannel(message.channelId); setThreadId(message.parentId); setJumpId(message.id); }}
          onOpenChannel={(id) => openChannel(id)}
          onOpenPerson={(user) => { setPerson(user); startChat([user.id]); }}
        />
      )}
      {browseOpen && (
        <ChannelBrowser
          state={state}
          me={me}
          onClose={() => setBrowseOpen(false)}
          onOpen={(id) => openChannel(id)}
          onJoin={(id) => { send({ type: "op", op: { type: "channel.join", id } }); note("Te has unido al canal"); openChannel(id); setBrowseOpen(false); }}
          onCreate={() => { setBrowseOpen(false); setCreateOpen(true); }}
        />
      )}
      {editor && (() => {
        const target = state.channels.find((item) => item.id === editor.channelId);
        if (!target) return null;
        return (
          <ConversationEditor
            channel={target}
            users={state.users}
            meId={me.id}
            mode={editor.mode}
            onClose={() => setEditor(null)}
            onSave={(patch) => {
              send({ type: "op", op: { type: "channel.update", id: target.id, ...patch } });
              note(editor.mode === "rename" ? "Nombre actualizado" : "Información actualizada");
            }}
          />
        );
      })()}
      {createOpen && <CreateChannel onClose={() => setCreateOpen(false)} onCreate={(name, topic, description, isPrivate) => { send({ type: "op", op: { type: "channel.create", name, topic, description, private: isPrivate } }); setCreateOpen(false); note("Canal creado"); }} />}
      {splitPickOpen && (
        <div className="modal-back" onMouseDown={() => setSplitPickOpen(false)}>
          <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
            <h2>Abrir vista dividida</h2>
            <p className="modal-lead">Elige qué quieres ver a la derecha. Un clic y listo.</p>
            <div className="cards" style={{ maxHeight: 360, overflow: "auto" }}>
              {visibleChannels.filter((item) => item.id !== channel?.id).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="card"
                  style={{ cursor: "pointer" }}
                  onClick={() => openInSplit(item.id)}
                >
                  <strong>{item.kind === "channel" ? `#${item.name}` : titleOf(item, state.users, me.id)}</strong>
                  <div className="meta">{item.kind === "channel" ? "Canal" : item.kind === "dm" ? "Mensaje directo" : "Grupo"}</div>
                </button>
              ))}
            </div>
            <div className="modal-actions">
              <button className="ghost-btn" type="button" onClick={() => setSplitPickOpen(false)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
      <PollModal
        open={pollOpen}
        onClose={() => setPollOpen(false)}
        onCreate={({ question, options, anonymous }) => {
          if (!channel) { note("Abre un canal para publicar la encuesta"); return; }
          createPoll(channel.id, question, options, anonymous);
        }}
      />
      {dmOpen && <NewMessage users={state.users.filter((user) => user.id !== me.id)} onClose={() => setDmOpen(false)} onStart={startChat} />}
      {flowOpen && <FlowDialog onClose={() => setFlowOpen(false)} onCreate={(text, at) => { send({ type: "op", op: { type: "reminder.add", text, at } }); setFlowOpen(false); setLaterFilter("reminders"); openInbox("later"); note("Flujo programado"); }} />}
      {profileOpen && (
        <ProfileModal
          user={me}
          people={state.users.filter((user) => user.role !== "system" && user.id !== me.id)}
          onClose={() => setProfileOpen(false)}
          onSave={(patch) => {
            send({ type: "op", op: { type: "user.update", ...patch } });
            onProfile({ ...profile, name: patch.name, title: patch.title, color: profile.color });
            setProfileOpen(false);
          }}
        />
      )}
      {taskOpen && <TaskModal users={state.users} channels={visibleChannels} onClose={() => setTaskOpen(false)} onCreate={(task) => { send({ type: "op", op: { type: "task.add", ...task } }); setTaskOpen(false); note("Tarea creada"); }} />}
      {taskId && <TaskDetail task={state.tasks.find((task) => task.id === taskId) ?? null} users={state.users} channels={visibleChannels} onClose={() => setTaskId(null)} onComment={(text) => send({ type: "op", op: { type: "task.comment", id: taskId, text } })} onUpdate={(patch) => send({ type: "op", op: { type: "task.update", id: taskId, ...patch } })} onDelete={() => { send({ type: "op", op: { type: "task.delete", id: taskId } }); setTaskId(null); note("Tarea eliminada"); }} />}
      <AttendanceModals
        state={state}
        me={me}
        modal={attendanceModal}
        onClose={() => setAttendanceModal(null)}
        onClockIn={(noteText) => {
          send({ type: "op", op: { type: "attendance.clockIn", note: noteText } });
          window.finext?.notify("Fichajes", "Entrada registrada");
          note("Entrada fichada");
        }}
        onClockOut={(noteText) => {
          send({ type: "op", op: { type: "attendance.clockOut", note: noteText } });
          window.finext?.notify("Fichajes", "Salida registrada");
          note("Salida fichada");
        }}
        onOpenChannel={(id) => openChannel(id || FICHAJES_CHANNEL_ID)}
      />
      {spaceOpen && (
        <SpaceMenu
          name={spaceName}
          workspaces={workspaces}
          activeId={state.activeWorkspaceId || ""}
          onClose={() => setSpaceOpen(false)}
          onInvite={() => { setDmOpen(true); setSpaceOpen(false); }}
          onPrefs={() => { openMoreView("prefs"); setSpaceOpen(false); }}
          onTasks={() => { openMoreView("tasks"); setSpaceOpen(false); }}
          onActivity={() => { openInbox("activity"); setSpaceOpen(false); }}
          onPeople={() => { openMoreView("people"); setSpaceOpen(false); }}
          onApps={() => { openConnectedApp("directory"); setSpaceOpen(false); }}
          onSwitch={(id) => { send({ type: "op", op: { type: "workspace.switch", id } }); setChannelId("c-general"); setSpaceOpen(false); note("Espacio cambiado"); }}
          onCreate={() => {
            setSpaceOpen(false);
            setWorkspaceDialog({ mode: "create", name: "Nuevo espacio" });
          }}
          onRename={() => {
            setSpaceOpen(false);
            setWorkspaceDialog({ mode: "rename", name: spaceName });
          }}
          onRefreshUsers={() => { send({ type: "op", op: { type: "users.refresh" } }); setSpaceOpen(false); note("Usuarios Finext actualizados"); }}
          onSignOut={onSignOut}
        />
      )}
      {workspaceDialog && (
        <WorkspaceDialog
          mode={workspaceDialog.mode}
          initialName={workspaceDialog.name}
          onClose={() => setWorkspaceDialog(null)}
          onSubmit={(name) => {
            if (workspaceDialog.mode === "create") {
              send({ type: "op", op: { type: "workspace.create", name } });
              setChannelId("c-general");
              setGoogleView(null);
              setRail("home");
              note(`Espacio «${name}» creado`);
            } else if (state.activeWorkspaceId) {
              send({ type: "op", op: { type: "workspace.rename", id: state.activeWorkspaceId, name } });
              note("Espacio actualizado");
            }
            setWorkspaceDialog(null);
          }}
        />
      )}
      {person && (
        <PersonCard
          user={person}
          onClose={() => setPerson(null)}
          onMessage={() => { startChat([person.id]); setPerson(null); }}
        />
      )}
      {menu && menuChannel && (
        <ChannelMenu
          x={menu.x}
          y={menu.y}
          channel={menuChannel}
          starred={menuChannel.starredBy.includes(me.id)}
          mode={notifyMap[menuChannel.id] || "all"}
          sections={sections}
          onClose={() => setMenu(null)}
          onDetails={() => { openChannel(menuChannel.id); setDetailsFocus("topic"); setDetails(true); note("Detalles del canal"); setMenu(null); }}
          onMembers={() => { openChannel(menuChannel.id); setDetailsFocus("members"); setDetails(true); note("Miembros del canal"); setMenu(null); }}
          onRename={() => renameConversation(menuChannel)}
          onEditInfo={() => editConversationInfo(menuChannel)}
          onCopyName={() => { void copyText(menuChannel.kind === "channel" ? `#${menuChannel.name}` : titleOf(menuChannel, state.users, me.id), "Nombre copiado"); }}
          onCopyLink={() => { void copyText(`${location.href.split("#")[0]}#channel=${menuChannel.id}`, "Enlace copiado"); }}
          onStar={() => { send({ type: "op", op: { type: "channel.star", id: menuChannel.id } }); note(menuChannel.starredBy.includes(me.id) ? "Quitado de favoritos" : "Añadido a favoritos"); setMenu(null); }}
          onMove={(sectionId) => moveToSection(menuChannel.id, sectionId)}
          onCreateSection={(name) => createSection(menuChannel.id, name)}
          onRenameSection={renameSection}
          onDeleteSection={deleteSection}
          onNotify={(mode) => setMode(menuChannel.id, mode)}
          onMarkRead={() => { holdUnread.current = null; send({ type: "op", op: { type: "read.mark", channelId: menuChannel.id } }); setDividers((curr) => ({ ...curr, [menuChannel.id]: Date.now() })); note("Marcado como leído"); setMenu(null); }}
          onSplit={() => openInSplit(menuChannel.id)}
          onWindow={() => { window.finext?.openWindow(menuChannel.id); note("Abierto en otra ventana"); setMenu(null); }}
          onLeave={() => {
            send({ type: "op", op: { type: "channel.leave", id: menuChannel.id } });
            if (channelId === menuChannel.id || splitId === menuChannel.id) {
              const next = state.channels.find((item) => item.id !== menuChannel.id && item.memberIds.includes(me.id));
              if (channelId === menuChannel.id && next) setChannelId(next.id);
              if (splitId === menuChannel.id) setSplitId(null);
            }
            note(menuChannel.kind === "group" ? "Has salido del grupo" : "Has abandonado el canal");
            setMenu(null);
          }}
          onDelete={() => deleteConversation(menuChannel)}
        />
      )}
      {helpOpen && <Help onClose={() => setHelpOpen(false)} />}
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function titleOf(channel: Channel, users: User[], meId: string) {
  if (channel.displayName?.trim()) return channel.displayName.trim();
  if (channel.kind === "channel") return `${channel.private ? "" : "#"}${channel.name}`;
  const others = users.filter((user) => channel.memberIds.includes(user.id) && user.id !== meId);
  return others.map((user) => user.name).join(", ") || channel.name;
}

function editLabelOf(channel: Channel, users: User[], meId: string) {
  if (channel.kind === "channel") return channel.name;
  if (channel.displayName?.trim()) return channel.displayName.trim();
  const others = users.filter((user) => channel.memberIds.includes(user.id) && user.id !== meId);
  return others.map((user) => user.name).join(", ") || channel.name;
}

function unread(state: CommunityState, channelId: string, meId: string) {
  const since = state.reads[`${meId}:${channelId}`] ?? 0;
  return state.messages.filter((message) => message.channelId === channelId && !message.parentId && !message.deleted && message.userId !== meId && message.createdAt > since).length;
}

function SpaceMenu(props: {
  name: string;
  workspaces: { id: string; name: string }[];
  activeId: string;
  onClose: () => void;
  onInvite: () => void;
  onPrefs: () => void;
  onTasks: () => void;
  onActivity: () => void;
  onPeople: () => void;
  onApps: () => void;
  onSwitch: (id: string) => void;
  onCreate: () => void;
  onRename: () => void;
  onRefreshUsers: () => void;
  onSignOut: () => void;
}) {
  const [tools, setTools] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      if (root.current && event.target instanceof Node && root.current.contains(event.target)) return;
      props.onClose();
    };
    const timer = window.setTimeout(() => window.addEventListener("mousedown", onDown), 0);
    return () => { window.clearTimeout(timer); window.removeEventListener("mousedown", onDown); };
  }, [props]);
  const go = (event: ReactMouseEvent, action: () => void) => { event.preventDefault(); event.stopPropagation(); action(); };
  return (
    <div className="ctx space-menu" ref={root} onMouseDown={(event) => event.stopPropagation()}>
      <div className="ctx-note">Espacios de trabajo</div>
      {props.workspaces.map((space) => (
        <button key={space.id} type="button" onMouseDown={(event) => go(event, () => props.onSwitch(space.id))}>
          {space.name}{space.id === props.activeId ? " ✓" : ""}
        </button>
      ))}
      <button type="button" onMouseDown={(event) => go(event, props.onCreate)}>Crear espacio de trabajo</button>
      <div className="ctx-rule" />
      <div className="ctx-note">{props.name}</div>
      <button type="button" onMouseDown={(event) => go(event, props.onInvite)}>Invitar personas</button>
      <button type="button" onMouseDown={(event) => go(event, props.onRefreshUsers)}>Actualizar usuarios Finext</button>
      <button type="button" onMouseDown={(event) => go(event, props.onPrefs)}>Preferencias</button>
      <div className={tools ? "ctx-sub open" : "ctx-sub"} onMouseEnter={() => setTools(true)}>
        <button type="button" onMouseDown={(event) => { event.preventDefault(); event.stopPropagation(); setTools(true); }}>Herramientas y ajustes <span className="caret">›</span></button>
        {tools && (
          <div className="ctx ctx-fly">
            <div className="ctx-note">Herramientas</div>
            <button type="button" onMouseDown={(event) => go(event, props.onPrefs)}>Personalizar apariencia</button>
            <button type="button" onMouseDown={(event) => go(event, props.onTasks)}>Tareas</button>
            <button type="button" onMouseDown={(event) => go(event, props.onActivity)}>Bandeja</button>
            <div className="ctx-rule" />
            <div className="ctx-note">Ajustes</div>
            <button type="button" onMouseDown={(event) => go(event, props.onPrefs)}>Ajustes del espacio</button>
            <button type="button" onMouseDown={(event) => go(event, props.onRename)}>Editar la información del espacio</button>
            <button type="button" onMouseDown={(event) => go(event, props.onPeople)}>Gestionar miembros</button>
            <button type="button" onMouseDown={(event) => go(event, props.onApps)}>Gestionar aplicaciones</button>
          </div>
        )}
      </div>
      <div className="ctx-rule" />
      <button type="button" className="danger" onMouseDown={(event) => go(event, props.onSignOut)}>Cerrar sesión</button>
    </div>
  );
}

function PersonCard(props: { user: User; onClose: () => void; onMessage: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      if (root.current && event.target instanceof Node && root.current.contains(event.target)) return;
      props.onClose();
    };
    const timer = window.setTimeout(() => window.addEventListener("mousedown", onDown), 0);
    return () => { window.clearTimeout(timer); window.removeEventListener("mousedown", onDown); };
  }, [props]);
  return (
    <div className="ctx person-card" ref={root} onMouseDown={(event) => event.stopPropagation()}>
      <div className="person-head">
        <Avatar user={props.user} />
        <div>
          <strong>{props.user.statusEmoji} {props.user.name}</strong>
          <div className="sub">{props.user.status || props.user.title}</div>
        </div>
      </div>
      <button type="button" onMouseDown={(event) => { event.preventDefault(); props.onMessage(); }}>Enviar mensaje</button>
    </div>
  );
}

function CreateGlyph({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={`mark ${tone}`}>{children}</span>;
}

function CreateMenu({
  menuRef,
  style,
  onMessage,
  onChannel,
  onHuddle,
  onCanvas,
  onList,
  onFlow,
  onPoll,
  onInvite,
}: {
  menuRef?: RefObject<HTMLDivElement | null>;
  style?: CSSProperties;
  onMessage: () => void;
  onChannel: () => void;
  onHuddle: () => void;
  onCanvas: () => void;
  onList: () => void;
  onFlow: () => void;
  onPoll: () => void;
  onInvite: () => void;
}) {
  return (
    <div className="create-menu" ref={menuRef} style={style} onMouseDown={(event) => event.stopPropagation()}>
      <h2>Crear</h2>
      <button type="button" onClick={onMessage}>
        <CreateGlyph tone="msg"><IconCompose size={18} /></CreateGlyph>
        <span><strong>Mensaje</strong><em>Inicia una conversación en un mensaje directo o grupo</em></span>
        <kbd>Ctrl+N</kbd>
      </button>
      <button type="button" onClick={onChannel}>
        <CreateGlyph tone="ch"><IconHash size={18} /></CreateGlyph>
        <span><strong>Canal</strong><em>Inicia una conversación grupal sobre un tema</em></span>
      </button>
      <button type="button" onClick={onHuddle}>
        <CreateGlyph tone="huddle"><IconVideo size={18} /></CreateGlyph>
        <span><strong>Junta</strong><em>Inicia un chat de audio o vídeo</em></span>
      </button>
      <button type="button" onClick={onPoll}>
        <CreateGlyph tone="poll"><IconPoll size={18} /></CreateGlyph>
        <span><strong>Encuesta</strong><em>Pregunta al equipo y recoge votos en el canal</em></span>
        <kbd>/poll</kbd>
      </button>
      <button type="button" onClick={onCanvas}>
        <CreateGlyph tone="canvas"><IconCanvas size={18} /></CreateGlyph>
        <span><strong>Canvas</strong><em>Crea y comparte contenido</em></span>
      </button>
      <button type="button" onClick={onList}>
        <CreateGlyph tone="list"><IconList size={18} /></CreateGlyph>
        <span><strong>Lista</strong><em>Gestiona y supervisa los proyectos</em></span>
      </button>
      <button type="button" onClick={onFlow}>
        <CreateGlyph tone="flow"><IconWorkflow size={18} /></CreateGlyph>
        <span><strong>Flujo de trabajo</strong><em>Automatiza las tareas diarias</em></span>
      </button>
      <div className="rule" />
      <button type="button" onClick={onInvite}>
        <CreateGlyph tone="invite"><IconPeople size={18} /></CreateGlyph>
        <span><strong>Invitar personas</strong></span>
      </button>
    </div>
  );
}

function RailButton({ children, label, active, onClick, badge }: { children: ReactNode; label: string; active: boolean; onClick: () => void; badge?: number }) {
  return (
    <button type="button" className={active ? "rail-item active" : "rail-item"} aria-label={label} title={label} onClick={onClick}>
      {children}
      <span>{label}</span>
      {badge ? <span className="badge">{badge}</span> : null}
    </button>
  );
}

function presenceLabel(presence: User["presence"]) {
  if (presence === "online") return "En línea";
  if (presence === "away") return "Ausente";
  return "Desconectado";
}

function Avatar({ user, small }: { user: User; small?: boolean }) {
  return (
    <span className={small ? "avatar-sm" : "avatar"} style={{ background: user.color }} title={`${user.name} · ${presenceLabel(user.presence)}`}>
      <span className="avatar-initials" aria-hidden>{initials(user.name)}</span>
      <i className={`presence ${user.presence || "offline"}`} aria-hidden />
    </span>
  );
}

function Conversation(props: {
  state: CommunityState; channel: Channel; me: User; threadId: string | null; dividerAt: number | null; jumpId: string | null; typingName: string;
  huddleCount: number; inHuddle: boolean; draft: string;
  onDraft: (value: string) => void; onOpenChannel: (name: string) => void; onThread: (id: string | null) => void;
  onSend: (text: string, attachments: Attachment[], parentId: string | null, scheduleAt?: number) => void; onType: () => void;
  onReact: (id: string, emoji: string) => void;
  onVote: (messageId: string, optionId: string) => void;
  onClosePoll: (messageId: string) => void;
  onPin: (id: string) => void; onSave: (id: string) => void;
  onEdit: (id: string, text: string) => void; onDelete: (id: string) => void; onTask: (message: Message) => void;
  onRemind: (message: Message) => void; onCopy: (text: string, label: string) => void; onStar: () => void; onDetails: () => void; onSearch: () => void; onHuddle: () => void; onMeet: () => void; profileId: string;
  onSplit?: () => void;
  splitActive?: boolean;
  onHeaderMenu: (x: number, y: number) => void; onCloseSplit?: () => void; onOpenPerson: (user: User) => void; onUnread: (message: Message) => void;
  signatures?: SignDocument[];
  onOpenSign?: (docId: string) => void;
}) {
  const { state, channel, me } = props;
  const listRef = useRef<HTMLDivElement>(null);
  const jumped = useRef<string | null>(null);
  const [previewFile, setPreviewFile] = useState<Attachment | null>(null);
  const messages = state.messages.filter((message) => message.channelId === channel.id && !message.parentId);
  const members = state.users.filter((user) => channel.memberIds.includes(user.id));
  const pinnedFiles = state.messages
    .filter((message) => message.channelId === channel.id && message.pinned && !message.deleted)
    .flatMap((message) => message.attachments.map((file) => ({ file, message })));
  useEffect(() => {
    const node = props.jumpId ? listRef.current?.querySelector(`[data-msg="${props.jumpId}"]`) : null;
    if (node) return;
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length, channel.id, props.jumpId]);
  useEffect(() => {
    if (!props.jumpId || jumped.current === `${channel.id}:${props.jumpId}`) return;
    const node = listRef.current?.querySelector(`[data-msg="${props.jumpId}"]`);
    if (!(node instanceof HTMLElement)) return;
    jumped.current = `${channel.id}:${props.jumpId}`;
    node.scrollIntoView({ block: "center" });
    node.classList.add("jump");
    const timer = window.setTimeout(() => node.classList.remove("jump"), 1800);
    return () => window.clearTimeout(timer);
  }, [props.jumpId, channel.id, messages.length]);
  const starred = channel.starredBy.includes(me.id);
  return (
    <>
      {props.splitActive && props.onCloseSplit && (
        <div className="split-banner">
          <span>Vista dividida activa</span>
          <button className="ghost-btn" type="button" onClick={props.onCloseSplit}>Cerrar vista dividida</button>
        </div>
      )}
      <header className="channel-head">
        <div className="channel-head-top">
          <button className="header-name" type="button" onClick={(event) => props.onHeaderMenu(event.clientX, event.clientY)}>
            {channel.kind === "channel" ? (
              <span className={`header-hash${channel.id === "c-fichajes" || channel.name === "fichajes" ? " clock" : ""}`}>
                {channel.id === "c-fichajes" || channel.name === "fichajes"
                  ? <IconClock size={16} />
                  : channel.private ? <IconLock size={16} /> : <IconHash size={16} />}
              </span>
            ) : null}
            {channel.kind === "channel" ? channel.name : titleOf(channel, state.users, me.id)}
            <span className="caret">▾</span>
          </button>
          <div className="header-actions">
            <button className="icon-btn" type="button" title="Destacar" onClick={props.onStar}>{starred ? <IconStarFilled size={16} /> : <IconStar size={16} />}</button>
            <button className="members-pill" type="button" title="Miembros" onClick={props.onDetails}>{members.length}</button>
            <button className="huddle-btn" type="button" onClick={props.onHuddle}><IconVideo /> Reunión</button>
            <button className="meet-btn" type="button" onClick={props.onMeet}>Meet</button>
            {!props.splitActive && props.onSplit && (
              <button className="ghost-btn split-open-btn" type="button" title="Abrir vista dividida" onClick={props.onSplit}>
                <IconSplit size={15} /> Ver al lado
              </button>
            )}
            <button className="icon-btn" type="button" title="Buscar" onClick={props.onSearch}><IconSearch /></button>
            <button className="icon-btn" type="button" title="Más acciones" onClick={(event) => props.onHeaderMenu(event.clientX, event.clientY)}><IconMore size={16} /></button>
            {props.onCloseSplit && (
              <button className="ghost-btn split-close-btn" type="button" title="Cerrar vista dividida" onClick={props.onCloseSplit}>
                <IconClose size={15} /> Cerrar split
              </button>
            )}
          </div>
        </div>
        <div className="channel-tabs">
          <button type="button" className="on">Mensajes</button>
          <button type="button" onClick={() => props.onDetails()}>Añadir lienzo</button>
          {(() => {
            const area = (props.state.areas || []).find((item) => item.id === channel.areaId);
            const lead = props.state.users.find((user) => user.id === (channel.leadUserId || area?.leadUserId || ""));
            return lead ? <span className="topic-inline">Responsable: {lead.name}</span> : null;
          })()}
          {channel.topic ? <span className="topic-inline">{channel.topic}</span> : null}
        </div>
      </header>
      {channel.bookmarks.length > 0 && (
        <div className="bookmarks">
          {channel.bookmarks.map((bookmark) => <a key={bookmark.id} href={bookmark.href} target="_blank" rel="noreferrer">{bookmark.title}</a>)}
        </div>
      )}
      {pinnedFiles.length > 0 && (
        <div className="pinned-files" aria-label="Archivos fijados">
          <div className="pinned-files-label">Fijados</div>
          <div className="pinned-files-list">
            {pinnedFiles.map(({ file, message }) => (
              <button
                key={`${message.id}-${file.id}`}
                type="button"
                className="pinned-file"
                title="Doble clic para vista previa"
                onDoubleClick={() => setPreviewFile(file)}
              >
                <span className="pinned-file-thumb" aria-hidden>
                  <FileThumb file={file} />
                </span>
                <span className="pinned-file-name">{file.name}</span>
                <span className="pinned-file-action">Vista previa</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {props.huddleCount > 0 && (
        <div className="huddle-banner">
          <span>Reunión en curso · {props.huddleCount} {props.huddleCount === 1 ? "persona" : "personas"}</span>
          {!props.inHuddle && <button className="primary-btn" type="button" onClick={props.onHuddle}>Unirme</button>}
        </div>
      )}
      <div className="messages" ref={listRef}>
        {messages.length === 0 && (
          <div className="channel-welcome">
            <div className="channel-welcome-icon">
              {channel.id === "c-fichajes" || channel.name === "fichajes"
                ? <IconClock size={28} />
                : channel.kind === "channel" ? <IconHash size={28} /> : <IconAt size={28} />}
            </div>
            <h2>Todo el mundo forma parte de {titleOf(channel, state.users, me.id)}</h2>
            <p>{channel.description || channel.topic || "Este es el inicio de la conversación. Escribe el primer mensaje o invita al equipo."}</p>
            <div className="welcome-cards">
              <button type="button" className="welcome-card blue" onClick={props.onDetails}>
                <strong>Añade el manual del equipo</strong>
                <span>Documenta normas y contexto en los detalles del canal.</span>
              </button>
              <button type="button" className="welcome-card amber" onClick={() => props.onSend("¡Bienvenidos al canal! 👋", [], null)}>
                <strong>Personaliza un mensaje de bienvenida</strong>
                <span>Da la bienvenida con un primer mensaje.</span>
              </button>
              <button type="button" className="welcome-card violet" onClick={props.onDetails}>
                <strong>Invitar a compañeros</strong>
                <span>Añade personas desde los detalles del canal.</span>
              </button>
            </div>
          </div>
        )}
        {messages.length > 0 && (
          <div className="empty quiet">
            <h2>{titleOf(channel, state.users, me.id)}</h2>
            <p>{channel.description || "El inicio de esta conversación."}</p>
          </div>
        )}
        {messages.map((message, index) => {
          const previous = messages[index - 1];
          const replies = state.messages.filter((item) => item.parentId === message.id && !item.deleted).length;
          const showDivider = props.dividerAt != null && message.createdAt > props.dividerAt && (index === 0 || messages[index - 1].createdAt <= props.dividerAt);
          return (
            <div key={message.id}>
              {(!previous || !sameDay(previous.createdAt, message.createdAt)) && <div className="day">{formatDay(message.createdAt)}</div>}
              {showDivider && <div className="unread-line">Nuevo</div>}
              <MessageRow
                message={message}
                user={state.users.find((user) => user.id === message.userId)}
                users={state.users}
                me={me}
                saved={state.saved.some((item) => item.userId === me.id && item.messageId === message.id)}
                replies={replies}
                onOpenChannel={props.onOpenChannel}
                onThread={() => props.onThread(message.id)}
                onReact={props.onReact}
                onVote={props.onVote}
                onClosePoll={props.onClosePoll}
                onPin={props.onPin}
                onSave={props.onSave}
                onEdit={props.onEdit}
                onDelete={props.onDelete}
                onTask={() => props.onTask(message)}
                onRemind={() => props.onRemind(message)}
                onUnread={() => props.onUnread(message)}
                onCopy={(text, label) => props.onCopy(text, label)}
                onOpenPerson={props.onOpenPerson}
                profileId={props.profileId}
                signatures={props.signatures || state.signatures || []}
                onOpenSign={props.onOpenSign}
              />
            </div>
          );
        })}
      </div>
      <div className="typing">{props.typingName ? `${props.typingName} está escribiendo…` : ""}</div>
      <Composer users={state.users} placeholder={`Enviar un mensaje a ${titleOf(channel, state.users, me.id)}`} draft={props.draft} onDraft={props.onDraft} onType={props.onType} onSend={(text, attachments, scheduleAt) => props.onSend(text, attachments, null, scheduleAt)} />
      <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
    </>
  );
}

function MessageRow(props: {
  message: Message; user?: User; users: User[]; me: User; saved: boolean; replies: number;
  onOpenChannel: (name: string) => void; onThread: () => void; onReact: (id: string, emoji: string) => void;
  onVote: (messageId: string, optionId: string) => void;
  onClosePoll: (messageId: string) => void;
  onPin: (id: string) => void; onSave: (id: string) => void; onEdit: (id: string, text: string) => void;
  onDelete: (id: string) => void; onTask: () => void; onRemind: () => void; onUnread: () => void;
  onCopy: (text: string, label: string) => void; onOpenPerson: (user: User) => void; profileId: string;
  signatures?: SignDocument[];
  onOpenSign?: (docId: string) => void;
}) {
  const { message, user } = props;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.text);
  const [reactOpen, setReactOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const mine = message.userId === props.me.id;
  const signDoc = !message.deleted && props.onOpenSign
    ? resolveSignDocFromMessage({
      text: message.text,
      attachments: message.attachments || [],
      signatures: props.signatures || [],
      me: props.me,
    })
    : null;
  return (
    <article className="msg" data-msg={message.id}>
      {user ? <Avatar user={user} /> : <span className="avatar" />}
      <div>
        <div className="who">
          <button className="person-name" type="button" onClick={() => user && props.onOpenPerson(user)}>{user?.name || "Alguien"}</button>
          <span className="time">{formatTime(message.createdAt)}</span>
          {message.pinned && <span className="time">Fijado</span>}
        </div>
        {editing ? (
          <form onSubmit={(e) => { e.preventDefault(); props.onEdit(message.id, draft); setEditing(false); }}>
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} style={{ width: "100%", font: "inherit", borderRadius: 6, border: "1px solid var(--line)", padding: 8 }} />
            <button className="primary-btn" type="submit">Guardar</button>
            <button className="ghost-btn" type="button" onClick={() => setEditing(false)}>Cancelar</button>
          </form>
        ) : (
          <div className={message.deleted ? "body deleted" : "body"}>
            {message.deleted
              ? "Este mensaje fue eliminado."
              : message.poll
                ? null
                : renderRich(message.text, props.users, props.onOpenChannel, props.me)}
            {message.editedAt && !message.deleted && !message.poll && <span className="edited">(editado)</span>}
          </div>
        )}
        {!message.deleted && message.poll && (
          <PollCard
            poll={message.poll}
            me={props.me}
            users={props.users}
            mine={mine}
            onVote={(optionId) => props.onVote(message.id, optionId)}
            onClose={() => props.onClosePoll(message.id)}
          />
        )}
        {!message.deleted && signDoc && props.onOpenSign && (
          <SignRequestCard
            doc={signDoc}
            me={props.me}
            attachment={message.attachments?.[0] || null}
            onOpen={props.onOpenSign}
          />
        )}
        {!message.deleted && !signDoc && <Attachments files={message.attachments} />}
        {!message.deleted && signDoc && message.attachments.length > 1 && (
          <Attachments files={message.attachments.slice(1)} />
        )}
        {!message.deleted && !message.poll && <GoogleUnfurls text={message.text} profileId={props.profileId} />}
        {message.reactions.length > 0 && (
          <div className="reactions">
            {message.reactions.map((reaction) => (
              <button key={reaction.emoji} type="button" className={reaction.userIds.includes(props.me.id) ? "on" : ""} onClick={() => props.onReact(message.id, reaction.emoji)}>{reaction.emoji} {reaction.userIds.length}</button>
            ))}
          </div>
        )}
        {props.replies > 0 && <button className="reply-chip" type="button" onClick={props.onThread}>{props.replies} {props.replies === 1 ? "comentario" : "comentarios"}</button>}
      </div>
      {!message.deleted && (
        <div className="hover-actions">
          <button type="button" title="Reaccionar" onClick={() => setReactOpen((v) => !v)}><IconSmile size={15} /></button>
          <button type="button" title="Comentar en hilo" onClick={props.onThread}><IconReply size={15} /></button>
          <button type="button" title="Guardar para más tarde" onClick={() => props.onSave(message.id)}>{props.saved ? <IconStarFilled size={15} /> : <IconStar size={15} />}</button>
          <button type="button" title="Más acciones" onMouseDown={(event) => { event.preventDefault(); event.stopPropagation(); setMoreOpen((open) => !open); setReactOpen(false); }}><IconMore size={15} /></button>
          {reactOpen && <span className="emoji-pop" style={{ position: "absolute", top: 28, right: 0 }}>{EMOJIS.slice(0, 8).map((emoji) => <button key={emoji} type="button" onClick={() => { props.onReact(message.id, emoji); setReactOpen(false); }}>{emoji}</button>)}</span>}
          {moreOpen && (
            <div className="ctx msg-menu" onMouseDown={(event) => event.stopPropagation()}>
              <button type="button" onMouseDown={(event) => { event.preventDefault(); props.onUnread(); setMoreOpen(false); }}>Marcar como no leído</button>
              <button type="button" onMouseDown={(event) => { event.preventDefault(); props.onRemind(); setMoreOpen(false); }}>Recordarme en 1 hora</button>
              <button type="button" onMouseDown={(event) => { event.preventDefault(); props.onCopy(`${location.href.split("#")[0]}#channel=${message.channelId}&msg=${message.id}`, "Enlace copiado"); setMoreOpen(false); }}>Copiar enlace</button>
              <button type="button" onMouseDown={(event) => { event.preventDefault(); props.onCopy(stripSignMarker(message.text), "Texto copiado"); setMoreOpen(false); }}>Copiar texto</button>
              <button type="button" onMouseDown={(event) => { event.preventDefault(); props.onPin(message.id); setMoreOpen(false); }}>{message.pinned ? "Quitar fijado" : "Fijar al canal"}</button>
              <button type="button" onMouseDown={(event) => { event.preventDefault(); props.onTask(); setMoreOpen(false); }}>Crear tarea</button>
              {mine && <button type="button" onMouseDown={(event) => { event.preventDefault(); setEditing(true); setMoreOpen(false); }}>Editar mensaje</button>}
              {mine && <button type="button" className="danger" onMouseDown={(event) => { event.preventDefault(); props.onDelete(message.id); setMoreOpen(false); }}>Eliminar mensaje</button>}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function Thread(props: { state: CommunityState; me: User; parentId: string; draft: string; onDraft: (value: string) => void; onClose: () => void; onSend: (text: string, attachments: Attachment[], scheduleAt?: number) => void; onReact: (id: string, emoji: string) => void }) {
  const parent = props.state.messages.find((message) => message.id === props.parentId);
  if (!parent) return null;
  const replies = props.state.messages.filter((message) => message.parentId === props.parentId && !message.deleted);
  const author = props.state.users.find((user) => user.id === parent.userId);
  return (
    <aside className="thread">
      <header className="header"><h1>Hilo</h1><button className="icon-btn" type="button" onClick={props.onClose} aria-label="Cerrar hilo"><IconClose size={16} /></button></header>
      <div className="subhead">{replies.length} {replies.length === 1 ? "respuesta" : "respuestas"}</div>
      <div className="thread-list">
        <article className="msg">
          {author && <Avatar user={author} />}
          <div>
            <div className="who"><strong>{author?.name}</strong><span className="time">{formatTime(parent.createdAt)}</span></div>
            <div className="body">{parent.deleted ? "Este mensaje fue eliminado." : renderRich(parent.text, props.state.users, undefined, props.me)}</div>
            {!parent.deleted && <Attachments files={parent.attachments} />}
          </div>
        </article>
        {replies.map((message) => {
          const user = props.state.users.find((item) => item.id === message.userId);
          return (
            <article className="msg" key={message.id}>
              {user && <Avatar user={user} />}
              <div>
                <div className="who"><strong>{user?.name}</strong><span className="time">{formatTime(message.createdAt)}</span></div>
                <div className="body">{renderRich(message.text, props.state.users, undefined, props.me)}</div>
                {!message.deleted && <Attachments files={message.attachments} />}
                <div className="reactions">
                  {message.reactions.map((reaction) => (
                    <button key={reaction.emoji} type="button" onClick={() => props.onReact(message.id, reaction.emoji)}>{reaction.emoji} {reaction.userIds.length}</button>
                  ))}
                  <button type="button" className="reply-chip" onClick={() => props.onReact(message.id, "👍")}>👍</button>
                  <button type="button" className="reply-chip" onClick={() => props.onReact(message.id, "👀")}>👀</button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <Composer users={props.state.users} placeholder="Responder en el hilo" draft={props.draft} onDraft={props.onDraft} onSend={props.onSend} />
    </aside>
  );
}

function Details(props: {
  state: CommunityState; channel: Channel; me: User; focus: "topic" | "members"; onClose: () => void;
  onRename: () => void; onTopic: (topic: string) => void; onDescription: (description: string) => void;
  onInvite: (userId: string) => void; onRemoveMember: (userId: string) => void; onLeave: () => void; onDelete: () => void;
  onBookmark: (title: string, href: string) => void; onRemoveBookmark: (id: string) => void; onOpenMessage: (id: string) => void;
  onTogglePrivate?: () => void;
  onSetLead?: (userId: string | null) => void;
}) {
  const [title, setTitle] = useState("");
  const [href, setHref] = useState("https://");
  const membersRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (props.focus === "members") membersRef.current?.scrollIntoView({ block: "start" });
  }, [props.focus, props.channel.id]);
  const members = props.state.users.filter((user) => props.channel.memberIds.includes(user.id));
  const outsiders = props.state.users.filter((user) => !props.channel.memberIds.includes(user.id));
  const pins = props.state.messages.filter((message) => message.channelId === props.channel.id && message.pinned && !message.deleted);
  const canManageMembers = props.channel.kind === "group" || (props.channel.kind === "channel" && props.channel.private);
  const area = (props.state.areas || []).find((item) => item.id === props.channel.areaId);
  const leadId = props.channel.leadUserId || area?.leadUserId || null;
  const lead = leadId ? props.state.users.find((user) => user.id === leadId) : null;
  const people = props.state.users.filter((user) => user.role !== "system");
  return (
    <aside className="details">
      <header className="header"><h1>Detalles</h1><button className="icon-btn" type="button" onClick={props.onClose} aria-label="Cerrar"><IconClose size={16} /></button></header>
      <div className="sidebar-scroll">
        <div className="block">
          <h3>Nombre</h3>
          <button className="topic" type="button" onClick={props.onRename}>{titleOf(props.channel, props.state.users, props.me.id)}</button>
          <h3 style={{ marginTop: 12 }}>Tema</h3>
          <button className="topic" type="button" onClick={() => { const topic = window.prompt("Tema", props.channel.topic); if (topic != null) props.onTopic(topic); }}>{props.channel.topic || "Añadir un tema"}</button>
          <h3 style={{ marginTop: 12 }}>Descripción</h3>
          <button className="topic" type="button" onClick={() => { const description = window.prompt("Descripción", props.channel.description || ""); if (description != null) props.onDescription(description); }}>{props.channel.description || "Añadir descripción"}</button>
          {area && <p className="meta" style={{ marginTop: 10 }}>Área: {area.name}</p>}
          {props.channel.kind === "channel" && props.channel.id !== "c-general" && props.onTogglePrivate && (
            <button className="ghost-btn" type="button" style={{ marginTop: 10 }} onClick={props.onTogglePrivate}>
              {props.channel.private ? "Hacer público" : "Hacer privado"}
            </button>
          )}
        </div>
        {props.channel.kind === "channel" && props.onSetLead && (
          <div className="block">
            <h3>Responsable del área</h3>
            {lead ? (
              <div className="member">
                <Avatar user={lead} small />
                <span>{lead.name}</span>
                <span className="time">responsable</span>
              </div>
            ) : (
              <p className="meta">Sin responsable asignado.</p>
            )}
            <label className="field" style={{ marginTop: 8 }}>Asignar
              <select
                value={leadId || ""}
                onChange={(e) => props.onSetLead?.(e.target.value || null)}
                style={{ height: 32, borderRadius: 6, border: "1px solid var(--line)", font: "inherit" }}
              >
                <option value="">Sin responsable</option>
                {people.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
              </select>
            </label>
          </div>
        )}
        <div className="block" ref={membersRef}>
          <h3>Miembros · {members.length}</h3>
          {members.map((user) => (
            <div key={user.id} className="member">
              <Avatar user={user} small />
              <span>{user.name}{leadId === user.id ? " · responsable" : ""}</span>
              <span className="time">{user.presence === "online" ? "en línea" : user.title}</span>
              {canManageMembers && user.id !== props.me.id && (
                <button className="icon-btn" type="button" title="Quitar" onClick={() => props.onRemoveMember(user.id)}><IconClose size={14} /></button>
              )}
            </div>
          ))}
          {(props.channel.kind === "channel" || props.channel.kind === "group") && outsiders.length > 0 && (
            <label className="field" style={{ marginTop: 8 }}>Invitar
              <select defaultValue="" onChange={(e) => { if (e.target.value) props.onInvite(e.target.value); e.target.value = ""; }} style={{ height: 32, borderRadius: 6, border: "1px solid var(--line)", font: "inherit" }}>
                <option value="">Elegir persona</option>
                {outsiders.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
              </select>
            </label>
          )}
        </div>
        <div className="block">
          <h3>Mensajes fijados</h3>
          {pins.length === 0 && <p>No hay mensajes fijados.</p>}
          {pins.map((message) => (
            <div key={message.id} className="pin-card">
              <button className="search-hit" type="button" onClick={() => props.onOpenMessage(message.id)}>
                <p>{message.text || "(archivo fijado)"}</p>
              </button>
              {message.attachments?.length > 0 && <Attachments files={message.attachments} />}
            </div>
          ))}
        </div>
        <div className="block">
          <h3>Marcadores</h3>
          {props.channel.bookmarks.map((bookmark) => (
            <div key={bookmark.id} className="member"><a href={bookmark.href} target="_blank" rel="noreferrer">{bookmark.title}</a><button className="icon-btn" type="button" onClick={() => props.onRemoveBookmark(bookmark.id)} aria-label="Quitar"><IconClose size={14} /></button></div>
          ))}
          <form onSubmit={(e) => { e.preventDefault(); props.onBookmark(title, href); setTitle(""); }}>
            <label className="field">Título<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
            <label className="field">Enlace<input value={href} onChange={(e) => setHref(e.target.value)} /></label>
            <button className="ghost-btn" type="submit">Añadir marcador</button>
          </form>
        </div>
        {props.channel.id !== "c-general" && (
          <div className="block" style={{ display: "grid", gap: 8 }}>
            {props.channel.kind !== "dm" && <button className="ghost-btn" type="button" onClick={props.onLeave}>{props.channel.kind === "group" ? "Salir del grupo" : "Salir del canal"}</button>}
            <button className="ghost-btn" type="button" style={{ color: "var(--danger)" }} onClick={props.onDelete}>{props.channel.kind === "channel" ? "Eliminar canal" : "Eliminar conversación"}</button>
          </div>
        )}
      </div>
    </aside>
  );
}

function People({ state, me, onChat }: { state: CommunityState; me: User; onChat: (id: string) => void }) {
  return (
    <section className="panel">
      <h2>Personas</h2>
      <p className="lead">Directorio del espacio. Abre un mensaje directo desde la ficha.</p>
      <div className="cards">
        {state.users.map((user) => (
          <article key={user.id} className="card">
            <div className="member"><Avatar user={user} /><div><strong>{user.statusEmoji} {user.name}</strong><div className="meta">{user.title} · {user.presence === "online" ? "en línea" : "desconectado"}</div>{user.status && <div>{user.status}</div>}</div></div>
            {user.id !== me.id && <button className="ghost-btn" type="button" onClick={() => onChat(user.id)}>Mensaje</button>}
          </article>
        ))}
      </div>
    </section>
  );
}

function Preferences({ prefs, onChange }: { prefs: Prefs; onChange: (prefs: Prefs) => void }) {
  return (
    <section className="panel">
      <h2>Preferencias</h2>
      <p className="lead">Densidad y avisos de este equipo.</p>
      <label className="member"><input type="checkbox" checked={prefs.compact} onChange={(e) => onChange({ ...prefs, compact: e.target.checked })} /> Densidad compacta</label>
      <label className="member"><input type="checkbox" checked={prefs.notify} onChange={(e) => onChange({ ...prefs, notify: e.target.checked })} /> Notificaciones de escritorio</label>
      <label className="member"><input type="checkbox" checked={prefs.labels} onChange={(e) => onChange({ ...prefs, labels: e.target.checked })} /> Iconos con texto en la barra</label>
      <p className="lead">Comandos: /vm, /entrar, /salir, /horas, /firmar, /firmas, /poll, /rename, /topic, /desc, /status, /me, /shrug, /remind 30m texto, /invitar Nombre.</p>
    </section>
  );
}

function Search({ state, me, query, setQuery, onClose, onOpen }: { state: CommunityState; me: User; query: string; setQuery: (value: string) => void; onClose: () => void; onOpen: (message: Message) => void }) {
  const q = query.trim().toLowerCase();
  const hits = state.messages.filter((message) => !message.deleted && message.text.toLowerCase().includes(q)).slice(0, 20);
  const people = state.users.filter((user) => user.name.toLowerCase().includes(q));
  const channels = state.channels.filter((channel) => channel.memberIds.includes(me.id) && channel.name.toLowerCase().includes(q));
  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div className="modal wide" onMouseDown={(e) => e.stopPropagation()}>
        <h2>Buscar</h2>
        <input className="search-input" autoFocus placeholder="Mensajes, personas o canales" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div style={{ marginTop: 10, maxHeight: 380, overflow: "auto" }}>
          {q && channels.map((channel) => <div key={channel.id} className="search-hit"><b>#{channel.name}</b><p>{channel.topic}</p></div>)}
          {q && people.map((user) => <div key={user.id} className="search-hit"><b>{user.name}</b><p>{user.title}</p></div>)}
          {q && hits.map((message) => {
            const user = state.users.find((item) => item.id === message.userId);
            return <button key={message.id} className="search-hit" type="button" onClick={() => onOpen(message)}><b>{user?.name}</b><p>{message.text}</p></button>;
          })}
          {q && !hits.length && !people.length && !channels.length && <p>Sin resultados.</p>}
        </div>
      </div>
    </div>
  );
}

function WorkspaceDialog(props: {
  mode: "create" | "rename";
  initialName: string;
  onClose: () => void;
  onSubmit: (name: string) => void;
}) {
  const [name, setName] = useState(props.initialName);
  return (
    <div className="modal-back" onMouseDown={props.onClose}>
      <form
        className="modal"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          const next = name.trim();
          if (!next) return;
          props.onSubmit(next);
        }}
      >
        <h2>{props.mode === "create" ? "Crear espacio de trabajo" : "Renombrar espacio"}</h2>
        <p className="modal-lead">
          {props.mode === "create"
            ? "Tendrás canales propios, onboarding y el mismo equipo Finext."
            : "Cambia el nombre visible de este espacio."}
        </p>
        <label className="field">
          Nombre
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
            placeholder="Equipo comercial"
            maxLength={60}
          />
        </label>
        <div className="modal-actions">
          <button className="ghost-btn" type="button" onClick={props.onClose}>Cancelar</button>
          <button className="primary-btn" type="submit" disabled={!name.trim()}>
            {props.mode === "create" ? "Crear espacio" : "Guardar"}
          </button>
        </div>
      </form>
    </div>
  );
}

function CreateChannel({ onClose, onCreate }: { onClose: () => void; onCreate: (name: string, topic: string, description: string, isPrivate: boolean) => void }) {
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [isPrivate, setPrivate] = useState(false);
  return (
    <div className="modal-back" onMouseDown={onClose}>
      <form className="modal" onMouseDown={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); onCreate(name, topic, description, isPrivate); }}>
        <h2>Crear canal</h2>
        <label className="field">Nombre<input value={name} onChange={(e) => setName(e.target.value)} placeholder="lanzamiento" autoFocus /></label>
        <label className="field">Tema<input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="De qué trata el canal" /></label>
        <label className="field">Descripción<input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Contexto para el equipo" /></label>
        <label className="member"><input type="checkbox" checked={isPrivate} onChange={(e) => setPrivate(e.target.checked)} /> Privado. Solo entra quien invites.</label>
        <div className="modal-actions"><button className="ghost-btn" type="button" onClick={onClose}>Cancelar</button><button className="primary-btn" type="submit">Crear</button></div>
      </form>
    </div>
  );
}

function NewMessage({ users, onClose, onStart }: { users: User[]; onClose: () => void; onStart: (ids: string[], name?: string) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [groupName, setGroupName] = useState("");
  const toggle = (id: string) => setPicked((curr) => curr.includes(id) ? curr.filter((item) => item !== id) : [...curr, id]);
  return (
    <div className="modal-back" onMouseDown={onClose}>
      <form className="modal" onMouseDown={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (picked.length) onStart(picked, picked.length > 1 ? groupName.trim() || undefined : undefined); }}>
        <h2>Nuevo mensaje</h2>
        <p className="lead">Elige una persona para un directo, o varias para un grupo.</p>
        {picked.length > 1 && (
          <label className="field">Nombre del grupo<input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Equipo producto" /></label>
        )}
        {users.map((user) => <label key={user.id} className="member"><input type="checkbox" checked={picked.includes(user.id)} onChange={() => toggle(user.id)} />{user.name}</label>)}
        <div className="modal-actions"><button className="ghost-btn" type="button" onClick={onClose}>Cancelar</button><button className="primary-btn" type="submit">Abrir</button></div>
      </form>
    </div>
  );
}

function ProfileModal({
  user,
  people,
  onClose,
  onSave,
}: {
  user: User;
  people: User[];
  onClose: () => void;
  onSave: (patch: {
    name: string;
    title: string;
    status: string;
    statusEmoji: string;
    birthday: string;
    hireDate: string;
    coverUserId: string | null;
  }) => void;
}) {
  const [name, setName] = useState(user.name);
  const [title, setTitle] = useState(user.title);
  const [status, setStatus] = useState(user.status);
  const [statusEmoji, setEmoji] = useState(user.statusEmoji || "💬");
  const [birthday, setBirthday] = useState(user.birthday || "");
  const [hireDate, setHireDate] = useState(user.hireDate || "");
  const [coverUserId, setCover] = useState(user.coverUserId || "");
  return (
    <div className="modal-back" onMouseDown={onClose}>
      <form
        className="modal"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            name,
            title,
            status,
            statusEmoji,
            birthday,
            hireDate,
            coverUserId: coverUserId || null,
          });
        }}
      >
        <h2>Tu perfil</h2>
        <label className="field">Nombre<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field">Puesto<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="field">Estado<input value={status} onChange={(e) => setStatus(e.target.value)} placeholder="En una reunión" /></label>
        <div className="field">Emoji de estado<div className="colors">{["💬", "🗓️", "🏠", "🌴", "🤒", "🎧"].map((emoji) => <button key={emoji} type="button" className={emoji === statusEmoji ? "on" : ""} onClick={() => setEmoji(emoji)}>{emoji}</button>)}</div></div>
        <label className="field">Cumpleaños<input type="date" value={/^\d{4}-\d{2}-\d{2}$/.test(birthday) ? birthday : ""} onChange={(e) => setBirthday(e.target.value)} /></label>
        <label className="field">Aniversario en Finext<input type="date" value={hireDate} onChange={(e) => setHireDate(e.target.value)} /></label>
        <label className="field">Quién te cubre
          <select value={coverUserId} onChange={(e) => setCover(e.target.value)}>
            <option value="">Sin cobertura</option>
            {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </label>
        <div className="modal-actions"><button className="ghost-btn" type="button" onClick={onClose}>Cancelar</button><button className="primary-btn" type="submit">Guardar</button></div>
      </form>
    </div>
  );
}

function Help({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <h2>Atajos y comandos</h2>
        <p>Ctrl+K buscar · Ctrl+Mayús+D barra lateral · Ctrl+/ esta ayuda · Esc cierra paneles · Enter envía · Mayús+Enter salto de línea.</p>
        <p>/vm · /entrar · /salir · /horas [@persona] · /firmar · /firmas · /poll pregunta | A | B · /rename · /topic · /desc · /status · /me · /shrug · /remind 30m texto · /invitar Nombre</p>
        <p>/gdoc título · /gsheet título · /gmeet título · /gevento título · /gtarea título</p>
        <div className="modal-actions"><button className="primary-btn" type="button" onClick={onClose}>Cerrar</button></div>
      </div>
    </div>
  );
}

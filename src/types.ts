export type Presence = "online" | "away" | "offline";

export type User = {
  id: string;
  name: string;
  title: string;
  color: string;
  presence: Presence;
  status: string;
  statusEmoji: string;
  phone: string;
  tz: string;
  email?: string;
  role?: string;
};

export type WorkspaceSummary = {
  id: string;
  name: string;
  memberIds: string[];
};

export type Bookmark = { id: string; title: string; href: string };

export type ChannelKind = "channel" | "dm" | "group";

export type Channel = {
  id: string;
  name: string;
  displayName?: string;
  topic: string;
  description: string;
  kind: ChannelKind;
  private: boolean;
  memberIds: string[];
  starredBy: string[];
  bookmarks: Bookmark[];
  canvas: string;
  leadUserId?: string | null;
  areaId?: string | null;
};

export type OrgArea = {
  id: string;
  name: string;
  leadUserId: string | null;
  channelIds: string[];
};

export type VaultEntry = {
  id: string;
  title: string;
  username: string;
  url: string;
  folder: string;
  tags: string[];
  /** Ciphertext AES-GCM: iv.base64data */
  secret: string;
  createdAt: number;
  updatedAt: number;
  createdBy: string;
  updatedBy: string;
};

export type VaultState = {
  salt: string;
  verifier: string;
  accessUserIds: string[];
  entries: VaultEntry[];
  denied?: boolean;
};

export type SignSignerStatus = "pending" | "signed" | "declined";
export type SignDocStatus = "draft" | "sent" | "completed" | "cancelled";

export type SignSigner = {
  id: string;
  userId: string | null;
  email: string;
  name: string;
  status: SignSignerStatus;
  signedAt: number | null;
  signatureDataUrl: string | null;
  order: number;
};

export type SignDocument = {
  id: string;
  title: string;
  channelId: string | null;
  messageId: string | null;
  fileName: string;
  mime: string;
  dataUrl: string;
  status: SignDocStatus;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
  signers: SignSigner[];
  note: string;
};

export type Attachment = {
  id: string;
  name: string;
  mime: string;
  dataUrl: string;
};

export type Reaction = { emoji: string; userIds: string[] };

export type Message = {
  id: string;
  channelId: string;
  parentId: string | null;
  userId: string;
  text: string;
  createdAt: number;
  editedAt: number | null;
  deleted: boolean;
  reactions: Reaction[];
  attachments: Attachment[];
  pinned: boolean;
};

export type TaskStatus = "todo" | "doing" | "done";

export type TaskComment = {
  id: string;
  userId: string;
  text: string;
  createdAt: number;
};

export type Task = {
  id: string;
  title: string;
  detail: string;
  status: TaskStatus;
  assigneeId: string | null;
  due: string | null;
  channelId: string | null;
  comments: TaskComment[];
  createdAt: number;
};

export type SavedItem = { userId: string; messageId: string };

export type Reminder = {
  id: string;
  userId: string;
  text: string;
  at: number;
  messageId: string | null;
  done: boolean;
};

export type ListItem = {
  id: string;
  text: string;
  done: boolean;
  assigneeId: string | null;
};

export type TeamList = {
  id: string;
  title: string;
  channelId: string | null;
  ownerId: string;
  items: ListItem[];
  createdAt: number;
};

export type Workflow = {
  id: string;
  name: string;
  trigger: string;
  channelId: string | null;
  steps: string[];
  enabled: boolean;
  ownerId: string;
  createdAt: number;
  runs: number;
};

export type Clip = {
  id: string;
  title: string;
  channelId: string | null;
  userId: string;
  note: string;
  dataUrl: string;
  mime: string;
  createdAt: number;
};

export type ScheduledMessage = {
  id: string;
  channelId: string;
  parentId: string | null;
  userId: string;
  text: string;
  attachments: Attachment[];
  at: number;
  sent: boolean;
};

export type CommunityState = {
  version: 2 | 3;
  users: User[];
  channels: Channel[];
  messages: Message[];
  tasks: Task[];
  reads: Record<string, number>;
  saved: SavedItem[];
  reminders: Reminder[];
  lists?: TeamList[];
  workflows?: Workflow[];
  clips?: Clip[];
  scheduled?: ScheduledMessage[];
  areas?: OrgArea[];
  vault?: VaultState | null;
  signatures?: SignDocument[];
  workspaces?: WorkspaceSummary[];
  activeWorkspaceId?: string;
  dbError?: string | null;
  dbSyncedAt?: number | null;
};

export type Profile = {
  id: string;
  name: string;
  color: string;
  title: string;
  email?: string;
};

export type HuddleMap = Record<string, string[]>;

export type RtcPayload =
  | { kind: "offer"; sdp: string }
  | { kind: "answer"; sdp: string }
  | { kind: "candidate"; candidate: RTCIceCandidateInit }
  | { kind: "bye" };

export type NetEvent =
  | { type: "snapshot"; state: CommunityState }
  | { type: "typing"; channelId: string; userId: string }
  | { type: "huddles"; rooms: HuddleMap }
  | { type: "rtc"; from: string; to: string; data: RtcPayload }
  | { type: "auth.error"; error: string }
  | { type: "search.results"; q: string; hits: { id: string; channelId: string; userId: string; text: string; createdAt: number }[] };

export type FinextStaff = {
  id: string;
  name: string;
  email: string;
  title: string;
  role: string;
  color: string;
};

export type GoogleStatus = {
  configured: boolean;
  connected: boolean;
  email?: string;
  name?: string;
  error?: string;
};

export type GoogleAppId = "calendar" | "drive" | "docs" | "sheets" | "meet" | "tasks";
export type EmbedName = "google" | "outlook" | "finext" | "tucoxe" | "trello" | "drawio";
export type WorkspaceAppId = GoogleAppId | "outlook" | "finext" | "tucoxe" | "trello" | "drawio";

export type FinextBridge = {
  pickAttachment: () => Promise<Attachment | { error: string } | null>;
  notify: (title: string, body: string) => void;
  openWindow: (channelId: string) => void;
  platform: string;
  staff: () => Promise<{ users: FinextStaff[]; error?: string }>;
  login: (email: string, password: string) => Promise<{ user?: Profile & { role?: string }; error?: string }>;
  embed: {
    show: (payload: { name?: EmbedName; url: string; bounds?: { x: number; y: number; width: number; height: number } }) => Promise<{ name?: string; url: string; title: string; back: boolean; forward: boolean }>;
    bounds: (payload: { name?: EmbedName; x: number; y: number; width: number; height: number } | { name?: EmbedName; bounds: { x: number; y: number; width: number; height: number } }) => Promise<void>;
    hide: (name?: EmbedName) => Promise<void>;
    back: (name?: EmbedName) => Promise<void>;
    forward: (name?: EmbedName) => Promise<void>;
    reload: (name?: EmbedName) => Promise<void>;
    load: (url: string, name?: EmbedName) => Promise<void>;
    state: (name?: EmbedName) => Promise<{ name?: string; url: string; title: string; back: boolean; forward: boolean }>;
    onNav: (callback: (data: { name?: string; url: string; title: string; back: boolean; forward: boolean }) => void) => () => void;
  };
  google: {
    status: (profileId: string) => Promise<GoogleStatus>;
    connect: (profileId: string) => Promise<GoogleStatus>;
    disconnect: (profileId: string) => Promise<GoogleStatus>;
    setClient: (clientId: string, clientSecret: string) => Promise<{ configured: boolean; error?: string }>;
    importClient: () => Promise<{ configured: boolean; error?: string }>;
    call: (profileId: string, action: string, payload?: Record<string, unknown>) => Promise<Record<string, unknown>>;
    openChromeLogin: (continueUrl?: string) => Promise<{ ok: boolean; error?: string; watching?: boolean }>;
    importChromeSession: () => Promise<{ ok: boolean; count: number; error?: string; waiting?: boolean }>;
    waitChromeSession: () => Promise<{ ok: boolean; count: number; error?: string }>;
    onChromeSession: (callback: (data: { state: string; count?: number; error?: string }) => void) => () => void;
    onChromeStatus: (callback: (data: { state: string; count?: number; error?: string }) => void) => () => void;
  };
};

export type Rail = "home" | "dms" | "activity" | "files" | "later" | "more";
export type MoreView = "tasks" | "canvas" | "lists" | "workflows" | "clips" | "people" | "prefs" | "admin" | "vault" | "sign";

declare global {
  interface Window {
    finext?: FinextBridge;
  }
}

const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");
const { fetchFinextStaff } = require("./finext-users.cjs");
const { ensureBot, ensureOnboarding } = require("./onboarding.cjs");
const { ensureOrgStructure, ensureVoiceChannels } = require("./org-structure.cjs");
const {
  ensureAttendanceBot,
  ensureAttendanceChannel,
  clockIn,
  clockOut,
} = require("./attendance.cjs");
const {
  blankAccess,
  ensureTeamCollections,
  applyTeamOp,
  publicTeamSlice,
  runBirthdayPosts,
} = require("./team-modules.cjs");
const { refreshOkrs, refreshCommunityOkrs } = require("./okr-engine.cjs");

const PORT = Number(process.env.FINEEXT_HUB_PORT || process.env.PORT || 47910);
const HOST = process.env.FINEEXT_HUB_HOST || "127.0.0.1";

function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function slug(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

function blankMessage(partial) {
  return {
    id: uid("m"),
    parentId: null,
    editedAt: null,
    deleted: false,
    reactions: [],
    attachments: [],
    pinned: false,
    poll: null,
    createdAt: Date.now(),
    ...partial,
  };
}

function normalizePollOptions(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const cleaned = [];
  const seen = new Set();
  for (const item of list) {
    const text = String(item || "").trim().slice(0, 120);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push({ id: uid("po"), text, voterIds: [] });
    if (cleaned.length >= 10) break;
  }
  return cleaned;
}

function emptyWorkspace(name, memberIds) {
  const ids = [...memberIds];
  const spaceId = uid("ws");
  return {
    id: spaceId,
    name: name || "Finext",
    memberIds: ids,
    channels: [
      {
        id: "c-general",
        name: "general",
        topic: "Anuncios y coordinación del equipo",
        description: "Canal principal del espacio de trabajo.",
        kind: "channel",
        private: false,
        memberIds: ids,
        starredBy: [],
        bookmarks: [],
        canvas: "",
      },
    ],
    messages: [],
    tasks: [],
    reads: {},
    saved: [],
    reminders: [],
    lists: [],
    workflows: [],
    clips: [],
    scheduled: [],
    areas: [],
    vault: { salt: "", verifier: "", accessUserIds: [], entries: [] },
    signatures: [],
    attendance: [],
    access: blankAccess(),
    absences: [],
    approvals: [],
    kbPages: [],
    announcements: [],
    incidents: [],
    releases: [],
    okrs: [],
    __birthdaysPosted: {},
  };
}

function blankVault() {
  return { salt: "", verifier: "", accessUserIds: [], entries: [] };
}

function packState(users, workspaces, activeWorkspaceId) {
  const active = workspaces.find((item) => item.id === activeWorkspaceId) || workspaces[0];
  return {
    version: 3,
    users,
    workspaces: workspaces.map((item) => ({ id: item.id, name: item.name, memberIds: item.memberIds })),
    activeWorkspaceId: active.id,
    channels: active.channels,
    messages: active.messages,
    tasks: active.tasks,
    reads: active.reads,
    saved: active.saved,
    reminders: active.reminders,
    lists: active.lists || [],
    workflows: active.workflows || [],
    clips: active.clips || [],
    scheduled: active.scheduled || [],
    areas: active.areas || [],
    vault: active.vault || blankVault(),
    signatures: active.signatures || [],
    attendance: active.attendance || [],
    access: active.access || blankAccess(),
    absences: active.absences || [],
    approvals: active.approvals || [],
    kbPages: active.kbPages || [],
    announcements: active.announcements || [],
    incidents: active.incidents || [],
    releases: active.releases || [],
    okrs: active.okrs || [],
    __birthdaysPosted: active.__birthdaysPosted || {},
    _workspaces: workspaces,
  };
}

function isMockUsers(users) {
  return (users || []).some((user) => /^u-(ana|carlos|lucia|pedro|marta)$/.test(user.id) || /^u-[0-9a-f-]{8,}$/i.test(user.id) && user.id.length < 40 && !user.email);
}

async function createHub(userDataDir) {
  const file = path.join(userDataDir, "workspace.json");
  fs.mkdirSync(userDataDir, { recursive: true });

  const staffResult = await fetchFinextStaff(userDataDir);
  const staffUsers = staffResult.users || [];
  const staffIds = staffUsers.map((user) => user.id);

  let workspaces = [];
  let activeWorkspaceId = "";
  let users = staffUsers;

  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    if (parsed.version === 3 && Array.isArray(parsed._workspaces) && parsed._workspaces.length) {
      workspaces = parsed._workspaces;
      activeWorkspaceId = parsed.activeWorkspaceId || workspaces[0].id;
      const extras = new Map((parsed.users || []).map((user) => [user.id, user]));
      users = staffUsers.length
        ? staffUsers.map((user) => {
          const prev = extras.get(user.id);
          if (!prev) return user;
          return {
            ...user,
            birthday: prev.birthday || "",
            hireDate: prev.hireDate || "",
            coverUserId: prev.coverUserId || null,
            phone: user.phone || prev.phone || "",
            status: prev.status || user.status || "",
            statusEmoji: prev.statusEmoji || user.statusEmoji || "",
          };
        })
        : (parsed.users || []).filter((user) => !isMockUsers([user]));
    } else if (parsed.version === 2 && !isMockUsers(parsed.users)) {
      workspaces = [{
        id: uid("ws"),
        name: "Finext",
        memberIds: (parsed.users || []).map((user) => user.id),
        channels: parsed.channels || [],
        messages: parsed.messages || [],
        tasks: parsed.tasks || [],
        reads: parsed.reads || {},
        saved: parsed.saved || [],
        reminders: parsed.reminders || [],
      }];
      activeWorkspaceId = workspaces[0].id;
      users = staffUsers.length ? staffUsers : parsed.users;
    }
  } catch {
    workspaces = [];
  }

  if (!staffUsers.length && staffResult.error) {
    console.error("Finext users:", staffResult.error);
  }

  if (!workspaces.length || isMockUsers(users) || !staffUsers.length && workspaces.length && isMockUsers(workspaces.flatMap(() => []))) {
    if (staffUsers.length) {
      workspaces = [emptyWorkspace("Finext", staffIds)];
      activeWorkspaceId = workspaces[0].id;
      users = staffUsers;
    } else if (!workspaces.length) {
      workspaces = [emptyWorkspace("Finext", [])];
      activeWorkspaceId = workspaces[0].id;
      users = [];
    }
  }

  ensureBot(users);
  ensureAttendanceBot(users);

  for (const space of workspaces) {
    space.lists = space.lists || [];
    space.workflows = space.workflows || [];
    space.clips = space.clips || [];
    space.scheduled = space.scheduled || [];
    space.areas = space.areas || [];
    space.vault = space.vault || blankVault();
    space.vault.entries = Array.isArray(space.vault.entries) ? space.vault.entries : [];
    space.vault.accessUserIds = Array.isArray(space.vault.accessUserIds) ? space.vault.accessUserIds : [];
    space.signatures = Array.isArray(space.signatures) ? space.signatures : [];
    space.attendance = Array.isArray(space.attendance) ? space.attendance : [];
    ensureTeamCollections(space, users);
    for (const id of staffIds) {
      if (!space.memberIds.includes(id)) space.memberIds.push(id);
    }
    for (const channel of space.channels) {
      if ((channel.kind === "channel" || channel.kind === "voice") && !channel.private) {
        for (const id of staffIds) {
          if (!channel.memberIds.includes(id)) channel.memberIds.push(id);
        }
      }
    }
    ensureOrgStructure(space, users);
    ensureVoiceChannels(space, users);
    ensureOnboarding(space, users);
    ensureAttendanceChannel(space, users);
  }

  let state = packState(users, workspaces, activeWorkspaceId);
  state.lists = state.lists || [];
  state.workflows = state.workflows || [];
  state.clips = state.clips || [];
  state.scheduled = state.scheduled || [];
  state.areas = state.areas || [];
  state.vault = state.vault || blankVault();
  state.signatures = state.signatures || [];
  state.attendance = state.attendance || [];
  ensureTeamCollections(state, state.users);
  state.dbError = staffResult.error || null;
  state.dbSyncedAt = Date.now();

  const save = () => {
    const active = state._workspaces.find((item) => item.id === state.activeWorkspaceId) || state._workspaces[0];
    active.channels = state.channels;
    active.messages = state.messages;
    active.tasks = state.tasks;
    active.reads = state.reads;
    active.saved = state.saved;
    active.reminders = state.reminders;
    active.lists = state.lists || [];
    active.workflows = state.workflows || [];
    active.clips = state.clips || [];
    active.scheduled = state.scheduled || [];
    active.areas = state.areas || [];
    active.vault = state.vault || blankVault();
    active.signatures = state.signatures || [];
    active.attendance = state.attendance || [];
    active.access = state.access || blankAccess();
    active.absences = state.absences || [];
    active.approvals = state.approvals || [];
    active.kbPages = state.kbPages || [];
    active.announcements = state.announcements || [];
    active.incidents = state.incidents || [];
    active.releases = state.releases || [];
    active.okrs = state.okrs || [];
    active.__birthdaysPosted = state.__birthdaysPosted || {};
    const payload = {
      version: 3,
      users: state.users,
      activeWorkspaceId: state.activeWorkspaceId,
      _workspaces: state._workspaces,
      dbSyncedAt: state.dbSyncedAt,
    };
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload));
    fs.renameSync(tmp, file);
  };
  save();

  const rooms = new Map();
  const clients = new Set();
  const presence = new Map();

  function isVaultAdmin(user) {
    if (!user) return false;
    return /owner|admin/i.test(String(user.role || ""))
      || /administrador|maestro|director|ceo|cto/i.test(String(user.title || ""));
  }
  function canUseVault(userId) {
    const user = state.users.find((item) => item.id === userId);
    if (!user) return false;
    if (isVaultAdmin(user)) return true;
    const vault = state.vault || blankVault();
    return (vault.accessUserIds || []).includes(userId);
  }
  function vaultFor(userId) {
    const vault = state.vault || blankVault();
    if (!canUseVault(userId)) {
      return { salt: "", verifier: "", accessUserIds: [], entries: [], denied: true };
    }
    return {
      salt: vault.salt || "",
      verifier: vault.verifier || "",
      accessUserIds: [...(vault.accessUserIds || [])],
      entries: [...(vault.entries || [])],
      denied: false,
    };
  }
  function attendanceFor(userId) {
    const all = state.attendance || [];
    const user = state.users.find((item) => item.id === userId);
    if (isVaultAdmin(user)) return all;
    return all.filter((item) => item.userId === userId);
  }
  function canSeeSignature(doc, userId) {
    if (!doc || !userId) return false;
    if (doc.createdBy === userId) return true;
    const user = state.users.find((item) => item.id === userId);
    const email = String(user?.email || "").toLowerCase();
    return (doc.signers || []).some((item) => (
      item.userId === userId
      || (email && item.email && item.email === email)
    ));
  }
  function signaturesFor(userId) {
    return (state.signatures || []).filter((doc) => canSeeSignature(doc, userId));
  }
  function ensureDirectChannel(userA, userB) {
    const memberIds = [...new Set([userA, userB])].filter((id) => state.users.some((user) => user.id === id));
    if (memberIds.length < 2) return null;
    const id = ["dm", ...memberIds].sort().join(":");
    let channel = state.channels.find((item) => item.id === id);
    if (!channel) {
      const others = state.users.filter((user) => memberIds.includes(user.id));
      channel = {
        id,
        name: others.map((user) => user.name).join(", "),
        topic: "",
        description: "Mensaje directo",
        kind: "dm",
        private: true,
        memberIds,
        starredBy: [],
        bookmarks: [],
        canvas: "",
      };
      state.channels.push(channel);
    }
    return channel.id;
  }
  function notifySignatureParties(doc, fromUserId, text, attachments, opts = {}) {
    const targets = new Set();
    if (opts.includeCreator !== false && doc.createdBy) targets.add(doc.createdBy);
    if (opts.includeSigners !== false) {
      for (const signer of doc.signers || []) {
        if (signer.userId) targets.add(signer.userId);
      }
    }
    if (opts.onlyUserId) {
      targets.clear();
      targets.add(opts.onlyUserId);
    }
    targets.delete(fromUserId);
    for (const userId of targets) {
      const channelId = ensureDirectChannel(fromUserId, userId);
      if (!channelId) continue;
      state.messages.push(blankMessage({
        channelId,
        userId: fromUserId,
        text,
        attachments: attachments || [],
      }));
    }
  }
  function publicState(forUserId) {
    const team = publicTeamSlice(state, forUserId);
    return {
      version: 3,
      users: state.users.map((user) => ({ ...user, presence: presence.get(user.id) || "offline" })),
      workspaces: state._workspaces.map((item) => ({ id: item.id, name: item.name, memberIds: item.memberIds })),
      activeWorkspaceId: state.activeWorkspaceId,
      channels: state.channels,
      messages: state.messages,
      tasks: state.tasks,
      reads: state.reads,
      saved: state.saved,
      reminders: state.reminders,
      lists: state.lists || [],
      workflows: state.workflows || [],
      clips: state.clips || [],
      scheduled: (state.scheduled || []).filter((item) => !item.sent),
      areas: state.areas || [],
      vault: vaultFor(forUserId),
      signatures: signaturesFor(forUserId),
      attendance: attendanceFor(forUserId),
      access: team.access,
      absences: team.absences,
      approvals: team.approvals,
      kbPages: team.kbPages,
      announcements: team.announcements,
      incidents: team.incidents,
      releases: team.releases,
      okrs: team.okrs,
      okrMetrics: state.okrMetrics || null,
      dbError: state.dbError || null,
      dbSyncedAt: state.dbSyncedAt || null,
    };
  }
  function roomSnapshot() {
    const roomsObj = {};
    for (const [channelId, set] of rooms) roomsObj[channelId] = [...set];
    return roomsObj;
  }
  function send(client, payload) {
    if (client.readyState === 1) client.send(JSON.stringify(payload));
  }
  function broadcast(payload, except) {
    const raw = JSON.stringify(payload);
    for (const client of clients) {
      if (client !== except && client.readyState === 1) client.send(raw);
    }
  }
  function snapshotAll() {
    for (const client of clients) {
      if (client.readyState !== 1) continue;
      send(client, { type: "snapshot", state: publicState(client.userId || "") });
    }
  }
  function member(channel, userId) {
    return Boolean(channel && channel.memberIds.includes(userId));
  }
  function activateWorkspace(id) {
    const next = state._workspaces.find((item) => item.id === id);
    if (!next) return false;
    const current = state._workspaces.find((item) => item.id === state.activeWorkspaceId);
    if (current) {
      current.channels = state.channels;
      current.messages = state.messages;
      current.tasks = state.tasks;
      current.reads = state.reads;
      current.saved = state.saved;
      current.reminders = state.reminders;
      current.lists = state.lists || [];
      current.workflows = state.workflows || [];
      current.clips = state.clips || [];
      current.scheduled = state.scheduled || [];
      current.areas = state.areas || [];
      current.vault = state.vault || blankVault();
      current.signatures = state.signatures || [];
      current.attendance = state.attendance || [];
      current.access = state.access || blankAccess();
      current.absences = state.absences || [];
      current.approvals = state.approvals || [];
      current.kbPages = state.kbPages || [];
      current.announcements = state.announcements || [];
      current.incidents = state.incidents || [];
      current.releases = state.releases || [];
      current.okrs = state.okrs || [];
      current.__birthdaysPosted = state.__birthdaysPosted || {};
    }
    state.activeWorkspaceId = next.id;
    state.channels = next.channels;
    state.messages = next.messages;
    state.tasks = next.tasks;
    state.reads = next.reads;
    state.saved = next.saved;
    state.reminders = next.reminders;
    state.lists = next.lists || [];
    state.workflows = next.workflows || [];
    state.clips = next.clips || [];
    state.scheduled = next.scheduled || [];
    state.areas = next.areas || [];
    state.vault = next.vault || blankVault();
    state.signatures = next.signatures || [];
    state.attendance = next.attendance || [];
    ensureTeamCollections(next, state.users);
    state.access = next.access || blankAccess();
    state.absences = next.absences || [];
    state.approvals = next.approvals || [];
    state.kbPages = next.kbPages || [];
    state.announcements = next.announcements || [];
    state.incidents = next.incidents || [];
    state.releases = next.releases || [];
    state.okrs = next.okrs || [];
    state.__birthdaysPosted = next.__birthdaysPosted || {};
    rooms.clear();
    return true;
  }

  function ensureUser(profile) {
    let user = state.users.find((item) => item.id === profile.id);
    if (!user && profile.email) {
      const email = String(profile.email).trim().toLowerCase();
      user = state.users.find((item) => String(item.email || "").toLowerCase() === email);
    }
    if (!user) {
      throw new Error("Tu cuenta no está en el equipo Finext corporativo. Usa el correo de un usuario interno.");
    }
    user.name = profile.name || user.name;
    user.color = profile.color || user.color;
    if (profile.title) user.title = profile.title;
    for (const channel of state.channels) {
      if ((channel.kind === "channel" || channel.kind === "voice") && !channel.private && !channel.memberIds.includes(user.id)) {
        channel.memberIds.push(user.id);
      }
    }
    for (const space of state._workspaces) {
      if (!space.memberIds.includes(user.id)) space.memberIds.push(user.id);
    }
    presence.set(user.id, "online");
    save();
    return user;
  }

  function addFiles(list) {
    return (Array.isArray(list) ? list : []).slice(0, 4).map((file) => {
      const mime = String(file.mime || "application/octet-stream").slice(0, 120);
      const isAudio = mime.startsWith("audio/") || /\.(wav|webm|ogg|mp3|m4a)$/i.test(String(file.name || ""));
      const max = isAudio ? 4_500_000 : 1_800_000;
      return {
        id: uid("f"),
        name: String(file.name || "archivo").slice(0, 180),
        mime,
        dataUrl: String(file.dataUrl || "").slice(0, max),
      };
    }).filter((file) => file.dataUrl || file.name);
  }

  function apply(op, actorId) {
    const actor = state.users.find((user) => user.id === actorId);
    if (!actor || !op || typeof op !== "object") return;

    if (op.type === "workspace.create") {
      const name = String(op.name || "").trim().slice(0, 60) || "Nuevo espacio";
      const space = emptyWorkspace(name, state.users.map((user) => user.id));
      ensureOrgStructure(space, state.users);
      ensureVoiceChannels(space, state.users);
      ensureOnboarding(space, state.users);
      ensureAttendanceChannel(space, state.users);
      ensureTeamCollections(space, state.users);
      state._workspaces.push(space);
      activateWorkspace(space.id);
    } else if (op.type === "workspace.switch") {
      if (!activateWorkspace(op.id)) return;
    } else if (op.type === "workspace.rename") {
      const space = state._workspaces.find((item) => item.id === op.id);
      const name = String(op.name || "").trim().slice(0, 60);
      if (!space || !name) return;
      space.name = name;
    } else if (op.type === "workspace.delete") {
      if (state._workspaces.length <= 1) return;
      state._workspaces = state._workspaces.filter((item) => item.id !== op.id);
      if (state.activeWorkspaceId === op.id) activateWorkspace(state._workspaces[0].id);
    } else if (op.type === "users.refresh") {
      return void refreshUsers().then(() => {
        save();
        snapshotAll();
      });
    } else if (op.type === "message.add") {
      const channel = state.channels.find((item) => item.id === op.channelId);
      if (!member(channel, actorId)) return;
      const text = String(op.text || "").slice(0, 8000);
      const attachments = addFiles(op.attachments);
      if (!text.trim() && attachments.length === 0) return;
      const scheduleAt = Number(op.scheduleAt);
      if (Number.isFinite(scheduleAt) && scheduleAt > Date.now() + 5000) {
        state.scheduled = state.scheduled || [];
        state.scheduled.push({
          id: uid("sch"),
          channelId: channel.id,
          parentId: op.parentId || null,
          userId: actorId,
          text,
          attachments,
          at: scheduleAt,
          sent: false,
        });
      } else {
        state.messages.push(blankMessage({
          channelId: channel.id,
          parentId: op.parentId || null,
          userId: actorId,
          text,
          attachments,
        }));
      }
    } else if (op.type === "message.edit") {
      const message = state.messages.find((item) => item.id === op.id && item.userId === actorId && !item.deleted);
      if (!message) return;
      message.text = String(op.text || "").slice(0, 8000);
      message.editedAt = Date.now();
    } else if (op.type === "message.delete") {
      const message = state.messages.find((item) => item.id === op.id && item.userId === actorId);
      if (!message) return;
      message.deleted = true;
      message.text = "";
      message.attachments = [];
      message.poll = null;
    } else if (op.type === "poll.create") {
      const channel = state.channels.find((item) => item.id === op.channelId);
      if (!member(channel, actorId)) return;
      const question = String(op.question || "").trim().slice(0, 240);
      const options = normalizePollOptions(op.options);
      if (!question || options.length < 2) return;
      const anonymous = Boolean(op.anonymous);
      state.messages.push(blankMessage({
        channelId: channel.id,
        parentId: null,
        userId: actorId,
        text: `Encuesta: ${question}`,
        poll: { question, options, anonymous, closed: false },
      }));
    } else if (op.type === "poll.vote") {
      const message = state.messages.find((item) => item.id === op.messageId && !item.deleted);
      if (!message?.poll || message.poll.closed) return;
      const channel = state.channels.find((item) => item.id === message.channelId);
      if (!member(channel, actorId)) return;
      const optionId = String(op.optionId || "");
      const option = message.poll.options.find((item) => item.id === optionId);
      if (!option) return;
      for (const item of message.poll.options) {
        item.voterIds = (item.voterIds || []).filter((id) => id !== actorId);
      }
      option.voterIds = [...(option.voterIds || []), actorId];
    } else if (op.type === "poll.close") {
      const message = state.messages.find((item) => item.id === op.messageId && !item.deleted);
      if (!message?.poll || message.userId !== actorId) return;
      message.poll.closed = true;
    } else if (op.type === "message.react") {
      const message = state.messages.find((item) => item.id === op.id && !item.deleted);
      if (!message) return;
      const emoji = String(op.emoji || "").slice(0, 8);
      let reaction = message.reactions.find((item) => item.emoji === emoji);
      if (!reaction) {
        reaction = { emoji, userIds: [] };
        message.reactions.push(reaction);
      }
      reaction.userIds = reaction.userIds.includes(actorId)
        ? reaction.userIds.filter((id) => id !== actorId)
        : [...reaction.userIds, actorId];
      message.reactions = message.reactions.filter((item) => item.userIds.length);
    } else if (op.type === "message.pin") {
      const message = state.messages.find((item) => item.id === op.id);
      if (message) message.pinned = !message.pinned;
    } else if (op.type === "message.save") {
      const exists = state.saved.some((item) => item.userId === actorId && item.messageId === op.id);
      state.saved = exists
        ? state.saved.filter((item) => !(item.userId === actorId && item.messageId === op.id))
        : [...state.saved, { userId: actorId, messageId: op.id }];
    } else if (op.type === "read.mark") {
      const at = Number(op.at);
      state.reads[`${actorId}:${op.channelId}`] = Number.isFinite(at) ? at : Date.now();
    } else if (op.type === "channel.create") {
      const asVoice = op.kind === "voice" || op.voice === true;
      const name = slug(op.name);
      if (!name || state.channels.some((item) => (item.kind === "channel" || item.kind === "voice") && item.name === name)) return;
      const members = (!asVoice && op.private) ? [actorId] : state.users.map((user) => user.id);
      state.channels.push({
        id: uid("c"),
        name,
        displayName: asVoice ? String(op.displayName || op.name || name).trim().slice(0, 80) : undefined,
        topic: String(op.topic || "").slice(0, 240),
        description: String(op.description || "").slice(0, 500),
        kind: asVoice ? "voice" : "channel",
        private: asVoice ? false : Boolean(op.private),
        memberIds: members,
        starredBy: [],
        bookmarks: [],
        canvas: "",
        leadUserId: null,
        areaId: op.areaId ? String(op.areaId) : null,
      });
    } else if (op.type === "channel.update") {
      const channel = state.channels.find((item) => item.id === op.id);
      if (!member(channel, actorId)) return;
      if (op.name != null) {
        if (channel.kind === "channel" || channel.kind === "voice") {
          const name = slug(op.name);
          if (!name) return;
          if (state.channels.some((item) => (item.kind === "channel" || item.kind === "voice") && item.name === name && item.id !== channel.id)) return;
          channel.name = name;
          if (channel.kind === "voice" && op.displayName == null) {
            channel.displayName = String(op.name).trim().slice(0, 80) || channel.displayName;
          }
        } else {
          const label = String(op.name).trim().slice(0, 80);
          channel.displayName = label || undefined;
          if (!label) delete channel.displayName;
        }
      }
      if (op.topic != null) channel.topic = String(op.topic).slice(0, 240);
      if (op.description != null) channel.description = String(op.description).slice(0, 500);
      if (op.canvas != null) channel.canvas = String(op.canvas).slice(0, 20000);
      if (op.private != null && channel.kind === "channel" && channel.id !== "c-general") {
        channel.private = Boolean(op.private);
        if (!channel.private) {
          channel.memberIds = [...new Set([...channel.memberIds, ...state.users.map((user) => user.id)])];
        }
      }
      if (Object.prototype.hasOwnProperty.call(op, "leadUserId")) {
        const leadId = op.leadUserId ? String(op.leadUserId) : null;
        if (leadId && !state.users.some((user) => user.id === leadId)) return;
        channel.leadUserId = leadId;
        if (leadId && channel.areaId) {
          const area = (state.areas || []).find((item) => item.id === channel.areaId);
          if (area) area.leadUserId = leadId;
        }
      }
      if (op.areaId != null) {
        const areaId = op.areaId ? String(op.areaId) : null;
        if (areaId && !(state.areas || []).some((item) => item.id === areaId)) return;
        channel.areaId = areaId;
      }
    } else if (op.type === "area.setLead") {
      const area = (state.areas || []).find((item) => item.id === op.areaId);
      if (!area) return;
      const leadId = op.userId ? String(op.userId) : null;
      if (leadId && !state.users.some((user) => user.id === leadId)) return;
      area.leadUserId = leadId;
      for (const channel of state.channels) {
        if (channel.areaId === area.id && channel.kind === "channel") {
          channel.leadUserId = leadId;
        }
      }
    } else if (op.type === "channel.delete") {
      const channel = state.channels.find((item) => item.id === op.id);
      if (!member(channel, actorId) || channel.id === "c-general") return;
      state.channels = state.channels.filter((item) => item.id !== channel.id);
      state.messages = state.messages.filter((item) => item.channelId !== channel.id);
      state.tasks = (state.tasks || []).map((task) => (task.channelId === channel.id ? { ...task, channelId: null } : task));
      for (const key of Object.keys(state.reads || {})) {
        if (key.endsWith(`:${channel.id}`)) delete state.reads[key];
      }
    } else if (op.type === "channel.star") {
      const channel = state.channels.find((item) => item.id === op.id);
      if (!member(channel, actorId)) return;
      channel.starredBy = channel.starredBy.includes(actorId)
        ? channel.starredBy.filter((id) => id !== actorId)
        : [...channel.starredBy, actorId];
    } else if (op.type === "channel.invite") {
      const channel = state.channels.find((item) => item.id === op.id);
      const person = state.users.find((user) => user.id === op.userId);
      if (!member(channel, actorId) || !person || channel.memberIds.includes(person.id)) return;
      if (channel.kind === "dm") return;
      channel.memberIds.push(person.id);
      state.messages.push(blankMessage({
        channelId: channel.id,
        userId: actorId,
        text: `ha invitado a @${person.name}.`,
      }));
    } else if (op.type === "channel.join") {
      const channel = state.channels.find((item) => item.id === op.id);
      if (!channel || channel.kind !== "channel" || channel.private) return;
      if (!channel.memberIds.includes(actorId)) channel.memberIds.push(actorId);
    } else if (op.type === "channel.leave") {
      const channel = state.channels.find((item) => item.id === op.id);
      if (!member(channel, actorId) || channel.id === "c-general") return;
      if (channel.kind === "dm") return;
      channel.memberIds = channel.memberIds.filter((id) => id !== actorId);
      if (channel.kind === "group" && channel.memberIds.length < 2) {
        state.channels = state.channels.filter((item) => item.id !== channel.id);
      }
    } else if (op.type === "channel.removeMember") {
      const channel = state.channels.find((item) => item.id === op.id);
      const targetId = String(op.userId || "");
      if (!member(channel, actorId) || !channel.memberIds.includes(targetId)) return;
      if (channel.kind === "dm" || channel.id === "c-general") return;
      if (channel.kind === "channel" && !channel.private) return;
      channel.memberIds = channel.memberIds.filter((id) => id !== targetId);
      const person = state.users.find((user) => user.id === targetId);
      state.messages.push(blankMessage({
        channelId: channel.id,
        userId: actorId,
        text: person ? `ha sacado a @${person.name}.` : "ha actualizado los miembros.",
      }));
    } else if (op.type === "bookmark.add") {
      const channel = state.channels.find((item) => item.id === op.channelId);
      if (!member(channel, actorId)) return;
      const title = String(op.title || "").trim().slice(0, 80);
      const href = String(op.href || "").trim().slice(0, 300);
      if (!title || !href) return;
      channel.bookmarks.push({ id: uid("b"), title, href });
    } else if (op.type === "bookmark.remove") {
      for (const channel of state.channels) {
        channel.bookmarks = (channel.bookmarks || []).filter((item) => item.id !== op.id);
      }
    } else if (op.type === "dm.open") {
      const memberIds = [...new Set([actorId, ...(Array.isArray(op.memberIds) ? op.memberIds : [])])].filter((id) => state.users.some((user) => user.id === id));
      if (memberIds.length < 2) return;
      const id = memberIds.length === 2
        ? ["dm", ...memberIds].sort().join(":")
        : `gdm:${[...memberIds].sort().join(":")}`;
      const label = String(op.name || "").trim().slice(0, 80);
      const existing = state.channels.find((item) => item.id === id);
      if (existing) {
        if (label) existing.displayName = label;
      } else {
        const others = state.users.filter((user) => memberIds.includes(user.id) && user.id !== actorId);
        state.channels.push({
          id,
          name: others.map((user) => user.name).join(", "),
          displayName: label || undefined,
          topic: "",
          description: memberIds.length > 2 ? "Mensaje directo de grupo" : "Mensaje directo",
          kind: memberIds.length > 2 ? "group" : "dm",
          private: true,
          memberIds,
          starredBy: [],
          bookmarks: [],
          canvas: "",
        });
      }
    } else if (op.type === "user.update") {
      if (op.name) actor.name = String(op.name).slice(0, 60);
      if (typeof op.status === "string") actor.status = op.status.slice(0, 80);
      if (typeof op.statusEmoji === "string") actor.statusEmoji = op.statusEmoji.slice(0, 8);
      if (op.title) actor.title = String(op.title).slice(0, 60);
      if (op.color) actor.color = String(op.color).slice(0, 20);
      if (typeof op.phone === "string") actor.phone = op.phone.slice(0, 40);
      if (typeof op.birthday === "string") {
        const b = op.birthday.trim();
        actor.birthday = /^\d{4}-\d{2}-\d{2}$/.test(b) || /^\d{2}-\d{2}$/.test(b) ? b : "";
      }
      if (typeof op.hireDate === "string") {
        const h = op.hireDate.trim();
        actor.hireDate = /^\d{4}-\d{2}-\d{2}$/.test(h) ? h : "";
      }
      if ("coverUserId" in op) {
        const cover = op.coverUserId ? String(op.coverUserId) : null;
        if (cover && cover !== actorId && state.users.some((u) => u.id === cover && u.role !== "system")) {
          actor.coverUserId = cover;
        } else {
          actor.coverUserId = null;
        }
      }
    } else if (op.type === "task.add") {
      state.tasks.push({
        id: uid("t"),
        title: String(op.title || "Nueva tarea").slice(0, 160),
        detail: String(op.detail || "").slice(0, 2000),
        status: "todo",
        assigneeId: op.assigneeId || actorId,
        due: op.due || null,
        channelId: op.channelId || null,
        createdAt: Date.now(),
        comments: [],
      });
    } else if (op.type === "task.update") {
      const task = state.tasks.find((item) => item.id === op.id);
      if (!task) return;
      if (op.title != null) task.title = String(op.title).slice(0, 160);
      if (op.detail != null) task.detail = String(op.detail).slice(0, 2000);
      if (op.status) task.status = op.status;
      if ("assigneeId" in op) task.assigneeId = op.assigneeId;
      if ("due" in op) task.due = op.due;
      if ("channelId" in op) task.channelId = op.channelId || null;
    } else if (op.type === "task.comment") {
      const task = state.tasks.find((item) => item.id === op.id);
      const text = String(op.text || "").trim().slice(0, 2000);
      if (!task || !text) return;
      task.comments.push({ id: uid("tc"), userId: actorId, text, createdAt: Date.now() });
    } else if (op.type === "task.delete") {
      state.tasks = state.tasks.filter((item) => item.id !== op.id);
    } else if (op.type === "reminder.add") {
      const at = Number(op.at);
      const text = String(op.text || "").trim().slice(0, 240);
      if (!text || !Number.isFinite(at)) return;
      state.reminders.push({
        id: uid("r"),
        userId: actorId,
        text,
        at,
        messageId: op.messageId || null,
        done: false,
      });
    } else if (op.type === "reminder.done") {
      const reminder = state.reminders.find((item) => item.id === op.id && item.userId === actorId);
      if (reminder) reminder.done = true;
    } else if (op.type === "reminder.snooze") {
      const reminder = state.reminders.find((item) => item.id === op.id && item.userId === actorId);
      const at = Number(op.at);
      if (!reminder || !Number.isFinite(at)) return;
      reminder.at = at;
      reminder.done = false;
    } else if (op.type === "reminder.delete") {
      state.reminders = state.reminders.filter((item) => !(item.id === op.id && item.userId === actorId));
    } else if (op.type === "list.create") {
      state.lists = state.lists || [];
      state.lists.push({
        id: uid("list"),
        title: String(op.title || "Lista").slice(0, 120),
        channelId: op.channelId || null,
        ownerId: actorId,
        items: [],
        createdAt: Date.now(),
      });
    } else if (op.type === "list.addItem") {
      const list = (state.lists || []).find((item) => item.id === op.id);
      if (!list) return;
      list.items.push({
        id: uid("li"),
        text: String(op.text || "").trim().slice(0, 400),
        done: false,
        assigneeId: op.assigneeId || null,
      });
    } else if (op.type === "list.toggleItem") {
      const list = (state.lists || []).find((item) => item.id === op.id);
      const row = list?.items.find((item) => item.id === op.itemId);
      if (!row) return;
      row.done = !row.done;
    } else if (op.type === "list.delete") {
      state.lists = (state.lists || []).filter((item) => item.id !== op.id);
    } else if (op.type === "workflow.create") {
      state.workflows = state.workflows || [];
      state.workflows.push({
        id: uid("wf"),
        name: String(op.name || "Flujo").slice(0, 120),
        trigger: String(op.trigger || "manual").slice(0, 40),
        channelId: op.channelId || null,
        steps: Array.isArray(op.steps) ? op.steps.slice(0, 12).map((step) => String(step).slice(0, 200)) : ["Publicar mensaje"],
        enabled: true,
        ownerId: actorId,
        createdAt: Date.now(),
        runs: 0,
      });
    } else if (op.type === "workflow.run") {
      const flow = (state.workflows || []).find((item) => item.id === op.id);
      if (!flow || !flow.enabled) return;
      flow.runs = (flow.runs || 0) + 1;
      const channelId = flow.channelId || state.channels.find((c) => c.kind === "channel" && c.memberIds.includes(actorId))?.id;
      if (channelId) {
        state.messages.push(blankMessage({
          channelId,
          userId: actorId,
          text: `Flujo «${flow.name}» ejecutado: ${(flow.steps || []).join(" → ")}`,
        }));
      }
    } else if (op.type === "workflow.toggle") {
      const flow = (state.workflows || []).find((item) => item.id === op.id);
      if (!flow) return;
      flow.enabled = !flow.enabled;
    } else if (op.type === "workflow.delete") {
      state.workflows = (state.workflows || []).filter((item) => item.id !== op.id);
    } else if (op.type === "clip.create") {
      state.clips = state.clips || [];
      state.clips.unshift({
        id: uid("clip"),
        title: String(op.title || "Clip").slice(0, 120),
        channelId: op.channelId || null,
        userId: actorId,
        note: String(op.note || "").slice(0, 2000),
        dataUrl: String(op.dataUrl || "").slice(0, 2_500_000),
        mime: String(op.mime || "video/webm").slice(0, 80),
        createdAt: Date.now(),
      });
      state.clips = state.clips.slice(0, 40);
      if (op.channelId && op.dataUrl) {
        state.messages.push(blankMessage({
          channelId: op.channelId,
          userId: actorId,
          text: `ha compartido un clip: ${String(op.title || "Clip").slice(0, 80)}`,
          attachments: [{ id: uid("f"), name: `${String(op.title || "clip").slice(0, 40)}.webm`, mime: String(op.mime || "video/webm"), dataUrl: String(op.dataUrl).slice(0, 1_800_000) }],
        }));
      }
    } else if (op.type === "clip.delete") {
      state.clips = (state.clips || []).filter((item) => !(item.id === op.id && item.userId === actorId));
    } else if (op.type === "scheduled.cancel") {
      state.scheduled = (state.scheduled || []).filter((item) => !(item.id === op.id && item.userId === actorId && !item.sent));
    } else if (op.type === "vault.setup") {
      if (!isVaultAdmin(actor)) return;
      state.vault = state.vault || blankVault();
      if (state.vault.salt && state.vault.verifier) return;
      const salt = String(op.salt || "").slice(0, 128);
      const verifier = String(op.verifier || "").slice(0, 4000);
      if (!salt || !verifier) return;
      const access = Array.isArray(op.accessUserIds)
        ? [...new Set(op.accessUserIds.map((id) => String(id).slice(0, 80)).filter(Boolean))].slice(0, 200)
        : [];
      if (!access.includes(actorId)) access.push(actorId);
      state.vault = { salt, verifier, accessUserIds: access, entries: [] };
    } else if (op.type === "vault.setAccess") {
      if (!isVaultAdmin(actor)) return;
      state.vault = state.vault || blankVault();
      if (!state.vault.salt) return;
      const access = Array.isArray(op.accessUserIds)
        ? [...new Set(op.accessUserIds.map((id) => String(id).slice(0, 80)).filter(Boolean))].slice(0, 200)
        : [];
      state.vault.accessUserIds = access;
    } else if (op.type === "vault.upsert") {
      if (!canUseVault(actorId)) return;
      state.vault = state.vault || blankVault();
      if (!state.vault.salt) return;
      const raw = op.entry || {};
      const id = String(raw.id || "").slice(0, 80);
      const secret = String(raw.secret || "").slice(0, 12000);
      const title = String(raw.title || "").trim().slice(0, 120);
      if (!id || !secret || !title) return;
      const entry = {
        id,
        title,
        username: String(raw.username || "").slice(0, 200),
        url: String(raw.url || "").slice(0, 500),
        folder: String(raw.folder || "General").slice(0, 40),
        tags: Array.isArray(raw.tags)
          ? raw.tags.map((tag) => String(tag).slice(0, 40)).filter(Boolean).slice(0, 12)
          : [],
        secret,
        createdAt: Number(raw.createdAt) || Date.now(),
        updatedAt: Date.now(),
        createdBy: String(raw.createdBy || actorId).slice(0, 80),
        updatedBy: actorId,
      };
      const idx = state.vault.entries.findIndex((item) => item.id === id);
      if (idx >= 0) {
        entry.createdAt = state.vault.entries[idx].createdAt;
        entry.createdBy = state.vault.entries[idx].createdBy;
        state.vault.entries[idx] = entry;
      } else {
        state.vault.entries.unshift(entry);
        state.vault.entries = state.vault.entries.slice(0, 500);
      }
    } else if (op.type === "vault.delete") {
      if (!canUseVault(actorId)) return;
      state.vault = state.vault || blankVault();
      const id = String(op.id || "").slice(0, 80);
      state.vault.entries = (state.vault.entries || []).filter((item) => item.id !== id);
    } else if (op.type === "sign.create") {
      state.signatures = state.signatures || [];
      const title = String(op.title || "").trim().slice(0, 160) || "Documento para firmar";
      const dataUrl = String(op.dataUrl || "").slice(0, 4_500_000);
      const fileName = String(op.fileName || "documento.pdf").slice(0, 180);
      const mime = String(op.mime || "application/pdf").slice(0, 120);
      if (!dataUrl) return;
      const rawSigners = Array.isArray(op.signers) ? op.signers : [];
      const signers = rawSigners.slice(0, 20).map((item, index) => {
        const email = String(item.email || "").trim().toLowerCase().slice(0, 120);
        const user = state.users.find((u) => (
          (item.userId && u.id === item.userId)
          || (email && String(u.email || "").toLowerCase() === email)
        ));
        return {
          id: uid("sg"),
          userId: user?.id || (item.userId ? String(item.userId).slice(0, 80) : null),
          email: email || String(user?.email || "").toLowerCase(),
          name: String(item.name || user?.name || email || "Firmante").slice(0, 80),
          status: "pending",
          signedAt: null,
          signatureDataUrl: null,
          order: index,
        };
      }).filter((item) => item.email || item.userId);
      if (!signers.length) return;
      const doc = {
        id: uid("sign"),
        title,
        // Privado: nunca se anuncia en canales públicos; solo MD a firmantes.
        channelId: null,
        messageId: op.messageId || null,
        fileName,
        mime,
        dataUrl,
        status: "sent",
        createdBy: actorId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        signers,
        note: String(op.note || "").slice(0, 2000),
      };
      state.signatures.unshift(doc);
      state.signatures = state.signatures.slice(0, 80);
      const preview = [{ id: uid("f"), name: fileName, mime, dataUrl: dataUrl.slice(0, 1_800_000) }];
      notifySignatureParties(
        doc,
        actorId,
        [
          `📄 Te ha enviado «${doc.title}» para firmar.`,
          `Documento privado · solo participantes de la firma.`,
          doc.note ? `Nota: ${doc.note}` : null,
          `[[sign:${doc.id}]]`,
        ].filter(Boolean).join("\n"),
        preview,
        { includeCreator: false, includeSigners: true },
      );
    } else if (op.type === "sign.sign") {
      state.signatures = state.signatures || [];
      const doc = state.signatures.find((item) => item.id === op.id);
      if (!doc || doc.status === "cancelled" || doc.status === "completed") return;
      if (!canSeeSignature(doc, actorId)) return;
      const actor = state.users.find((user) => user.id === actorId);
      const signer = (doc.signers || []).find((item) => (
        item.id === op.signerId
        || item.userId === actorId
        || (actor?.email && item.email === String(actor.email).toLowerCase())
      ));
      if (!signer || signer.status === "signed") return;
      const signatureDataUrl = String(op.signatureDataUrl || "").slice(0, 900_000);
      if (!signatureDataUrl) return;
      signer.status = "signed";
      signer.signedAt = Date.now();
      signer.signatureDataUrl = signatureDataUrl;
      if (!signer.userId) signer.userId = actorId;
      doc.updatedAt = Date.now();
      const pending = (doc.signers || []).filter((item) => item.status === "pending");
      if (!pending.length) {
        doc.status = "completed";
        notifySignatureParties(
          doc,
          actorId,
          `✅ «${doc.title}» ya está firmado por todos. Revisa el resultado en Más → Firmas.`,
          [],
          { includeCreator: true, includeSigners: true },
        );
      } else {
        notifySignatureParties(
          doc,
          actorId,
          `✍️ ha firmado «${doc.title}». Pendientes: ${pending.map((item) => item.name).join(", ")}.`,
          [],
          { onlyUserId: doc.createdBy, includeCreator: false, includeSigners: false },
        );
      }
    } else if (op.type === "sign.decline") {
      state.signatures = state.signatures || [];
      const doc = state.signatures.find((item) => item.id === op.id);
      if (!doc || doc.status === "cancelled" || doc.status === "completed") return;
      if (!canSeeSignature(doc, actorId)) return;
      const actor = state.users.find((user) => user.id === actorId);
      const signer = (doc.signers || []).find((item) => (
        item.id === op.signerId
        || item.userId === actorId
        || (actor?.email && item.email === String(actor.email).toLowerCase())
      ));
      if (!signer || signer.status !== "pending") return;
      signer.status = "declined";
      signer.signedAt = Date.now();
      doc.status = "cancelled";
      doc.updatedAt = Date.now();
      notifySignatureParties(
        doc,
        actorId,
        `⛔ ha rechazado firmar «${doc.title}». La solicitud queda cancelada.`,
        [],
        { includeCreator: true, includeSigners: true },
      );
    } else if (op.type === "sign.cancel") {
      state.signatures = state.signatures || [];
      const doc = state.signatures.find((item) => item.id === op.id);
      if (!doc || doc.createdBy !== actorId) return;
      doc.status = "cancelled";
      doc.updatedAt = Date.now();
      notifySignatureParties(
        doc,
        actorId,
        `ha cancelado la solicitud privada de firma «${doc.title}».`,
        [],
        { includeCreator: false, includeSigners: true },
      );
    } else if (op.type === "sign.delete") {
      state.signatures = state.signatures || [];
      const doc = state.signatures.find((item) => item.id === op.id);
      if (!doc) return;
      if (doc.createdBy !== actorId && !isVaultAdmin(actor)) return;
      if (doc.createdBy === actorId) {
        notifySignatureParties(
          doc,
          actorId,
          `ha eliminado la solicitud de firma «${doc.title}».`,
          [],
          { includeCreator: false, includeSigners: true },
        );
      }
      state.signatures = state.signatures.filter((item) => item.id !== op.id);
    } else if (op.type === "attendance.clockIn") {
      const space = {
        channels: state.channels,
        messages: state.messages,
        attendance: state.attendance || [],
        memberIds: (state._workspaces.find((item) => item.id === state.activeWorkspaceId) || {}).memberIds || [],
        __fichajesV1: true,
      };
      // Preserve seed flag from active workspace so welcome isn't re-posted.
      const activeWs = state._workspaces.find((item) => item.id === state.activeWorkspaceId);
      if (activeWs && activeWs.__fichajesV1) space.__fichajesV1 = true;
      const result = clockIn(space, state.users, actorId, op.note);
      if (result.error) return;
      state.attendance = space.attendance;
      state.messages = space.messages;
      state.channels = space.channels;
      if (activeWs) {
        activeWs.__fichajesV1 = space.__fichajesV1;
        activeWs.attendance = space.attendance;
      }
    } else if (op.type === "attendance.clockOut") {
      const activeWs = state._workspaces.find((item) => item.id === state.activeWorkspaceId);
      const space = {
        channels: state.channels,
        messages: state.messages,
        attendance: state.attendance || [],
        memberIds: (activeWs || {}).memberIds || [],
        __fichajesV1: activeWs && activeWs.__fichajesV1 ? true : true,
      };
      const result = clockOut(space, state.users, actorId, op.note);
      if (result.error) return;
      state.attendance = space.attendance;
      state.messages = space.messages;
      state.channels = space.channels;
      if (activeWs) activeWs.attendance = space.attendance;
    } else {
      const handled = applyTeamOp(state, op, actor, actorId, { uid, blankMessage });
      if (handled !== true) return;
    }
    refreshCommunityOkrs(state);
    save();
    snapshotAll();
  }

  async function refreshUsers() {
    const next = await fetchFinextStaff(userDataDir);
    if (next.error) {
      state.dbError = next.error;
      return;
    }
    const prevById = new Map((state.users || []).map((user) => [user.id, user]));
    state.users = (next.users || []).map((user) => {
      const prev = prevById.get(user.id);
      if (!prev) return user;
      return {
        ...user,
        birthday: prev.birthday || user.birthday || "",
        hireDate: prev.hireDate || user.hireDate || "",
        coverUserId: prev.coverUserId ?? user.coverUserId ?? null,
        phone: user.phone || prev.phone || "",
        status: prev.status || user.status || "",
        statusEmoji: prev.statusEmoji || user.statusEmoji || "",
      };
    });
    ensureBot(state.users);
    ensureAttendanceBot(state.users);
    ensureTeamCollections(state, state.users);
    state.dbError = null;
    state.dbSyncedAt = Date.now();
    const ids = next.users.map((user) => user.id);
    for (const space of state._workspaces) {
      space.memberIds = [...new Set([...space.memberIds.filter((id) => ids.includes(id)), ...ids])];
      for (const channel of space.channels) {
        if ((channel.kind === "channel" || channel.kind === "voice") && !channel.private) {
          channel.memberIds = [...new Set([...channel.memberIds.filter((id) => ids.includes(id)), ...ids])];
        }
      }
      ensureVoiceChannels(space, state.users);
      ensureTeamCollections(space, state.users);
    }
    state.channels = (state._workspaces.find((item) => item.id === state.activeWorkspaceId) || state._workspaces[0]).channels;
  }

  // Deliver due scheduled messages every 15s; birthday posts hourly.
  setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const item of state.scheduled || []) {
      if (item.sent || item.at > now) continue;
      const channel = state.channels.find((c) => c.id === item.channelId);
      if (!channel) { item.sent = true; changed = true; continue; }
      state.messages.push(blankMessage({
        channelId: item.channelId,
        parentId: item.parentId || null,
        userId: item.userId,
        text: item.text,
        attachments: item.attachments || [],
      }));
      item.sent = true;
      changed = true;
    }
    if (changed) {
      save();
      snapshotAll();
    }
  }, 15000).unref?.();

  setInterval(() => {
    if (runBirthdayPosts(state, blankMessage)) {
      save();
      snapshotAll();
    }
  }, 60 * 60 * 1000).unref?.();
  // Run once shortly after boot.
  setTimeout(() => {
    if (runBirthdayPosts(state, blankMessage)) {
      save();
      snapshotAll();
    }
  }, 8000).unref?.();

  const syncOkrs = () => {
    refreshOkrs(state, userDataDir).then((result) => {
      if (result.changed) {
        save();
        snapshotAll();
      }
    }).catch(() => {});
  };
  setTimeout(syncOkrs, 5000).unref?.();
  setInterval(syncOkrs, 5 * 60 * 1000).unref?.();

  const server = http.createServer((req, res) => {
    const url = String(req.url || "/");
    if (url.startsWith("/health")) {
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*" });
      res.end(JSON.stringify({
        ok: true,
        service: "finext-community-hub",
        clients: clients.size,
        users: state.users.length,
        workspace: state.activeWorkspaceId,
        host: HOST,
        port: PORT,
      }));
      return;
    }
    res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
    res.end("Finext Community Hub");
  });
  const wss = new WebSocketServer({ server });
  wss.on("connection", (socket) => {
    socket.userId = null;
    clients.add(socket);
    socket.on("message", (buf) => {
      let msg;
      try { msg = JSON.parse(buf.toString()); } catch { return; }
      if (msg.type === "hello" && msg.user?.id) {
        try {
          const user = ensureUser({
            id: String(msg.user.id).slice(0, 80),
            name: String(msg.user.name || "Miembro").slice(0, 60),
            color: String(msg.user.color || "#2a85ff"),
            title: String(msg.user.title || "").slice(0, 60),
            email: String(msg.user.email || "").slice(0, 120),
          });
          socket.userId = user.id;
          send(socket, { type: "snapshot", state: publicState(user.id) });
          send(socket, { type: "huddles", rooms: roomSnapshot() });
          snapshotAll();
        } catch (error) {
          send(socket, { type: "auth.error", error: error.message });
          socket.close();
        }
        return;
      }
      if (!socket.userId) return;
      if (msg.type === "op") apply(msg.op, socket.userId);
      else if (msg.type === "typing") broadcast({ type: "typing", channelId: msg.channelId, userId: socket.userId }, socket);
      else if (msg.type === "huddle.join") {
        const channel = state.channels.find((item) => item.id === msg.channelId);
        if (!member(channel, socket.userId)) return;
        // Canales de voz privados: solo miembros autorizados.
        if (channel.kind === "voice" && channel.private && !channel.memberIds.includes(socket.userId)) return;
        if (!rooms.has(channel.id)) rooms.set(channel.id, new Set());
        rooms.get(channel.id).add(socket.userId);
        broadcast({ type: "huddles", rooms: roomSnapshot() });
      } else if (msg.type === "huddle.leave") {
        const set = rooms.get(msg.channelId);
        if (set) {
          set.delete(socket.userId);
          if (!set.size) rooms.delete(msg.channelId);
        }
        broadcast({ type: "huddles", rooms: roomSnapshot() });
      } else if (msg.type === "rtc" && msg.to && msg.data) {
        for (const client of clients) {
          if (client.userId === msg.to) send(client, { type: "rtc", from: socket.userId, to: msg.to, data: msg.data });
        }
      } else if (msg.type === "presence") {
        presence.set(socket.userId, msg.presence === "away" ? "away" : "online");
        snapshotAll();
      } else if (msg.type === "search" && typeof msg.q === "string") {
        const q = msg.q.trim().toLowerCase();
        const hits = !q ? [] : state.messages
          .filter((m) => !m.deleted && m.text.toLowerCase().includes(q))
          .slice(-80)
          .reverse()
          .map((m) => ({ id: m.id, channelId: m.channelId, userId: m.userId, text: m.text.slice(0, 240), createdAt: m.createdAt }));
        send(socket, { type: "search.results", q: msg.q, hits });
      }
    });
    socket.on("close", () => {
      clients.delete(socket);
      if (!socket.userId) return;
      const still = [...clients].some((client) => client.userId === socket.userId);
      if (still) return;
      presence.set(socket.userId, "offline");
      for (const [channelId, set] of rooms) {
        set.delete(socket.userId);
        if (!set.size) rooms.delete(channelId);
      }
      broadcast({ type: "huddles", rooms: roomSnapshot() });
      snapshotAll();
    });
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(PORT, HOST, () => {
      console.log(`[hub] listening on ${HOST}:${PORT}`);
      resolve({ port: PORT, host: HOST, server, refreshUsers });
    });
  });
}

module.exports = { PORT, HOST, createHub };

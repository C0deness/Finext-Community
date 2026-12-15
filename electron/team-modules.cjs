const { ensureKbSeed } = require("./kb-seed.cjs");
const { ensureOkrSeed } = require("./okr-engine.cjs");
const { ensureListsSeed } = require("./lists-seed.cjs");
const { ensureAnnouncementsSeed } = require("./announcements-seed.cjs");

function blankAccess() {
  return { approverUserIds: [], kbEditorUserIds: [], itUserIds: [] };
}

function isCeo(user) {
  if (!user) return false;
  return /owner|admin/i.test(String(user.role || ""))
    || /administrador|maestro|director|ceo|cto/i.test(String(user.title || ""));
}

function normalizeAccess(raw) {
  const base = blankAccess();
  if (!raw || typeof raw !== "object") return base;
  for (const key of Object.keys(base)) {
    base[key] = Array.isArray(raw[key]) ? [...new Set(raw[key].map(String))] : [];
  }
  return base;
}

function seedItUsers(access, users) {
  const next = normalizeAccess(access);
  if (next.itUserIds.length) return next;
  const pablo = (users || []).find((user) => {
    if (user.role === "system") return false;
    return /pablo\s*puch/i.test(String(user.name || ""))
      || /pablo\.?puch/i.test(String(user.email || ""));
  });
  if (pablo) next.itUserIds = [pablo.id];
  return next;
}

function ensureTeamCollections(space, users) {
  space.access = seedItUsers(space.access, users);
  space.absences = Array.isArray(space.absences) ? space.absences : [];
  space.approvals = Array.isArray(space.approvals) ? space.approvals : [];
  space.kbPages = Array.isArray(space.kbPages) ? space.kbPages : [];
  space.announcements = Array.isArray(space.announcements) ? space.announcements : [];
  space.incidents = Array.isArray(space.incidents) ? space.incidents : [];
  space.releases = Array.isArray(space.releases) ? space.releases : [];
  space.okrs = Array.isArray(space.okrs) ? space.okrs : [];
  space.__birthdaysPosted = space.__birthdaysPosted && typeof space.__birthdaysPosted === "object"
    ? space.__birthdaysPosted
    : {};
  ensureKbSeed(space, users);
  ensureAnnouncementsSeed(space, users);
  ensureOkrSeed(space, users);
  ensureListsSeed(space, users);
}

function canSeeApprovals(user, access) {
  if (!user) return false;
  if (isCeo(user)) return true;
  return (access.approverUserIds || []).includes(user.id);
}

function canSeeIncidents(user, access) {
  if (!user) return false;
  if (isCeo(user)) return true;
  return (access.itUserIds || []).includes(user.id);
}

function canEditKb(user, access) {
  if (!user) return false;
  if (isCeo(user)) return true;
  return (access.kbEditorUserIds || []).includes(user.id);
}

function canPublishRelease(user, access) {
  if (!user) return false;
  return isCeo(user) || (access.itUserIds || []).includes(user.id);
}

function canResolveIncident(user, access) {
  if (!user) return false;
  return (access.itUserIds || []).includes(user.id);
}

function canEditOkr(user, areas) {
  if (!user) return false;
  if (isCeo(user)) return true;
  return (areas || []).some((area) => area.leadUserId === user.id);
}

function userInArea(state, area, userId) {
  const channelIds = new Set(area.channelIds || []);
  return (state.channels || []).some((channel) => channelIds.has(channel.id) && channel.memberIds.includes(userId));
}

function canApproveAbsence(user, state, targetUserId) {
  if (!user) return false;
  if (isCeo(user)) return true;
  return (state.areas || []).some((area) => area.leadUserId === user.id && userInArea(state, area, targetUserId));
}

function defaultItAssignee(access, users) {
  const ids = access.itUserIds || [];
  if (!ids.length) return null;
  const pablo = (users || []).find((user) => ids.includes(user.id) && (
    /pablo\s*puch/i.test(String(user.name || ""))
    || /pablo\.?puch/i.test(String(user.email || ""))
  ));
  return (pablo && pablo.id) || ids[0] || null;
}

function findAnnounceChannel(channels) {
  return (channels || []).find((c) => c.kind === "channel" && (c.id === "c-anuncios" || c.name === "anuncios"))
    || (channels || []).find((c) => c.kind === "channel" && (c.id === "c-general" || c.name === "general"))
    || null;
}

function findAreaChannel(state, userId) {
  for (const area of state.areas || []) {
    if (!userInArea(state, area, userId)) continue;
    const channel = (state.channels || []).find((c) => area.channelIds.includes(c.id) && c.kind === "channel");
    if (channel) return channel;
  }
  return findAnnounceChannel(state.channels);
}

function monthDay(value) {
  const raw = String(value || "").trim();
  if (/^\d{2}-\d{2}$/.test(raw)) return raw;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw.slice(5);
  return "";
}

function todayIsoDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function applyTeamOp(state, op, actor, actorId, helpers) {
  const { uid, blankMessage } = helpers;
  const access = normalizeAccess(state.access);
  state.access = access;
  state.absences = state.absences || [];
  state.approvals = state.approvals || [];
  state.kbPages = state.kbPages || [];
  state.announcements = state.announcements || [];
  state.incidents = state.incidents || [];
  state.releases = state.releases || [];
  state.okrs = state.okrs || [];

  if (op.type === "access.set") {
    if (!isCeo(actor)) return false;
    if (Array.isArray(op.approverUserIds)) access.approverUserIds = [...new Set(op.approverUserIds.map(String))];
    if (Array.isArray(op.kbEditorUserIds)) access.kbEditorUserIds = [...new Set(op.kbEditorUserIds.map(String))];
    if (Array.isArray(op.itUserIds)) access.itUserIds = [...new Set(op.itUserIds.map(String))];
    state.access = access;
    return true;
  }

  if (op.type === "user.setCover") {
    const targetId = String(op.userId || "");
    const target = state.users.find((u) => u.id === targetId && u.role !== "system");
    if (!target) return false;
    if (targetId !== actorId && !isCeo(actor)) return false;
    const cover = op.coverUserId ? String(op.coverUserId) : null;
    if (cover && cover !== targetId && state.users.some((u) => u.id === cover && u.role !== "system")) {
      target.coverUserId = cover;
    } else {
      target.coverUserId = null;
    }
    return true;
  }

  if (op.type === "absence.create") {
    const startDate = String(op.startDate || "").slice(0, 10);
    const endDate = String(op.endDate || startDate).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return false;
    const kind = ["vacation", "sick", "personal", "other"].includes(op.kind) ? op.kind : "vacation";
    state.absences.unshift({
      id: uid("abs"),
      userId: actorId,
      kind,
      startDate,
      endDate,
      note: String(op.note || "").slice(0, 500),
      status: "pending",
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: "",
      createdAt: Date.now(),
    });
    state.absences = state.absences.slice(0, 1000);
    return true;
  }

  if (op.type === "absence.review") {
    const item = state.absences.find((row) => row.id === op.id);
    if (!item || item.status !== "pending") return false;
    if (!canApproveAbsence(actor, state, item.userId)) return false;
    const status = op.status === "rejected" ? "rejected" : "approved";
    item.status = status;
    item.reviewedBy = actorId;
    item.reviewedAt = Date.now();
    item.reviewNote = String(op.reviewNote || "").slice(0, 400);
    const channel = findAreaChannel(state, item.userId);
    const person = state.users.find((u) => u.id === item.userId);
    if (channel && person) {
      const label = status === "approved" ? "aprobada" : "rechazada";
      state.messages.push(blankMessage({
        channelId: channel.id,
        userId: actorId,
        text: `Ausencia ${label}: ${person.name} · ${item.startDate} → ${item.endDate}${item.note ? `\n${item.note}` : ""}`,
      }));
    }
    return true;
  }

  if (op.type === "absence.cancel") {
    const item = state.absences.find((row) => row.id === op.id);
    if (!item || item.userId !== actorId) return false;
    if (item.status !== "pending" && item.status !== "approved") return false;
    item.status = "cancelled";
    return true;
  }

  if (op.type === "approval.create") {
    if (!canSeeApprovals(actor, access)) return false;
    const title = String(op.title || "").trim().slice(0, 160);
    if (!title) return false;
    state.approvals.unshift({
      id: uid("apr"),
      title,
      detail: String(op.detail || "").slice(0, 4000),
      createdBy: actorId,
      createdAt: Date.now(),
      status: "open",
      decidedBy: null,
      decidedAt: null,
      decisionNote: "",
    });
    state.approvals = state.approvals.slice(0, 500);
    return true;
  }

  if (op.type === "approval.decide") {
    if (!canSeeApprovals(actor, access)) return false;
    const item = state.approvals.find((row) => row.id === op.id);
    if (!item || item.status !== "open") return false;
    item.status = op.status === "rejected" ? "rejected" : "approved";
    item.decidedBy = actorId;
    item.decidedAt = Date.now();
    item.decisionNote = String(op.decisionNote || "").slice(0, 1000);
    return true;
  }

  if (op.type === "kb.upsert") {
    if (!canEditKb(actor, access)) return false;
    const title = String(op.title || "").trim().slice(0, 160);
    const body = String(op.body || "").slice(0, 50000);
    if (!title) return false;
    const id = op.id ? String(op.id) : uid("kb");
    const existing = state.kbPages.find((row) => row.id === id);
    const tags = Array.isArray(op.tags) ? op.tags.map((t) => String(t).slice(0, 40)).filter(Boolean).slice(0, 12) : (existing?.tags || []);
    if (existing) {
      existing.title = title;
      existing.body = body;
      existing.areaId = op.areaId || null;
      existing.tags = tags;
      existing.updatedBy = actorId;
      existing.updatedAt = Date.now();
    } else {
      state.kbPages.unshift({
        id,
        title,
        body,
        areaId: op.areaId || null,
        tags,
        createdBy: actorId,
        updatedBy: actorId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
    state.kbPages = state.kbPages.slice(0, 400);
    return true;
  }

  if (op.type === "kb.delete") {
    if (!canEditKb(actor, access)) return false;
    state.kbPages = state.kbPages.filter((row) => row.id !== op.id);
    return true;
  }

  if (op.type === "announcement.create") {
    if (!isCeo(actor)) return false;
    const title = String(op.title || "").trim().slice(0, 180);
    const body = String(op.body || "").trim().slice(0, 20000);
    if (!title || !body) return false;
    const now = Date.now();
    const row = {
      id: uid("ann"),
      title,
      body,
      pinned: Boolean(op.pinned),
      requireAck: op.requireAck !== false,
      createdBy: actorId,
      createdAt: now,
      updatedAt: now,
      ackUserIds: [],
      expiresAt: /^\d{4}-\d{2}-\d{2}$/.test(String(op.expiresAt || "")) ? String(op.expiresAt).slice(0, 10) : null,
    };
    state.announcements.unshift(row);
    state.announcements = state.announcements.slice(0, 300);
    const channel = findAnnounceChannel(state.channels);
    if (channel) {
      state.messages.push(blankMessage({
        channelId: channel.id,
        userId: actorId,
        text: `📢 ${title}\n\n${body}${row.requireAck ? "\n\n_(Confirma la lectura en Anuncios)_" : ""}`,
      }));
    }
    return true;
  }

  if (op.type === "announcement.update") {
    if (!isCeo(actor)) return false;
    const item = state.announcements.find((row) => row.id === op.id);
    if (!item) return false;
    if (op.title != null) {
      const title = String(op.title || "").trim().slice(0, 180);
      if (!title) return false;
      item.title = title;
    }
    if (op.body != null) {
      const body = String(op.body || "").trim().slice(0, 20000);
      if (!body) return false;
      item.body = body;
    }
    if (op.pinned != null) item.pinned = Boolean(op.pinned);
    if (op.requireAck != null) item.requireAck = Boolean(op.requireAck);
    if ("expiresAt" in op) {
      item.expiresAt = /^\d{4}-\d{2}-\d{2}$/.test(String(op.expiresAt || ""))
        ? String(op.expiresAt).slice(0, 10)
        : null;
    }
    item.updatedAt = Date.now();
    return true;
  }

  if (op.type === "announcement.delete") {
    if (!isCeo(actor)) return false;
    state.announcements = state.announcements.filter((row) => row.id !== op.id);
    return true;
  }

  if (op.type === "announcement.ack") {
    const item = state.announcements.find((row) => row.id === op.id);
    if (!item) return false;
    if (!item.ackUserIds.includes(actorId)) item.ackUserIds.push(actorId);
    item.updatedAt = Date.now();
    return true;
  }

  if (op.type === "incident.create") {
    if (!isCeo(actor)) return false;
    const title = String(op.title || "").trim().slice(0, 160);
    if (!title) return false;
    const priority = ["low", "medium", "high", "critical"].includes(op.priority) ? op.priority : "medium";
    const assigneeId = op.assigneeId || defaultItAssignee(access, state.users);
    state.incidents.unshift({
      id: uid("inc"),
      title,
      detail: String(op.detail || "").slice(0, 4000),
      priority,
      status: "open",
      createdBy: actorId,
      assigneeId: assigneeId || null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      resolvedAt: null,
      comments: [],
    });
    state.incidents = state.incidents.slice(0, 500);
    return true;
  }

  if (op.type === "incident.update") {
    if (!canSeeIncidents(actor, access)) return false;
    const item = state.incidents.find((row) => row.id === op.id);
    if (!item) return false;
    const wantsStatus = op.status != null;
    const wantsResolveFields = wantsStatus || "assigneeId" in op;
    if (wantsResolveFields && !canResolveIncident(actor, access) && !isCeo(actor)) return false;
    if (canResolveIncident(actor, access) || isCeo(actor)) {
      if (op.status && ["open", "in_progress", "resolved", "closed"].includes(op.status)) {
        item.status = op.status;
        if (op.status === "resolved" || op.status === "closed") item.resolvedAt = Date.now();
      }
      if ("assigneeId" in op) item.assigneeId = op.assigneeId || null;
    }
    if (typeof op.comment === "string" && op.comment.trim()) {
      item.comments.push({
        id: uid("icc"),
        userId: actorId,
        text: op.comment.trim().slice(0, 2000),
        createdAt: Date.now(),
      });
      item.comments = item.comments.slice(-100);
    }
    item.updatedAt = Date.now();
    return true;
  }

  if (op.type === "release.create") {
    if (!canPublishRelease(actor, access)) return false;
    const title = String(op.title || "").trim().slice(0, 160);
    if (!title) return false;
    const channelName = String(op.postChannel || "anuncios");
    const channel = (state.channels || []).find((c) => c.kind === "channel" && (c.name === channelName || c.id === `c-${channelName}`))
      || findAnnounceChannel(state.channels);
    const version = String(op.version || "").slice(0, 40);
    const environment = String(op.environment || "producción").slice(0, 40);
    const notes = String(op.notes || "").slice(0, 4000);
    const release = {
      id: uid("rel"),
      title,
      version,
      environment,
      notes,
      createdBy: actorId,
      createdAt: Date.now(),
      channelId: channel ? channel.id : null,
    };
    state.releases.unshift(release);
    state.releases = state.releases.slice(0, 300);
    if (channel) {
      state.messages.push(blankMessage({
        channelId: channel.id,
        userId: actorId,
        text: `🚀 Lanzamiento · ${title}${version ? ` (${version})` : ""}\nEntorno: ${environment}${notes ? `\n${notes}` : ""}\n\nGracias al equipo — Finext sigue evolucionando.`,
      }));
    }
    return true;
  }

  if (op.type === "okr.upsert") {
    if (!canEditOkr(actor, state.areas)) return false;
    const title = String(op.title || "").trim().slice(0, 160);
    if (!title) return false;
    const id = op.id ? String(op.id) : uid("okr");
    const existing = state.okrs.find((row) => row.id === id);
    const quarter = String(op.quarter || currentQuarter()).slice(0, 12);
    const metricKey = op.metricKey ? String(op.metricKey).slice(0, 80) : (existing?.metricKey || null);
    const auto = metricKey ? true : false;
    let target = op.target != null ? Number(op.target) : (existing?.target ?? null);
    if (target != null && !Number.isFinite(target)) target = null;
    // Progress is never set manually for auto metrics.
    if (existing) {
      existing.title = title;
      existing.detail = String(op.detail || "").slice(0, 2000);
      existing.areaId = op.areaId || null;
      existing.ownerId = op.ownerId || null;
      existing.quarter = quarter;
      existing.metricKey = metricKey;
      existing.targetMetricKey = op.targetMetricKey || existing.targetMetricKey || null;
      existing.unit = op.unit != null ? String(op.unit).slice(0, 24) : (existing.unit || "");
      existing.auto = auto;
      if (!auto && op.progress != null) {
        existing.progress = Math.max(0, Math.min(100, Number(op.progress) || 0));
      }
      if (target != null) existing.target = target;
      existing.updatedAt = Date.now();
    } else {
      state.okrs.unshift({
        id,
        title,
        detail: String(op.detail || "").slice(0, 2000),
        areaId: op.areaId || null,
        ownerId: op.ownerId || actorId,
        quarter,
        progress: auto ? 0 : Math.max(0, Math.min(100, Number(op.progress) || 0)),
        metricKey,
        targetMetricKey: op.targetMetricKey || null,
        target,
        current: 0,
        unit: String(op.unit || "").slice(0, 24),
        auto,
        createdBy: actorId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
    state.okrs = state.okrs.slice(0, 200);
    return true;
  }

  if (op.type === "okr.delete") {
    if (!canEditOkr(actor, state.areas)) return false;
    state.okrs = state.okrs.filter((row) => row.id !== op.id);
    return true;
  }

  return null;
}

function currentQuarter() {
  const d = new Date();
  const q = Math.floor(d.getMonth() / 3) + 1;
  return `${d.getFullYear()}-Q${q}`;
}

function runBirthdayPosts(state, blankMessage) {
  const today = todayIsoDate();
  const md = today.slice(5);
  state.__birthdaysPosted = state.__birthdaysPosted || {};
  const channel = findAnnounceChannel(state.channels);
  if (!channel) return false;
  const bot = (state.users || []).find((u) => u.role === "system") || (state.users || [])[0];
  if (!bot) return false;
  let changed = false;
  for (const user of state.users || []) {
    if (user.role === "system") continue;
    const bday = monthDay(user.birthday);
    const hire = monthDay(user.hireDate);
    const keyB = `b:${user.id}:${today}`;
    const keyH = `h:${user.id}:${today}`;
    if (bday === md && !state.__birthdaysPosted[keyB]) {
      state.messages.push(blankMessage({
        channelId: channel.id,
        userId: bot.id,
        text: `🎂 ¡Feliz cumpleaños, ${user.name}! Que tengas un día genial. Equipo Finext.`,
      }));
      state.__birthdaysPosted[keyB] = Date.now();
      changed = true;
    }
    if (hire === md && user.hireDate && !state.__birthdaysPosted[keyH]) {
      const years = Number(today.slice(0, 4)) - Number(String(user.hireDate).slice(0, 4));
      const yearsLabel = years > 0 ? ` · ${years} año${years === 1 ? "" : "s"} con nosotros` : "";
      state.messages.push(blankMessage({
        channelId: channel.id,
        userId: bot.id,
        text: `🎉 Aniversario de ${user.name}${yearsLabel}. ¡Gracias por formar parte de Finext!`,
      }));
      state.__birthdaysPosted[keyH] = Date.now();
      changed = true;
    }
  }
  return changed;
}

function publicTeamSlice(state, forUserId) {
  const user = (state.users || []).find((u) => u.id === forUserId);
  const access = normalizeAccess(state.access);
  return {
    access,
    absences: state.absences || [],
    approvals: canSeeApprovals(user, access) ? (state.approvals || []) : [],
    kbPages: state.kbPages || [],
    announcements: state.announcements || [],
    incidents: canSeeIncidents(user, access) ? (state.incidents || []) : [],
    releases: state.releases || [],
    okrs: state.okrs || [],
    okrMetrics: state.okrMetrics || null,
  };
}

module.exports = {
  blankAccess,
  normalizeAccess,
  ensureTeamCollections,
  seedItUsers,
  applyTeamOp,
  publicTeamSlice,
  runBirthdayPosts,
  isCeo,
};

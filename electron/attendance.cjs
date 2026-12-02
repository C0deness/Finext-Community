const CHANNEL_ID = "c-fichajes";
const CHANNEL_NAME = "fichajes";
const BOT_ID = "u-fichajes-bot";
const SEED_FLAG = "__fichajesV1";

const IN_LINES = [
  "¡Buen ritmo! El equipo arranca más fuerte contigo.",
  "Entrada registrada. Hoy sumamos juntos.",
  "Bienvenido al turno. Tu energía mueve el grupo.",
  "¡Allá vamos! Un día más construyendo Finext en equipo.",
];

const OUT_LINES = [
  "Turno cerrado con buen trabajo. Descansa y vuelve con fuerza.",
  "Salida registrada. Gracias por el empuje de hoy.",
  "Has dejado el listón alto. ¡Hasta el próximo fichaje!",
  "Cierre limpio. El equipo agradece tu constancia.",
];

function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)] || list[0];
}

function formatDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 60000));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours <= 0) return `${mins} min`;
  if (mins <= 0) return `${hours} h`;
  return `${hours} h ${mins} min`;
}

function ensureAttendanceBot(users) {
  let bot = users.find((user) => user.id === BOT_ID);
  if (!bot) {
    bot = {
      id: BOT_ID,
      name: "Fichajes Finext",
      title: "Control horario del equipo",
      color: "#0f9d7a",
      presence: "online",
      status: "Listo para fichar",
      statusEmoji: "⏱️",
      phone: "",
      tz: "Europe/Madrid",
      email: "fichajes@finextgp.es",
      role: "system",
    };
    users.push(bot);
  } else {
    bot.presence = "online";
    bot.status = bot.status || "Listo para fichar";
  }
  return bot;
}

function ensureAttendanceChannel(space, users) {
  const memberIds = users
    .filter((user) => user.role !== "system")
    .map((user) => user.id);
  const allMembers = [...new Set([...memberIds, BOT_ID, ...(space.memberIds || [])])];

  let channel = space.channels.find((item) => item.id === CHANNEL_ID || item.name === CHANNEL_NAME);
  if (!channel) {
    channel = {
      id: CHANNEL_ID,
      name: CHANNEL_NAME,
      topic: "Fichajes del equipo · entrada, salida y horas",
      description: "Canal del bot de Fichajes. Usa /entrar, /salir y /horas. Los administradores pueden consultar /horas @persona.",
      kind: "channel",
      private: false,
      memberIds: allMembers,
      starredBy: [...memberIds],
      bookmarks: [],
      canvas: "",
      leadUserId: null,
      areaId: "area-grupo",
    };
    space.channels.push(channel);
  } else {
    channel.topic = channel.topic || "Fichajes del equipo · entrada, salida y horas";
    channel.description = channel.description || "Canal del bot de Fichajes. Usa /entrar, /salir y /horas.";
    channel.private = false;
    channel.areaId = channel.areaId || "area-grupo";
    for (const id of allMembers) {
      if (!channel.memberIds.includes(id)) channel.memberIds.push(id);
    }
  }

  space.attendance = Array.isArray(space.attendance) ? space.attendance : [];

  if (!space[SEED_FLAG]) {
    space.messages = space.messages || [];
    space.messages.push({
      id: uid("m"),
      channelId: channel.id,
      parentId: null,
      userId: BOT_ID,
      text: [
        "⏱️ *Fichajes Finext* ya está activo en este canal.",
        "",
        "• `/entrar` — registra tu entrada con un mensaje al equipo",
        "• `/salir` — cierra el turno y calcula la jornada",
        "• `/horas` — consulta tu conteo por periodo",
        "• `/horas @compañero` — solo administradores",
        "",
        "Fichar aquí refuerza la coordinación y el ritmo compartido del equipo. ¡Vamos!",
      ].join("\n"),
      createdAt: Date.now(),
      editedAt: null,
      deleted: false,
      reactions: [],
      attachments: [],
      pinned: true,
    });
    space[SEED_FLAG] = true;
  }

  return channel;
}

function openEntryFor(attendance, userId) {
  return (attendance || []).find((item) => item.userId === userId && !item.outAt) || null;
}

function clockIn(space, users, actorId, note) {
  space.attendance = Array.isArray(space.attendance) ? space.attendance : [];
  const actor = users.find((user) => user.id === actorId);
  if (!actor || actor.role === "system") return { error: "Usuario no válido." };
  if (openEntryFor(space.attendance, actorId)) {
    return { error: "Ya tienes una entrada abierta. Usa /salir para cerrarla." };
  }
  ensureAttendanceBot(users);
  const channel = ensureAttendanceChannel(space, users);
  const now = Date.now();
  const line = pick(IN_LINES);
  const entry = {
    id: uid("att"),
    userId: actorId,
    inAt: now,
    outAt: null,
    note: String(note || "").trim().slice(0, 240),
    messageId: null,
  };
  space.attendance.unshift(entry);
  space.attendance = space.attendance.slice(0, 5000);
  const message = {
    id: uid("m"),
    channelId: channel.id,
    parentId: null,
    userId: BOT_ID,
    text: [
      `🟢 *${actor.name}* ha fichado la *entrada*`,
      new Date(now).toLocaleString("es-ES", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
      entry.note ? `Nota: ${entry.note}` : null,
      "",
      line,
    ].filter(Boolean).join("\n"),
    createdAt: now,
    editedAt: null,
    deleted: false,
    reactions: [{ emoji: "👋", userIds: [BOT_ID] }],
    attachments: [],
    pinned: false,
  };
  space.messages.push(message);
  entry.messageId = message.id;
  return { entry, channelId: channel.id, line, at: now };
}

function clockOut(space, users, actorId, note) {
  space.attendance = Array.isArray(space.attendance) ? space.attendance : [];
  const actor = users.find((user) => user.id === actorId);
  if (!actor || actor.role === "system") return { error: "Usuario no válido." };
  const entry = openEntryFor(space.attendance, actorId);
  if (!entry) {
    return { error: "No tienes una entrada abierta. Usa /entrar primero." };
  }
  ensureAttendanceBot(users);
  const channel = ensureAttendanceChannel(space, users);
  const now = Date.now();
  entry.outAt = now;
  if (note) {
    entry.note = [entry.note, String(note).trim().slice(0, 240)].filter(Boolean).join(" · ").slice(0, 240);
  }
  const durationMs = Math.max(0, now - entry.inAt);
  const durationLabel = formatDuration(durationMs);
  const line = pick(OUT_LINES);
  const message = {
    id: uid("m"),
    channelId: channel.id,
    parentId: null,
    userId: BOT_ID,
    text: [
      `🔴 *${actor.name}* ha fichado la *salida*`,
      `Jornada: ${durationLabel} · ${new Date(entry.inAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })} → ${new Date(now).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`,
      entry.note ? `Nota: ${entry.note}` : null,
      "",
      line,
    ].filter(Boolean).join("\n"),
    createdAt: now,
    editedAt: null,
    deleted: false,
    reactions: [{ emoji: "🙌", userIds: [BOT_ID] }],
    attachments: [],
    pinned: false,
  };
  space.messages.push(message);
  return {
    entry,
    channelId: channel.id,
    line,
    at: now,
    durationMs,
    durationLabel,
  };
}

module.exports = {
  CHANNEL_ID,
  CHANNEL_NAME,
  BOT_ID,
  ensureAttendanceBot,
  ensureAttendanceChannel,
  openEntryFor,
  clockIn,
  clockOut,
  formatDuration,
};

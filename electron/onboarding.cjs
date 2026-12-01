const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "onboarding");
const BOT_ID = "u-finext-bot";

const CHANNELS = [
  {
    id: "c-onboarding-finext",
    name: "onboarding-finext",
    topic: "Onboarding Finext · guías y archivos de arranque",
    description: "Canal de bienvenida a Finext. Descarga los archivos fijados para completar tu incorporación.",
    folder: "finext",
    bookmarks: [
      { id: "bm-finext-app", title: "Abrir Finext", href: "https://app.finextgp.es" },
    ],
    seedFlag: "__onboardingFinextV1",
  },
  {
    id: "c-onboarding-tucoxe",
    name: "onboarding-tucoxe",
    topic: "Onboarding tucoxe.es · CMS y marketplace",
    description: "Canal de bienvenida a tucoxe.es. Aquí están las guías fijadas del CMS y la publicación.",
    folder: "tucoxe",
    bookmarks: [
      { id: "bm-tucoxe-web", title: "Abrir tucoxe.es", href: "https://tucoxe.es" },
    ],
    seedFlag: "__onboardingTucoxeV1",
  },
];

function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function fileToAttachment(filePath) {
  const raw = fs.readFileSync(filePath);
  const name = path.basename(filePath);
  const mime = name.endsWith(".md") ? "text/markdown" : "text/plain";
  return {
    id: uid("f"),
    name,
    mime,
    dataUrl: `data:${mime};base64,${raw.toString("base64")}`,
  };
}

function loadPack(folder) {
  const dir = path.join(ROOT, folder);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => /\.(md|txt)$/i.test(name))
    .sort()
    .map((name) => fileToAttachment(path.join(dir, name)));
}

function ensureBot(users) {
  let bot = users.find((user) => user.id === BOT_ID);
  if (!bot) {
    bot = {
      id: BOT_ID,
      name: "Finext Onboarding",
      title: "Guías y recursos",
      color: "#2a85ff",
      presence: "online",
      status: "Documentación lista",
      statusEmoji: "📘",
      phone: "",
      tz: "Europe/Madrid",
      email: "onboarding@finextgp.es",
      role: "system",
    };
    users.push(bot);
  }
  return bot;
}

function ensureChannel(space, def, memberIds) {
  let channel = space.channels.find((item) => item.id === def.id || item.name === def.name);
  if (!channel) {
    channel = {
      id: def.id,
      name: def.name,
      topic: def.topic,
      description: def.description,
      kind: "channel",
      private: false,
      memberIds: [...memberIds],
      starredBy: [...memberIds],
      bookmarks: def.bookmarks.map((item) => ({ ...item })),
      canvas: "",
    };
    space.channels.push(channel);
  } else {
    channel.topic = channel.topic || def.topic;
    channel.description = channel.description || def.description;
    channel.private = false;
    channel.bookmarks = channel.bookmarks && channel.bookmarks.length
      ? channel.bookmarks
      : def.bookmarks.map((item) => ({ ...item }));
    for (const id of memberIds) {
      if (!channel.memberIds.includes(id)) channel.memberIds.push(id);
      if (!channel.starredBy.includes(id)) channel.starredBy.push(id);
    }
  }
  return channel;
}

function titleFromFile(name) {
  return name
    .replace(/^\d+-/, "")
    .replace(/\.md$/i, "")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function ensurePinnedFiles(space, channel, botId, files, seedFlag) {
  if (space[seedFlag]) {
    // Keep members on channel, but don't duplicate messages.
    return false;
  }
  const already = space.messages.some((message) => (
    message.channelId === channel.id
    && message.pinned
    && !message.deleted
    && (message.attachments || []).length
  ));
  if (already) {
    space[seedFlag] = true;
    return false;
  }

  const welcome = {
    id: uid("m"),
    channelId: channel.id,
    parentId: null,
    userId: botId,
    text: `Bienvenido a #${channel.name}.\n\nAquí tienes la documentación de onboarding. Los archivos de abajo están fijados: ábrelos o descárgalos cuando quieras.`,
    createdAt: Date.now() - 60_000,
    editedAt: null,
    deleted: false,
    reactions: [{ emoji: "👋", userIds: [botId] }],
    attachments: [],
    pinned: true,
  };
  space.messages.push(welcome);

  for (const file of files) {
    space.messages.push({
      id: uid("m"),
      channelId: channel.id,
      parentId: null,
      userId: botId,
      text: `📎 ${titleFromFile(file.name)}\nArchivo de onboarding listo para descargar.`,
      createdAt: Date.now() - 30_000,
      editedAt: null,
      deleted: false,
      reactions: [],
      attachments: [file],
      pinned: true,
    });
  }

  space[seedFlag] = true;
  return true;
}

function ensureOnboarding(space, users) {
  if (!space || !Array.isArray(space.channels) || !Array.isArray(space.messages)) return false;
  const bot = ensureBot(users);
  const memberIds = [...new Set([...(space.memberIds || []), bot.id, ...users.map((user) => user.id)])];
  if (!space.memberIds.includes(bot.id)) space.memberIds.push(bot.id);

  let changed = false;
  for (const def of CHANNELS) {
    const channel = ensureChannel(space, def, memberIds);
    const files = loadPack(def.folder);
    if (ensurePinnedFiles(space, channel, bot.id, files, def.seedFlag)) changed = true;
  }
  return changed;
}

module.exports = {
  BOT_ID,
  CHANNELS,
  ensureBot,
  ensureOnboarding,
};

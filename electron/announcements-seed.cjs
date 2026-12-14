/**
 * Anuncios oficiales iniciales. Se insertan por id estable; no sobrescriben existentes.
 */

const ANNOUNCEMENTS_SEED_FLAG = "__announcementsV1";

const ANNOUNCEMENTS_SEED = [
  {
    id: "ann-bienvenida-community",
    title: "Bienvenida a Finext Community",
    body: `Este es el espacio interno del grupo Finext · tucoxe.

Aquí encontrarás:
• Anuncios oficiales (esta sección) — comunicados que conviene leer y, si se pide, confirmar.
• Directorio — quién es quién, área, presencia y cobertura.
• Base de conocimiento — políticas, SOP y FAQ.
• Recursos Didácticos — formaciones en vídeo.

El chat sirve para coordinar; lo estable vive en Anuncios y Conocimiento.`,
    pinned: true,
    requireAck: true,
  },
  {
    id: "ann-canales-voz",
    title: "Canales de voz disponibles",
    body: `Ya puedes unirte a las salas de voz desde la barra lateral (Canales de voz).

• Sala general, Marketing, Atención al Cliente, Informática y Focus son abiertas al equipo.
• Dirección es privada: solo Roberto, Finext y Néstor.

Al abrir una sala te unes al audio automáticamente.`,
    pinned: false,
    requireAck: false,
  },
  {
    id: "ann-lectura-obligatoria",
    title: "Confirma la lectura de los comunicados importantes",
    body: `Cuando un anuncio lleve «Confirmación requerida», pulsa «He leído» para que dirección sepa que llegó el mensaje.

No sustituye al canal #anuncios: ambos se mantienen sincronizados al publicar desde aquí.`,
    pinned: false,
    requireAck: true,
  },
];

function ensureAnnouncementsSeed(space, users) {
  space.announcements = Array.isArray(space.announcements) ? space.announcements : [];
  if (space[ANNOUNCEMENTS_SEED_FLAG]) return 0;

  const bot = (users || []).find((u) => u.role === "system") || (users || [])[0];
  const author = bot ? bot.id : "system";
  const existing = new Set(space.announcements.map((row) => row.id));
  const now = Date.now();
  let added = 0;

  for (const seed of ANNOUNCEMENTS_SEED) {
    if (existing.has(seed.id)) continue;
    space.announcements.push({
      id: seed.id,
      title: seed.title,
      body: seed.body,
      pinned: Boolean(seed.pinned),
      requireAck: Boolean(seed.requireAck),
      createdBy: author,
      createdAt: now - added * 1000,
      updatedAt: now - added * 1000,
      ackUserIds: [],
      expiresAt: null,
    });
    added += 1;
  }

  space[ANNOUNCEMENTS_SEED_FLAG] = true;
  if (added) space.announcements = space.announcements.slice(0, 300);
  return added;
}

module.exports = { ANNOUNCEMENTS_SEED, ANNOUNCEMENTS_SEED_FLAG, ensureAnnouncementsSeed };

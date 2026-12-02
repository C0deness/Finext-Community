/**
 * Listas iniciales del equipo Finext · tucoxe.es
 * Se insertan por id estable; no sobrescriben listas ya existentes.
 */

function item(id, text, done = false) {
  return { id, text, done, assigneeId: null };
}

const LIST_SEED = [
  {
    id: "list-onboarding-finext",
    title: "Onboarding nuevo miembro · Finext",
    channelId: "c-onboarding-finext",
    items: [
      item("li-ob-1", "Alta en Finext Community con correo corporativo"),
      item("li-ob-2", "Completar perfil (puesto, cumple, aniversario, cobertura)"),
      item("li-ob-3", "Acceso a app.finextgp.es (rol interno correcto)"),
      item("li-ob-4", "Conectar Google Workspace (Calendar / Drive)"),
      item("li-ob-5", "Leer Base de conocimiento → Qué es Finext + flujo de operación"),
      item("li-ob-6", "Presentarse en #general"),
      item("li-ob-7", "Unirse a canales de su área y revisar #anuncios"),
      item("li-ob-8", "Probar /entrar y /salir en #fichajes"),
      item("li-ob-9", "Revisar con el responsable: accesos OK y dudas"),
    ],
  },
  {
    id: "list-onboarding-tucoxe",
    title: "Onboarding · tucoxe.es CMS / marketplace",
    channelId: "c-onboarding-tucoxe",
    items: [
      item("li-tx-1", "Abrir tucoxe.es CMS desde Community"),
      item("li-tx-2", "Confirmar rol (editor / publicador / admin)"),
      item("li-tx-3", "Leer checklist de publicación en Conocimiento"),
      item("li-tx-4", "Crear una ficha de prueba en borrador"),
      item("li-tx-5", "Revisar galería, precio, categoría y stock"),
      item("li-tx-6", "Vista previa escritorio + móvil"),
      item("li-tx-7", "Publicar solo tras validación del responsable"),
      item("li-tx-8", "Avisar en #tucoxe-marketplace si el cambio es relevante"),
    ],
  },
  {
    id: "list-ops-diaria",
    title: "Checklist diario · Operaciones Finext",
    channelId: "c-finext-general",
    items: [
      item("li-op-1", "Revisar operaciones nuevas / sin asignar"),
      item("li-op-2", "Actualizar estados (estudio → aprobada → recuperada → formalizada)"),
      item("li-op-3", "Documentación pendiente: pedir al colaborador lo que falte"),
      item("li-op-4", "Escalar bloqueos de entidad en #finext-producto o al comercial"),
      item("li-op-5", "Cerrar formalizaciones del día con notas claras"),
      item("li-op-6", "Revisar importes pendientes de cobro críticos"),
      item("li-op-7", "Dejar handoff escrito si hay cambio de turno"),
    ],
  },
  {
    id: "list-colaborador-alta",
    title: "Alta de concesionario colaborador",
    channelId: "c-comercial",
    items: [
      item("li-col-1", "Recoger datos fiscales y de contacto del concesionario"),
      item("li-col-2", "Definir comercial Finext responsable y SLA"),
      item("li-col-3", "Acordar % comisión / condiciones económicas"),
      item("li-col-4", "Crear ficha en panel Finext (Colaboradores)"),
      item("li-col-5", "Dar accesos de colaborador (no Community interno)"),
      item("li-col-6", "Enviar guía de envío de operaciones"),
      item("li-col-7", "Primera operación piloto supervisada"),
      item("li-col-8", "Programar seguimiento a 15 días"),
    ],
  },
  {
    id: "list-publicacion-ficha",
    title: "Publicar ficha en tucoxe.es",
    channelId: "c-tucoxe-marketplace",
    items: [
      item("li-pub-1", "Título claro y sin erratas"),
      item("li-pub-2", "Descripción completa y actualizada"),
      item("li-pub-3", "Categoría / etiquetas correctas"),
      item("li-pub-4", "Precio e impuestos revisados"),
      item("li-pub-5", "Stock / disponibilidad coherente"),
      item("li-pub-6", "Imágenes de calidad + orden de galería"),
      item("li-pub-7", "Vista previa escritorio y móvil"),
      item("li-pub-8", "Estado: publicado (no borrador)"),
      item("li-pub-9", "Compartir enlace en #tucoxe-marketplace si aplica"),
    ],
  },
  {
    id: "list-lanzamiento",
    title: "Checklist de lanzamiento / release",
    channelId: "c-desarrollo",
    items: [
      item("li-rel-1", "Alcance cerrado y responsable asignado"),
      item("li-rel-2", "Pruebas en entorno de staging / QA"),
      item("li-rel-3", "Migraciones / config documentadas"),
      item("li-rel-4", "Rollback acordado"),
      item("li-rel-5", "Despliegue a producción"),
      item("li-rel-6", "Smoke test post-deploy"),
      item("li-rel-7", "Publicar en Sala de lanzamientos (+ #anuncios)"),
      item("li-rel-8", "Avisar a áreas afectadas (ops / comercial / tucoxe)"),
    ],
  },
  {
    id: "list-firma-contrato",
    title: "Circuito de firma de contrato / documento",
    channelId: "c-admin-contabilidad",
    items: [
      item("li-sig-1", "Documento final revisado (PDF)"),
      item("li-sig-2", "Subir a módulo Firmas de Community"),
      item("li-sig-3", "Añadir firmantes en orden correcto"),
      item("li-sig-4", "Enviar solicitud y avisar por DM/canal"),
      item("li-sig-5", "Seguimiento hasta completed"),
      item("li-sig-6", "Archivar copia firmada en Drive / expediente"),
      item("li-sig-7", "Si es decisión de gasto: registrar también en Decisiones"),
    ],
  },
  {
    id: "list-cierre-mes",
    title: "Cierre de mes · Admin / Finanzas",
    channelId: "c-admin-contabilidad",
    items: [
      item("li-mes-1", "Recoger facturas emitidas / recibidas del mes"),
      item("li-mes-2", "Conciliar cobros de comisiones Finext"),
      item("li-mes-3", "Revisar importes pendientes con colaboradores"),
      item("li-mes-4", "Cuadrar proveedores y pedidos abiertos"),
      item("li-mes-5", "Informe interno Finext del mes (panel Informes)"),
      item("li-mes-6", "Compartir resumen en #reporting-financiero"),
      item("li-mes-7", "Archivar evidencias en Drive (carpeta del mes)"),
    ],
  },
  {
    id: "list-incidencia-ti",
    title: "Resolver incidencia IT",
    channelId: "c-soporte-ti",
    items: [
      item("li-it-1", "Incidencia creada por dirección (módulo Incidencias)"),
      item("li-it-2", "Asignar a Informática (p. ej. Pablo Puch)"),
      item("li-it-3", "Reproducir / acotar impacto"),
      item("li-it-4", "Comunicar ETA en comentario de la incidencia"),
      item("li-it-5", "Aplicar fix / cambio"),
      item("li-it-6", "Validar con quien reportó"),
      item("li-it-7", "Marcar resolved / closed"),
      item("li-it-8", "Si aplica: nota en Sala de lanzamientos"),
    ],
  },
  {
    id: "list-reunion-comercial",
    title: "Preparar reunión con colaborador",
    channelId: "c-ventas",
    items: [
      item("li-rc-1", "Sacar informe del colaborador (periodo acordado)"),
      item("li-rc-2", "Revisar formalizadas, conversión e importe pendiente"),
      item("li-rc-3", "Listar operaciones bloqueadas y causas"),
      item("li-rc-4", "Propuesta de siguientes pasos / SLA"),
      item("li-rc-5", "Agendar Meet / evento en Calendar"),
      item("li-rc-6", "Acta breve en #clientes o #comercial tras la reunión"),
    ],
  },
];

function ensureListsSeed(space, users) {
  space.lists = Array.isArray(space.lists) ? space.lists : [];
  const bot = (users || []).find((u) => u.role === "system") || (users || [])[0];
  const ownerId = bot ? bot.id : "system";
  const existing = new Set(space.lists.map((list) => list.id));
  const channelIds = new Set((space.channels || []).map((c) => c.id));
  const now = Date.now();
  let added = 0;
  for (const seed of LIST_SEED) {
    if (existing.has(seed.id)) continue;
    const channelId = seed.channelId && channelIds.has(seed.channelId) ? seed.channelId : null;
    space.lists.push({
      id: seed.id,
      title: seed.title,
      channelId,
      ownerId,
      items: seed.items.map((row) => ({ ...row })),
      createdAt: now,
    });
    added += 1;
  }
  if (added) space.lists = space.lists.slice(0, 200);
  return added;
}

module.exports = { LIST_SEED, ensureListsSeed };

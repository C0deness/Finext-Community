/**
 * Estructura de canales y áreas del grupo Finext / tucoxe.es.
 * Se aplica a cada workspace sin duplicar canales ya existentes.
 */

const SEED_FLAG = "__orgStructureV2";

const AREAS = [
  {
    id: "area-grupo",
    name: "Grupo empresarial",
    sectionName: "Grupo",
    channels: [
      {
        id: "c-general",
        name: "general",
        topic: "Anuncios transversales del grupo Finext · tucoxe",
        description: "Canal principal del espacio. Comunicación abierta de todo el grupo empresarial.",
        private: false,
        aliases: [],
      },
      {
        id: "c-anuncios",
        name: "anuncios",
        topic: "Comunicados oficiales del grupo",
        description: "Solo anuncios formales: políticas, calendario, hitos y novedades de dirección.",
        private: false,
        aliases: ["anuncios-grupo"],
      },
      {
        id: "c-fichajes",
        name: "fichajes",
        topic: "Fichajes del equipo · entrada, salida y horas",
        description: "Canal del bot de Fichajes. Usa /entrar, /salir y /horas.",
        private: false,
        aliases: ["attendance", "horarios"],
      },
      {
        id: "c-direccion",
        name: "direccion",
        topic: "Comité de dirección",
        description: "Canal privado de dirección del grupo. Decisiones, OKR y seguimiento ejecutivo.",
        private: true,
        aliases: [],
      },
    ],
  },
  {
    id: "area-finext",
    name: "Finext",
    sectionName: "Finext",
    channels: [
      {
        id: "c-finext-general",
        name: "finext-general",
        topic: "Operaciones Finext",
        description: "Día a día de Finext: coordinación de equipo, novedades internas y seguimiento.",
        private: false,
        aliases: ["finext"],
      },
      {
        id: "c-finext-producto",
        name: "finext-producto",
        topic: "Producto y panel Finext",
        description: "Roadmap, incidencias de producto y mejoras del panel Finext.",
        private: false,
        aliases: [],
      },
      {
        id: "c-onboarding-finext",
        name: "onboarding-finext",
        topic: "Onboarding Finext · guías y archivos de arranque",
        description: "Canal de bienvenida a Finext. Documentación fijada para la incorporación.",
        private: false,
        aliases: [],
      },
    ],
  },
  {
    id: "area-tucoxe",
    name: "tucoxe.es",
    sectionName: "tucoxe.es",
    channels: [
      {
        id: "c-tucoxe-general",
        name: "tucoxe-general",
        topic: "Operaciones tucoxe.es",
        description: "Coordinación del marketplace y del CMS tucoxe.es.",
        private: false,
        aliases: ["tucoxe"],
      },
      {
        id: "c-tucoxe-marketplace",
        name: "tucoxe-marketplace",
        topic: "Marketplace · inventario y ventas",
        description: "Publicaciones, stock, catálogo y seguimiento comercial del marketplace.",
        private: false,
        aliases: ["marketplace"],
      },
      {
        id: "c-tucoxe-cms",
        name: "tucoxe-cms",
        topic: "CMS tucoxe.es",
        description: "Contenidos, fichas y publicación en el CMS.",
        private: false,
        aliases: ["cms"],
      },
      {
        id: "c-onboarding-tucoxe",
        name: "onboarding-tucoxe",
        topic: "Onboarding tucoxe.es · CMS y marketplace",
        description: "Canal de bienvenida a tucoxe.es con guías fijadas.",
        private: false,
        aliases: [],
      },
    ],
  },
  {
    id: "area-admin",
    name: "Administración y Contabilidad",
    sectionName: "Admin · Contabilidad",
    channels: [
      {
        id: "c-admin-contabilidad",
        name: "admin-contabilidad",
        topic: "Administración y contabilidad",
        description: "Gestión administrativa, asientos, cierres y coordinación contable del grupo.",
        private: false,
        aliases: ["contabilidad-administracion", "contabilidad", "administracion"],
      },
      {
        id: "c-facturacion",
        name: "facturacion",
        topic: "Facturación emitida y recibida",
        description: "Facturas, cobros pendientes y seguimiento documental de facturación.",
        private: false,
        aliases: [],
      },
      {
        id: "c-proveedores",
        name: "proveedores",
        topic: "Proveedores y compras",
        description: "Altas de proveedor, pedidos, contratos y seguimiento de compras.",
        private: false,
        aliases: [],
      },
    ],
  },
  {
    id: "area-comercial",
    name: "Comercial",
    sectionName: "Comercial",
    channels: [
      {
        id: "c-comercial",
        name: "comercial",
        topic: "Equipo comercial",
        description: "Pipeline, campañas y coordinación comercial Finext · tucoxe.",
        private: false,
        aliases: ["ventas-comercial"],
      },
      {
        id: "c-ventas",
        name: "ventas",
        topic: "Ventas y oportunidades",
        description: "Oportunidades abiertas, cierres y handoff a operaciones.",
        private: false,
        aliases: [],
      },
      {
        id: "c-clientes",
        name: "clientes",
        topic: "Atención y cuenta de clientes",
        description: "Seguimiento de cuentas, incidencias de cliente y renovaciones.",
        private: false,
        aliases: ["atencion-cliente"],
      },
    ],
  },
  {
    id: "area-ti",
    name: "Informática",
    sectionName: "Informática",
    channels: [
      {
        id: "c-informatica",
        name: "informatica",
        topic: "Sistemas e informática",
        description: "Infraestructura, accesos, seguridad y coordinación del área TI.",
        private: false,
        aliases: ["ti", "sistemas"],
      },
      {
        id: "c-soporte-ti",
        name: "soporte-ti",
        topic: "Soporte interno",
        description: "Tickets de soporte a usuarios del grupo: correos, equipos y accesos.",
        private: false,
        aliases: ["soporte", "helpdesk"],
      },
      {
        id: "c-desarrollo",
        name: "desarrollo",
        topic: "Desarrollo y producto técnico",
        description: "Entregas técnicas, despliegues, bugs y mejoras de las plataformas.",
        private: false,
        aliases: ["dev", "engineering"],
      },
    ],
  },
  {
    id: "area-finanzas",
    name: "Finanzas",
    sectionName: "Finanzas",
    channels: [
      {
        id: "c-finanzas",
        name: "finanzas",
        topic: "Finanzas del grupo",
        description: "Planificación financiera, presupuestos y control de gestión.",
        private: false,
        aliases: ["financiero", "financieros"],
      },
      {
        id: "c-tesoreria",
        name: "tesoreria",
        topic: "Tesorería y liquidez",
        description: "Bancos, pagos, cobros y previsión de caja.",
        private: true,
        aliases: [],
      },
      {
        id: "c-reporting-financiero",
        name: "reporting-financiero",
        topic: "Reporting y control",
        description: "Informes, KPIs financieros y reporting a dirección.",
        private: false,
        aliases: ["reporting", "control-gestion"],
      },
    ],
  },
];

function findChannel(space, def) {
  const aliases = new Set([def.name, ...(def.aliases || [])]);
  return (space.channels || []).find((channel) => (
    channel.kind === "channel"
    && (channel.id === def.id || aliases.has(channel.name))
  ));
}

function ensureChannel(space, def, memberIds) {
  let channel = findChannel(space, def);
  if (!channel) {
    channel = {
      id: def.id,
      name: def.name,
      topic: def.topic,
      description: def.description,
      kind: "channel",
      private: Boolean(def.private),
      memberIds: def.private ? [...memberIds].slice(0, Math.max(1, memberIds.length)) : [...memberIds],
      starredBy: [],
      bookmarks: [],
      canvas: "",
      leadUserId: null,
      areaId: null,
    };
    // Privados: solo owners/admins si se detectan; si no, todos (se ajusta en UI).
    if (def.private) {
      const privileged = memberIds.filter((id) => {
        /* memberIds alone — refined below by caller if users passed */
        return true;
      });
      channel.memberIds = privileged.length ? privileged : [...memberIds];
    }
    space.channels.push(channel);
  } else {
    if (!channel.topic) channel.topic = def.topic;
    if (!channel.description) channel.description = def.description;
    if (channel.leadUserId == null) channel.leadUserId = null;
    if (def.private && channel.private == null) channel.private = true;
    for (const id of memberIds) {
      if (!channel.private && !channel.memberIds.includes(id)) channel.memberIds.push(id);
    }
  }
  return channel;
}

function privilegedIds(users, fallbackIds) {
  const ids = (users || [])
    .filter((user) => /owner|admin|director|ceo|cto|maestro/i.test(`${user.role || ""} ${user.title || ""}`))
    .map((user) => user.id);
  return ids.length ? ids : [...fallbackIds];
}

function ensureOrgStructure(space, users) {
  if (!space || !Array.isArray(space.channels)) return false;
  const allIds = [...new Set([...(space.memberIds || []), ...(users || []).map((user) => user.id)])];
  const privateIds = privilegedIds(users, allIds);
  space.areas = Array.isArray(space.areas) ? space.areas : [];

  let changed = !space[SEED_FLAG];
  const areas = [];

  for (const areaDef of AREAS) {
    const channelIds = [];
    for (const def of areaDef.channels) {
      const members = def.private ? privateIds : allIds;
      const channel = ensureChannel(space, def, members);
      if (def.private) {
        channel.private = true;
        for (const id of privateIds) {
          if (!channel.memberIds.includes(id)) channel.memberIds.push(id);
        }
      }
      channel.areaId = areaDef.id;
      channelIds.push(channel.id);
    }

    let area = space.areas.find((item) => item.id === areaDef.id);
    if (!area) {
      area = { id: areaDef.id, name: areaDef.name, leadUserId: null, channelIds };
      changed = true;
    } else {
      area.name = areaDef.name;
      area.channelIds = [...new Set([...channelIds, ...(area.channelIds || [])])];
      if (area.leadUserId == null) area.leadUserId = null;
    }
    areas.push(area);
  }

  // Conservar áreas custom no plantilla
  for (const area of space.areas) {
    if (!areas.some((item) => item.id === area.id)) areas.push(area);
  }
  space.areas = areas;
  space[SEED_FLAG] = true;
  return changed;
}

function orgSectionsTemplate() {
  return AREAS.map((area) => ({
    id: `sec-${area.id}`,
    name: area.sectionName,
    channelNames: area.channels.map((channel) => channel.name),
    aliases: area.channels.flatMap((channel) => channel.aliases || []),
  }));
}

module.exports = {
  SEED_FLAG,
  AREAS,
  ensureOrgStructure,
  orgSectionsTemplate,
};

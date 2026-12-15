/**
 * Páginas iniciales de la Base de conocimiento Finext · tucoxe.es
 * Se insertan por id estable; no sobrescriben páginas ya existentes.
 */

const KB_SEED = [
  {
    id: "kb-grupo-que-somos",
    title: "Qué somos · Grupo Finext · tucoxe",
    areaId: "area-grupo",
    tags: ["grupo", "visión", "onboarding"],
    body: `# Qué somos

Somos un **grupo empresarial** con dos motores conectados:

1. **Finext** — plataforma de financiación de vehículos para concesionarios colaboradores.
2. **tucoxe.es** — marketplace y CMS de inventario/publicación de coches.

Community es el espacio interno donde el equipo coordina operaciones, producto, comercial, admin e informática.

## Cómo encaja todo
- El concesionario colabora con Finext para **gestionar y formalizar financiación**.
- tucoxe refuerza el **catálogo y la visibilidad** del stock.
- El panel Finext (\`app.finextgp.es\`) es la herramienta de trabajo del día a día operativo.
- Esta app (Finext Community) es la **oficina digital** del equipo interno.

## Principios
- Cliente y colaborador primero: claridad, trazabilidad y velocidad.
- Datos reales en el panel; chat para coordinar, no para archivar.
- Documentación estable vive aquí (Base de conocimiento) o en Drive.
`,
  },
  {
    id: "kb-finext-que-es",
    title: "Qué es Finext",
    areaId: "area-finext",
    tags: ["finext", "producto", "financiación"],
    body: `# Qué es Finext

Finext es la **plataforma de financiación** del grupo: conecta al equipo interno con **concesionarios colaboradores** para gestionar operaciones de financiación de vehículos de extremo a extremo.

## Para quién
- **Equipo Finext** (operaciones, comercial, producto, dirección).
- **Concesionarios colaboradores** que envían y siguen operaciones.
- **Dirección** que necesita reporting, rentabilidad y control.

## Qué resuelve
- Entrada y seguimiento de operaciones (gestión → aprobación → recuperación → formalización).
- Visibilidad por colaborador, comercial y periodo.
- Informes internos y para colaboradores (actividad, conversión, plazos, intereses, mix de entidades, cobro).
- Herramientas satélite: OCR/documentos, bots, stock intelligence, Community.

## URL
- Panel: https://app.finextgp.es
- Community: app de escritorio Finext Community

## Qué no es
No es un CRM genérico ni un marketplace. El catálogo público de vehículos vive en **tucoxe.es**; Finext es la capa de **financiación y operaciones**.
`,
  },
  {
    id: "kb-finext-flujo-operacion",
    title: "Flujo de una operación de financiación",
    areaId: "area-finext",
    tags: ["sop", "operaciones", "flujo", "financiación"],
    body: `# Flujo de una operación

Ciclo típico en Finext (nombres pueden variar ligeramente en el panel, la lógica es la misma):

1. **Alta / recepción** — llega la operación del colaborador (datos del cliente, vehículo, importe, plazos).
2. **Gestión** — el equipo revisa documentación, completa campos y la mueve en el pipeline.
3. **Aprobación** — la entidad / proceso da luz verde (o se rechaza / se pide info).
4. **Recuperación** — se cierra el circuito documental/económico pendiente tras la aprobación.
5. **Formalización** — operación cerrada y contabilizable como éxito operativo.
6. **Cobro / comisión** — seguimiento de importes pendientes con el colaborador según condiciones.

## Buenas prácticas
- Mantén el **estado** actualizado el mismo día del cambio.
- Usa notas claras: qué falta, quién espera, próxima acción.
- No duplicates operaciones: busca por colaborador / cliente antes de crear.
- Si hay bloqueo de entidad o documentación, avisa en \`#finext-general\` o al comercial responsable.

## Métricas que importan
- Volumen gestionado / formalizado
- Conversión (formalizadas / gestionadas)
- Plazo medio e interés medio
- Importe pendiente de cobro
- Mix de entidades financieras
`,
  },
  {
    id: "kb-finext-glosario",
    title: "Glosario Finext",
    areaId: "area-finext",
    tags: ["glosario", "finext"],
    body: `# Glosario

- **Colaborador / concesionario** — partner que envía operaciones a Finext.
- **Operación** — expediente de financiación asociado a un vehículo/cliente.
- **Gestionada** — en tratamiento activo por el equipo.
- **Aprobada** — aceptada por la entidad/circuito de riesgo.
- **Recuperada** — cerrados los flecos post-aprobación necesarios.
- **Formalizada** — operación cerrada con éxito operativo.
- **Volumen financiado** — importe asociado a formalizaciones.
- **Importe pendiente** — dinero aún por cobrar/liquidar con el colaborador.
- **SLA** — compromiso de tiempo de respuesta/gestión con el colaborador.
- **Comisión** — % o condiciones económicas del acuerdo con el colaborador.
- **Comercial Finext** — persona interna responsable de la cuenta del colaborador.
- **Entidad** — banco / financiera con la que se estructura la operación.
- **OCR Connect** — captura/lectura de documentación para acelerar altas.
`,
  },
  {
    id: "kb-finext-panel",
    title: "Panel Finext · módulos y acceso",
    areaId: "area-finext",
    tags: ["panel", "accesos", "app"],
    body: `# Panel Finext

**URL:** https://app.finextgp.es  
Entra con tu cuenta corporativa. Desde Community: barra lateral → **Finext**.

## Módulos habituales
- **Operaciones** — pipeline y detalle de expedientes.
- **Colaboradores** — fichas, condiciones, actividad.
- **Informes** — internos Finext y para colaboradores (periodo, ámbito, tipo).
- **Equipo / configuración** — según tu rol (owner, admin, member).

## Roles internos (Community / Supabase)
- **owner / admin** — administración, reportes amplios, permisos.
- **member** — trabajo diario de operaciones/comercial.
- Las cuentas de **concesionario** no son el equipo corporativo de Community.

## Si no puedes entrar
1. Comprueba correo y contraseña corporativos.
2. Confirma que tu usuario es interno Finext (no colaborador).
3. Avisa en \`#soporte-ti\` o crea incidencia (solo dirección) para Informática.
`,
  },
  {
    id: "kb-tucoxe-que-es",
    title: "Qué es tucoxe.es",
    areaId: "area-tucoxe",
    tags: ["tucoxe", "marketplace"],
    body: `# Qué es tucoxe.es

**tucoxe.es** es el **marketplace** y la capa de **CMS/inventario** del grupo para publicar y gestionar vehículos.

## Para qué sirve
- Publicar fichas de coches al catálogo público.
- Mantener inventario, precios, fotos y estados (borrador / publicado).
- Dar visibilidad comercial al stock del ecosistema Finext / partners.

## Entradas
- Web pública: https://tucoxe.es
- CMS desde Community → **tucoxe.es CMS**

## Relación con Finext
tucoxe muestra y ordena el **producto (vehículo)**; Finext gestiona la **financiación** cuando hay operación. No mezclar incidencias de publicación web con expedientes de financiación.
`,
  },
  {
    id: "kb-tucoxe-publicar",
    title: "Checklist de publicación · tucoxe",
    areaId: "area-tucoxe",
    tags: ["publicación", "checklist", "cms"],
    body: `# Checklist antes de publicar

## Contenido
- [ ] Título claro, sin erratas
- [ ] Descripción completa y actualizada
- [ ] Categoría / etiquetas correctas
- [ ] Precio e impuestos revisados
- [ ] Stock / disponibilidad coherente

## Medios
- [ ] Imágenes con buena calidad
- [ ] Orden de galería correcto (portada primero)
- [ ] Sin marcas de agua indebidas

## Validación
- [ ] Vista previa escritorio y móvil
- [ ] Enlaces internos/externos OK
- [ ] SEO básico (título / meta si aplica)
- [ ] Estado final: **publicado** (no borrador)

## Después
- Avisa en \`#tucoxe-marketplace\` si el cambio es relevante.
- Si algo sale mal en producción, avisa enseguida en \`#tucoxe-cms\` / Informática.
`,
  },
  {
    id: "kb-tucoxe-roles",
    title: "Roles y flujo CMS · tucoxe",
    areaId: "area-tucoxe",
    tags: ["cms", "roles", "seguridad"],
    body: `# Roles CMS

- **Editor** — crea y edita borradores.
- **Publicador** — pasa a publicado y gestiona catálogo.
- **Admin** — permisos, configuración y usuarios CMS.

## Flujo recomendado
1. Crear o editar en **borrador**
2. Pasar el checklist de publicación
3. Publicar
4. Verificar en https://tucoxe.es
5. Informar al equipo si el cambio es amplio (precios, campañas, home)

## Seguridad
- No reenvíes credenciales por chat.
- Cierra sesión en equipos compartidos.
- Usa la bóveda de Community para secretos compartidos autorizados.
`,
  },
  {
    id: "kb-community-guia",
    title: "Cómo usamos Finext Community",
    areaId: "area-grupo",
    tags: ["community", "canales", "hábitos"],
    body: `# Finext Community

Es nuestra alternativa interna a Slack: canales por área, DMs, firmas, fichajes, bóveda, Google/Outlook y módulos de equipo.

## Dónde va cada cosa
- **#anuncios** — comunicados oficiales.
- **#general** — conversación abierta del grupo.
- **Canales de área** — Finext, tucoxe, comercial, admin, informática, finanzas.
- **Hoy** — briefing personal al abrir.
- **Base de conocimiento** — políticas y how-to (esta sección).
- **Sala de lanzamientos** — changelog interno (pertenencia + ritmo de producto).

## Hábitos
- Prefiere canal de área a DM cuando el tema afecta a más de dos personas.
- Guarda en **Más tarde** lo que no puedas atender ahora.
- No uses el chat como archivo eterno: documenta aquí o en Drive.
`,
  },
  {
    id: "kb-fichajes-firmas",
    title: "Fichajes, firmas y bóveda",
    areaId: "area-grupo",
    tags: ["fichajes", "firmas", "seguridad"],
    body: `# Fichajes
Canal \`#fichajes\` + comandos:
- \`/entrar\` — ficha entrada
- \`/salir\` — ficha salida
- \`/horas\` — tu jornada (admins: \`/horas @persona\`)

# Firmas
Módulo **Firmas** en Más: sube PDF, añade firmantes, recoge firma digital. Distinto de **Decisiones** (sí/no ejecutivo sin PDF).

# Bóveda
Gestor de contraseñas del espacio. Solo CEO/admins y usuarios con acceso explícito. Nunca pegues secretos en canales públicos.
`,
  },
  {
    id: "kb-ausencias-directorio",
    title: "Ausencias, directorio y coberturas",
    areaId: "area-grupo",
    tags: ["ausencias", "RRHH", "directorio"],
    body: `# Ausencias
En **Más → Ausencias**:
1. Solicita vacaciones / baja / asuntos propios.
2. Aprueba el **responsable de área** o un CEO.
3. Al aprobarse, se avisa en el canal del área.

# Directorio
Organigrama por áreas, responsables y quién cubre a quién. Completa en tu perfil:
- Cumpleaños
- Aniversario en Finext
- Persona de cobertura

Los cumples y aniversarios se publican automáticamente en anuncios.
`,
  },
  {
    id: "kb-comercial-playbook",
    title: "Playbook comercial Finext · tucoxe",
    areaId: "area-comercial",
    tags: ["comercial", "colaboradores", "ventas"],
    body: `# Playbook comercial

## Finext
- Cuida la relación con el **colaborador**: SLA, claridad de estado, feedback de entidades.
- Escala a operaciones con contexto (qué falta, urgencia, historial).
- Usa informes de colaboradores para reuniones de seguimiento (actividad, conversión, pendientes).

## tucoxe
- Coordina campañas y destacados con marketplace/CMS.
- No publiques fichas a medias: checklist primero.

## Handoff
Oportunidad → operaciones Finext cuando hay financiación en juego. Deja el hilo en \`#ventas\` / \`#comercial\` con próximo paso y dueño.
`,
  },
  {
    id: "kb-admin-contabilidad",
    title: "Admin · Contabilidad · apuntes de trabajo",
    areaId: "area-admin",
    tags: ["contabilidad", "facturación", "proveedores"],
    body: `# Administración y contabilidad

Canales:
- \`#admin-contabilidad\` — coordinación general
- \`#facturacion\` — emitida / recibida y cobros
- \`#proveedores\` — altas, pedidos y contratos

## Buenas prácticas
- Adjunta facturas/PDF con nombre claro (\`YYYY-MM_proveedor_concepto.pdf\`).
- Si hay firma contractual, usa el módulo **Firmas**.
- Decisiones de gasto relevantes: módulo **Decisiones** (CEO + designados).
`,
  },
  {
    id: "kb-informatica",
    title: "Informática · incidencias y releases",
    areaId: "area-ti",
    tags: ["it", "incidencias", "releases"],
    body: `# Informática

## Incidencias
- Solo **CEO** crea incidencias.
- Solo **CEO + Informática** las ven.
- **Informática resuelve** (asignación por defecto: Pablo Puch).
- Estados: open → in_progress → resolved → closed.

## Sala de lanzamientos
Changelog interno visible para **todo el equipo**. Publican CEO/admins e Informática. Sirve para celebrar progreso y alinear al grupo.

## Canales
- \`#informatica\` · \`#soporte-ti\` · \`#desarrollo\`
`,
  },
  {
    id: "kb-finanzas",
    title: "Finanzas · reporting y control",
    areaId: "area-finanzas",
    tags: ["finanzas", "reporting", "tesorería"],
    body: `# Finanzas

Canales:
- \`#finanzas\` — planificación y control
- \`#tesoreria\` — privado, liquidez y movimientos sensibles
- \`#reporting-financiero\` — KPIs e informes a dirección

## Enlace con Finext
Los informes de operaciones/colaboradores del panel alimentan la conversación de rentabilidad. No copies tablas sensibles en \`#general\`: usa canales de finanzas o Decisiones.
`,
  },
  {
    id: "kb-seguridad",
    title: "Seguridad y datos · normas del equipo",
    areaId: "area-grupo",
    tags: ["politica", "seguridad", "datos", "RGPD"],
    body: `# Seguridad

- No compartas contraseñas, tokens ni JSON de Supabase por chat público.
- Datos de clientes y colaboradores: mínimo necesario, solo en herramientas autorizadas.
- Cierra sesión en equipos compartidos (CMS, panel, Google).
- Credenciales compartidas → **Bóveda** (con acceso controlado).
- Si sospechas de filtración: avisa a dirección + Informática de inmediato.
`,
  },
  {
    id: "kb-faq-community",
    title: "FAQ · Finext Community",
    areaId: "area-grupo",
    tags: ["faq", "community", "preguntas"],
    body: `# Preguntas frecuentes

**¿Dónde publico un comunicado oficial?**
En **Anuncios** (Más → Anuncios o sección Empresa). Si pides confirmación, el equipo debe pulsar «He leído». También se refleja en #anuncios.

**¿Dónde busco una política o procedimiento?**
En **Base de conocimiento**, pestañas Políticas / SOP / FAQ. El chat no es el archivo.

**¿Cómo encuentro a alguien del equipo?**
**Directorio**: busca por nombre, filtra por área o presencia, y abre un mensaje directo.

**¿Dónde están las formaciones en vídeo?**
**Recursos Didácticos**. Desde Conocimiento hay un acceso directo.

**¿Quién aprueba vacaciones?**
El responsable de área o dirección, en **Ausencias**.
`,
  },
];

function ensureKbSeed(space, users) {
  space.kbPages = Array.isArray(space.kbPages) ? space.kbPages : [];
  const bot = (users || []).find((u) => u.role === "system") || (users || [])[0];
  const author = bot ? bot.id : "system";
  const existing = new Set(space.kbPages.map((page) => page.id));
  const now = Date.now();
  let added = 0;
  for (const seed of KB_SEED) {
    if (existing.has(seed.id)) continue;
    space.kbPages.push({
      id: seed.id,
      title: seed.title,
      body: seed.body,
      areaId: seed.areaId || null,
      tags: seed.tags || [],
      createdBy: author,
      updatedBy: author,
      createdAt: now,
      updatedAt: now,
    });
    added += 1;
  }
  if (added) {
    space.kbPages = space.kbPages.slice(0, 400);
  }
  return added;
}

module.exports = { KB_SEED, ensureKbSeed };

/** Espejo cliente de electron/org-structure.cjs — secciones del sidebar. */

export type OrgSectionTemplate = {
  id: string;
  name: string;
  channelNames: string[];
  aliases: string[];
};

export const ORG_SECTION_KEY = "finext-community-sections-org-v2";
export const ORG_SECTION_FLAG = "finext-community-org-sections-applied-v2";

export const ORG_SECTIONS: OrgSectionTemplate[] = [
  {
    id: "sec-area-grupo",
    name: "Grupo",
    channelNames: ["general", "anuncios", "direccion"],
    aliases: ["anuncios-grupo"],
  },
  {
    id: "sec-area-finext",
    name: "Finext",
    channelNames: ["finext-general", "finext-producto", "onboarding-finext"],
    aliases: ["finext"],
  },
  {
    id: "sec-area-tucoxe",
    name: "tucoxe.es",
    channelNames: ["tucoxe-general", "tucoxe-marketplace", "tucoxe-cms", "onboarding-tucoxe"],
    aliases: ["tucoxe", "marketplace", "cms"],
  },
  {
    id: "sec-area-admin",
    name: "Admin · Contabilidad",
    channelNames: ["admin-contabilidad", "facturacion", "proveedores"],
    aliases: ["contabilidad-administracion", "contabilidad", "administracion"],
  },
  {
    id: "sec-area-comercial",
    name: "Comercial",
    channelNames: ["comercial", "ventas", "clientes"],
    aliases: ["ventas-comercial", "atencion-cliente"],
  },
  {
    id: "sec-area-ti",
    name: "Informática",
    channelNames: ["informatica", "soporte-ti", "desarrollo"],
    aliases: ["ti", "sistemas", "soporte", "helpdesk", "dev", "engineering"],
  },
  {
    id: "sec-area-finanzas",
    name: "Finanzas",
    channelNames: ["finanzas", "tesoreria", "reporting-financiero"],
    aliases: ["financiero", "financieros", "reporting", "control-gestion"],
  },
];

export function buildOrgSections(channels: { id: string; name: string; kind?: string }[]) {
  const byName = new Map(
    channels
      .filter((channel) => channel.kind === "channel" || !channel.kind)
      .map((channel) => [channel.name, channel.id]),
  );
  return ORG_SECTIONS.map((section) => {
    const names = new Set([...section.channelNames, ...section.aliases]);
    const channelIds = [...names]
      .map((name) => byName.get(name))
      .filter((id): id is string => Boolean(id));
    return { id: section.id, name: section.name, channelIds: [...new Set(channelIds)] };
  }).filter((section) => section.channelIds.length > 0);
}

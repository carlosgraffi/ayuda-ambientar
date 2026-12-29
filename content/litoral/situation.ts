import type { Campaign } from "@/lib/types";

/** Fecha del último relevamiento del contenido de esta campaña. */
export const lastReviewed = "2026-12-29T20:00:00-03:00";

/**
 * Colectas oficiales de terceros. Sólo entra lo que la propia organización
 * publica en su sitio para esta emergencia: se enlaza su página, no se
 * copia ningún alias.
 */
export const campaigns: Campaign[] = [
  {
    title: "Cáritas acompaña a los afectados por las inundaciones",
    organization: "Cáritas Argentina",
    description:
      "Las Cáritas diocesanas y parroquiales trabajan con municipios y defensa civil en las localidades afectadas. En su sitio explican cómo ayudar.",
    url: "https://caritas.org.ar/caritas-acompana-a-los-hermanos-afectados-por-las-inundaciones/",
    cta: "Ver cómo ayudar",
    tone: "informativo",
  },
];

/**
 * Medición de uso (PostHog). Acá va lo puro: el catálogo de eventos y qué
 * direcciones se mandan. La carga y el envío están en `lib/medir.ts`.
 *
 * Mide dos cosas: cuánta gente entra y cuánta intenta donar. «Intenta»,
 * porque la plata nunca pasa por el sitio: se cuenta el toque, no la
 * transferencia. Ninguna propiedad lleva datos de la persona: sólo la
 * campaña, la organización y el canal.
 */
export const EVENTOS = {
  alias_copiado:
    "Se copió el alias. {campana, organizacion, canal, como: boton | al_transferir}",
  transferencia_abierta:
    "Tocó «Transferir con Mercado Pago» o «Donar con Mercado Pago». {campana, organizacion, canal}",
  organizacion_compartida: "Tocó «Compartir». {campana, organizacion, canal}",
  evidencia_abierta: "Abrió la evidencia de una tarjeta. {campana, organizacion}",
  organizacion_registrada: "Envió el formulario de registro.",
} as const;

export type Evento = keyof typeof EVENTOS;
export type Propiedades = Record<string, string | number | boolean | null>;

/**
 * Ruta propia (functions/api/medicion): los bloqueadores cortan los
 * dominios de PostHog, no una ruta del sitio. Y la política de seguridad
 * sigue sin nombrar a nadie de afuera.
 */
export const RUTA_MEDICION = "/api/medicion";

/** El panel de quien coordina y el widget en sitios ajenos no se miden. */
export function seMide(ruta: string): boolean {
  return !/^\/(admin|widget)(\/|$)/.test(ruta);
}

/**
 * De una dirección queda sólo origen y ruta. La consulta y el ancla pueden
 * llevar una sesión (el enlace de confirmación del registro la trae).
 */
export function sinConsulta(valor: string): string {
  if (!/^https?:\/\//i.test(valor)) return valor;
  try {
    const u = new URL(valor);
    return u.origin + u.pathname;
  } catch {
    return valor.split(/[?#]/)[0];
  }
}

export function hostsPostHog(region: string | undefined) {
  const r = region === "eu" ? "eu" : "us";
  return {
    ingesta: `${r}.i.posthog.com`,
    recursos: `${r}-assets.i.posthog.com`,
    panel: `https://${r}.posthog.com`,
  };
}

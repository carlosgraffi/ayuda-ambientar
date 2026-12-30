import type { Evento, Propiedades } from "./medicion";
import { medir } from "./medir";

/**
 * Avisa al borde que alguien copió un alias, abrió la app de pago o
 * compartió una organización. El mismo aviso va a PostHog, para leerlo
 * junto con las visitas.
 *
 * Tres reglas, todas por el mismo motivo — la persona está en mitad de
 * una donación y nada de esto puede estorbarla:
 *
 * 1. Nunca se espera la respuesta. La acción del usuario sigue su curso.
 * 2. Nunca falla hacia afuera. Si no hay red, no se mide y ya.
 * 3. `keepalive`, porque "abrir transferencia" navega fuera de la página
 *    y sin eso el navegador cancelaría el pedido a mitad de camino.
 */
export type TrackKind = "copiar_alias" | "abrir_transferencia" | "compartir";

/** Cómo se llama cada toque en PostHog (lib/medicion.ts). */
const EVENTO: Record<TrackKind, Evento> = {
  copiar_alias: "alias_copiado",
  abrir_transferencia: "transferencia_abierta",
  compartir: "organizacion_compartida",
};

/**
 * `detalle` va sólo a PostHog: el canal (`alias_ar`, `mp_donar`, `cbu_ar`)
 * y lo que haga falta para leer el número. El registro propio no cambia.
 */
export function track(
  tenant: string,
  kind: TrackKind,
  org?: string,
  detalle?: Propiedades,
): void {
  if (typeof navigator === "undefined") return;
  medir(
    EVENTO[kind],
    { campana: tenant, organizacion: org ?? null, ...detalle },
    // Abrir la transferencia se va de la página.
    kind === "abrir_transferencia",
  );
  try {
    void fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenant, kind, org }),
      keepalive: true,
    }).catch(() => {
      // Medir es secundario. Donar no.
    });
  } catch {
    // Idem.
  }
}

import type { PostHog } from "posthog-js";
import {
  RUTA_MEDICION,
  hostsPostHog,
  seMide,
  sinConsulta,
  type Evento,
  type Propiedades,
} from "./medicion";

/**
 * Envío de la medición de uso (PostHog).
 *
 * Sin clave no se carga nada y el sitio funciona igual. Sin cookies (sólo
 * localStorage), sin perfiles de persona, sin grabación de sesiones y sin
 * captura automática de toques: llegan las visitas y los eventos de
 * `lib/medicion.ts`, todos anónimos.
 *
 * La librería se baja aparte, después de que la página ya anda: quien
 * entra a donar con mala señal no la espera.
 */
const CLAVE = process.env.NEXT_PUBLIC_POSTHOG_KEY;

let iniciada = false;
let ph: PostHog | null = null;
/** Lo que se tocó antes de que termine de bajar la librería. */
const cola: [Evento, Propiedades | undefined, boolean][] = [];

/**
 * Los identificadores de clic de las redes (fbclid, gclid…) marcan a una
 * persona: no se mandan. De dónde vino (utm_source, referente) sí.
 */
const ID_DE_CLIC = /(clid|[gw]braid|igshid|gad_source|mc_cid|_kx|epik)$/i;

function limpiar(props: Record<string, unknown> | undefined) {
  if (!props) return;
  for (const k in props) {
    const v = props[k];
    if (ID_DE_CLIC.test(k)) delete props[k];
    else if (typeof v === "string") props[k] = sinConsulta(v);
  }
}

export function iniciarMedicion() {
  if (iniciada || !CLAVE || typeof window === "undefined") return;
  if (!seMide(location.pathname)) return;
  iniciada = true;
  void import("posthog-js")
    .then(({ default: posthog }) => {
      posthog.init(CLAVE, {
        api_host: RUTA_MEDICION,
        ui_host: hostsPostHog(process.env.NEXT_PUBLIC_POSTHOG_REGION).panel,
        defaults: "2026-08-30",
        persistence: "localStorage",
        person_profiles: "never",
        autocapture: false,
        rageclick: false,
        capture_dead_clicks: false,
        capture_heatmaps: false,
        capture_exceptions: false,
        capture_performance: false,
        disable_session_recording: true,
        disable_surveys: true,
        disable_web_experiments: true,
        disable_conversations: true,
        disable_product_tours: true,
        advanced_disable_flags: true,
        // Nada de código traído de afuera: sólo lo que viene en el build.
        disable_external_dependency_loading: true,
        before_send: (e) => {
          if (!e) return null;
          limpiar(e.properties);
          limpiar(e.$set);
          limpiar(e.$set_once);
          // La campaña la dice la página (InstancePage): en un dominio
          // propio la ruta es «/» y no la nombra.
          const campana = document.querySelector<HTMLElement>("[data-campana]")
            ?.dataset.campana;
          if (campana && e.properties.campana === undefined) {
            e.properties.campana = campana;
          }
          return e;
        },
      });
      ph = posthog;
      for (const [evento, props, alSalir] of cola.splice(0)) {
        enviar(evento, props, alSalir);
      }
    })
    .catch(() => {
      // Medir es secundario. Donar no.
    });
}

function enviar(evento: Evento, props: Propiedades | undefined, alSalir: boolean) {
  try {
    ph?.capture(evento, props, alSalir ? { transport: "sendBeacon" } : undefined);
  } catch {
    // Idem.
  }
}

/** `alSalir`: para lo que pasa justo antes de irse de la página. */
export function medir(evento: Evento, props?: Propiedades, alSalir = false) {
  if (!iniciada) return;
  if (ph) enviar(evento, props, alSalir);
  else cola.push([evento, props, alSalir]);
}

/**
 * Escribe `public/config.json` con lo que el panel necesita saber para
 * hablar con Supabase desde el navegador.
 *
 * Por qué un archivo y no variables `NEXT_PUBLIC_*`: son exactamente los
 * mismos dos valores que ya usa el build, y duplicarlos con otro prefijo
 * significaría cuatro entradas en el panel de Cloudflare en vez de dos, y
 * la posibilidad de que se desincronicen sin que nadie lo note.
 *
 * Los dos valores son públicos por diseño. La clave anónima sólo permite
 * leer lo que las políticas dejan pasar, y para escribir hay que estar
 * autenticado y ser miembro de la campaña. La clave de servicio, que sí
 * saltea todo, no aparece acá ni puede aparecer: este archivo se sirve
 * como estático.
 */
import { writeFile, mkdir } from "node:fs/promises";

const config = {
  supabaseUrl: process.env.SUPABASE_URL ?? null,
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY ?? null,
  /**
   * Modo demostración: cuentas de un click y tours guiados. Se prende con
   * DEMO_MODE=1 en un despliegue APARTE con su propia base — los datos
   * ficticios y las contraseñas conocidas no pueden convivir con
   * producción.
   */
  demoMode: process.env.DEMO_MODE === "1",
  /**
   * En modo demo la contraseña es pública a propósito — el login de un
   * click se la muestra a cualquiera. Publicarla acá en vez de escribirla
   * en el código es lo que permite que cada despliegue tenga la suya.
   */
  /**
   * Clave del sitio de Turnstile. Es pública: sólo sirve para dibujar el
   * desafío. El secreto que lo valida vive en Cloudflare y en Supabase
   * Auth, y no pasa por acá.
   */
  turnstileSiteKey: process.env.TURNSTILE_SITE_KEY ?? null,
  demoPassword:
    process.env.DEMO_MODE === "1" ? (process.env.DEMO_PASSWORD ?? null) : null,
};

await mkdir("public", { recursive: true });
await writeFile("public/config.json", JSON.stringify(config));

/**
 * Cabeceras de seguridad, para Cloudflare Pages (`_headers`).
 *
 * Se generan acá y no se versionan porque dependen del mismo dato que el
 * resto de este archivo: a qué Supabase le habla el navegador. Así la
 * política nombra ESE origen y no "cualquier proyecto de Supabase".
 *
 * `'unsafe-inline'` en scripts es el precio del export estático de Next,
 * que arranca con scripts en línea. Lo que la política sí cierra es de
 * DÓNDE se carga código y A DÓNDE puede hablar la página: si algo se
 * colara, no puede traer un script ajeno ni mandar una sesión afuera.
 *
 * `frame-ancestors` va sólo en el panel y en el registro: son las páginas
 * donde un click engañado (el sitio metido en un marco invisible) hace
 * daño. El resto tiene que poder embeberse: el widget existe para eso.
 */
let supabaseOrigin = "";
try {
  if (config.supabaseUrl) supabaseOrigin = new URL(config.supabaseUrl).origin;
} catch {
  // Una URL mal escrita ya rompe el panel; no hace falta romper el build.
}
const TURNSTILE = "https://challenges.cloudflare.com";
// La medición de visitas de Cloudflare (Web Analytics): el script lo
// inyecta Cloudflare en cada página y reporta a su propio dominio.
const MEDICION_SCRIPT = "https://static.cloudflareinsights.com";
const MEDICION_DESTINO = "https://cloudflareinsights.com";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${TURNSTILE} ${MEDICION_SCRIPT}`,
  "style-src 'self' 'unsafe-inline'",
  // Mosaicos del mapa, logos de organizaciones y el QR del segundo factor.
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${TURNSTILE} ${MEDICION_DESTINO} ${supabaseOrigin}`.trim(),
  `frame-src ${TURNSTILE}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const sinMarco = [
  "  X-Frame-Options: DENY",
  "  Content-Security-Policy: frame-ancestors 'none'",
  "  Cache-Control: no-store",
].join("\n");

await writeFile(
  "public/_headers",
  `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Strict-Transport-Security: max-age=31536000

/admin/*
${sinMarco}

/registrarse/*
${sinMarco}
`,
);

console.log(
  config.supabaseUrl
    ? "config.json: el panel puede conectarse"
    : "config.json: sin Supabase configurado — el panel va a decirlo",
);

/**
 * Pasamanos hacia PostHog, para la medición de uso (lib/medir.ts).
 *
 * El navegador le habla a esta ruta del sitio y no a PostHog: así los
 * bloqueadores no cortan la medición y la política de seguridad no tiene
 * que abrirle la puerta a otro dominio. Sólo reenvía a PostHog; no sirve
 * para llegar a ningún otro lado.
 */
interface Env {
  NEXT_PUBLIC_POSTHOG_REGION?: string;
}

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  if (request.method !== "GET" && request.method !== "POST") {
    return new Response(null, { status: 405 });
  }
  const url = new URL(request.url);
  const ruta = url.pathname.replace(/^\/api\/medicion/, "") || "/";
  const region = env.NEXT_PUBLIC_POSTHOG_REGION === "eu" ? "eu" : "us";
  const host =
    ruta.startsWith("/static/") || ruta.startsWith("/array/")
      ? `${region}-assets.i.posthog.com`
      : `${region}.i.posthog.com`;

  const cabeceras = new Headers(request.headers);
  // Las cookies del sitio (la sesión del panel) no salen de acá.
  cabeceras.delete("cookie");
  // Para que PostHog ubique la visita por país y no por el borde de Cloudflare.
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) cabeceras.set("X-Forwarded-For", ip);

  try {
    return await fetch(`https://${host}${ruta}${url.search}`, {
      method: request.method,
      headers: cabeceras,
      body: request.method === "POST" ? request.body : undefined,
    });
  } catch {
    // Medir es secundario: si PostHog no responde, no es un error del sitio.
    return new Response(null, { status: 204 });
  }
};

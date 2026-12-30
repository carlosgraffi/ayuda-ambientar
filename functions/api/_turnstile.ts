/**
 * Verificación de Turnstile, del lado del servidor.
 *
 * El navegador resuelve el desafío y manda un token; acá se canjea contra
 * Cloudflare antes de tocar la base. Nunca al revés: un token que sólo
 * mira el navegador no prueba nada.
 *
 * Falla CERRADO. Si falta el secreto, si falta la lista de dominios o si
 * Cloudflare no responde, la respuesta es no. Es la excepción a la regla
 * de la casa ("nunca romper"): estos formularios escriben en la base sin
 * sesión, y dejarlos pasar cuando la verificación no anda es exactamente
 * el agujero que esto viene a cerrar. Quien quedó afuera tiene el correo.
 *
 * Se comprueban tres cosas, no una: que el token valga, que sea para ESTA
 * acción (uno resuelto en el formulario de reportes no sirve para pedir
 * una instancia) y que venga de un dominio nuestro.
 *
 * Este archivo no exporta ningún `onRequest`, así que no es una ruta.
 */

export interface TurnstileEnv {
  TURNSTILE_SECRET?: string;
  /** Dominios del sitio, separados por coma. Sin localhost en producción. */
  TURNSTILE_HOSTNAMES?: string;
}

export async function verificarTurnstile(
  request: Request,
  env: TurnstileEnv,
  token: unknown,
  accion: string,
): Promise<boolean> {
  const permitidos = new Set(
    (env.TURNSTILE_HOSTNAMES ?? "")
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean),
  );

  if (
    !env.TURNSTILE_SECRET ||
    permitidos.size === 0 ||
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > 2048
  ) {
    return false;
  }

  let resultado: { success?: boolean; action?: string; hostname?: string };
  try {
    const cuerpo = new URLSearchParams({
      secret: env.TURNSTILE_SECRET,
      response: token,
    });
    const ip = request.headers.get("CF-Connecting-IP");
    if (ip) cuerpo.set("remoteip", ip);

    const r = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: cuerpo,
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!r.ok) return false;
    resultado = await r.json();
  } catch {
    return false;
  }

  return (
    resultado.success === true &&
    resultado.action === accion &&
    typeof resultado.hostname === "string" &&
    permitidos.has(resultado.hostname)
  );
}

/** Texto acotado: recorta espacios y rechaza lo vacío o lo desmedido. */
export function texto(valor: unknown, max: number): string | null {
  if (typeof valor !== "string") return null;
  const limpio = valor.trim();
  return limpio.length > 0 && limpio.length <= max ? limpio : null;
}

export const prohibido = () => new Response("forbidden", { status: 403 });
export const invalido = () => new Response("datos inválidos", { status: 400 });

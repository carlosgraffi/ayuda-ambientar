import {
  invalido,
  prohibido,
  texto,
  verificarTurnstile,
  type TurnstileEnv,
} from "./_turnstile";

/**
 * Reportar una entidad.
 *
 * Antes el navegador insertaba directo en `reports` con la clave anónima:
 * cualquiera podía llenar la bandeja de quien modera con un bucle. Ahora
 * el alta pasa por acá, que exige un desafío resuelto, y la base ya no
 * acepta altas anónimas en esa tabla.
 */
interface Env extends TurnstileEnv {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

const MOTIVOS = ["fraude", "datos_incorrectos", "inactiva", "otro"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let c: Record<string, unknown>;
  try {
    c = await request.json();
  } catch {
    return invalido();
  }

  const detalle = texto(c.detail, 2000);
  const contacto = c.reporter_contact ? texto(c.reporter_contact, 200) : null;
  if (
    typeof c.org_id !== "string" ||
    !UUID.test(c.org_id) ||
    typeof c.reason !== "string" ||
    !MOTIVOS.includes(c.reason) ||
    !detalle ||
    (c.reporter_contact && !contacto)
  ) {
    return invalido();
  }

  if (!(await verificarTurnstile(request, env, c.token, "reportar"))) {
    return prohibido();
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return new Response("sin base", { status: 503 });
  }

  const r = await fetch(`${new URL(env.SUPABASE_URL).origin}/rest/v1/reports`, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      org_id: c.org_id,
      reason: c.reason,
      detail: detalle,
      reporter_contact: contacto,
    }),
  });

  // Una entidad que no existe viola la clave foránea: es un dato inválido,
  // no una falla nuestra.
  return new Response(null, { status: r.ok ? 204 : r.status === 409 ? 400 : 502 });
};

import {
  invalido,
  prohibido,
  texto,
  verificarTurnstile,
  type TurnstileEnv,
} from "./_turnstile";

/**
 * Pedir una instancia.
 *
 * Igual que los reportes: el alta dejó de ser directa contra la base y
 * pasa por un desafío. Estas solicitudes traen nombre y correo de una
 * persona y las lee quien administra la plataforma; una bandeja llena de
 * basura esconde la solicitud real de alguien en plena emergencia.
 */
interface Env extends TurnstileEnv {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

const DESASTRES = ["fuego", "agua", "viento"];
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let c: Record<string, unknown>;
  try {
    c = await request.json();
  } catch {
    return invalido();
  }

  const nombre = texto(c.contact_name, 120);
  const correo = texto(c.contact_email, 200);
  const pais = texto(c.country_code, 2);
  const descripcion = texto(c.description, 4000);
  if (
    !nombre ||
    !correo ||
    !CORREO.test(correo) ||
    !pais ||
    !/^[A-Za-z]{2}$/.test(pais) ||
    typeof c.disaster_type !== "string" ||
    !DESASTRES.includes(c.disaster_type) ||
    !descripcion
  ) {
    return invalido();
  }

  if (!(await verificarTurnstile(request, env, c.token, "solicitar-instancia"))) {
    return prohibido();
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return new Response("sin base", { status: 503 });
  }

  const r = await fetch(
    `${new URL(env.SUPABASE_URL).origin}/rest/v1/instance_requests`,
    {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        contact_name: nombre,
        contact_email: correo,
        country_code: pais.toUpperCase(),
        disaster_type: c.disaster_type,
        description: descripcion,
      }),
    },
  );

  return new Response(null, { status: r.ok ? 204 : 502 });
};

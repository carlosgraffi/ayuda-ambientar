"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * El desafío de Turnstile, para los formularios que escriben sin sesión.
 *
 * La clave del sitio es pública y sale de `/config.json`, como las de
 * Supabase. Un despliegue sin clave no muestra el desafío y el formulario
 * se envía sin token: el servidor decide, y sin secreto configurado
 * rechaza. El navegador nunca es quien valida.
 *
 * Un token sirve UNA vez. Después de cada envío —haya salido bien o mal—
 * hay que pedir otro con `reiniciar()`, o el segundo intento falla con un
 * token ya canjeado y la persona no sabe por qué.
 */

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opciones: Record<string, unknown>) => string;
      reset: (id?: string) => void;
      remove: (id: string) => void;
    };
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let claveSitio: Promise<string | null> | null = null;
function leerClave(): Promise<string | null> {
  claveSitio ??= fetch("/config.json", { cache: "no-store" })
    .then((r) => r.json())
    .then((c) => (c.turnstileSiteKey as string | undefined) || null)
    .catch(() => null);
  return claveSitio;
}

let carga: Promise<void> | null = null;
function cargarScript(): Promise<void> {
  carga ??= new Promise((resolver, rechazar) => {
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => resolver();
    s.onerror = () => {
      carga = null;
      rechazar(new Error("no cargó Turnstile"));
    };
    document.head.appendChild(s);
  });
  return carga;
}

export function useTurnstile(accion: string) {
  const caja = useRef<HTMLDivElement>(null);
  const idWidget = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  /** null: todavía no se sabe. false: este despliegue no usa desafío. */
  const [activo, setActivo] = useState<boolean | null>(null);

  useEffect(() => {
    let vivo = true;
    void leerClave().then(async (clave) => {
      if (!vivo) return;
      if (!clave) return setActivo(false);
      setActivo(true);
      try {
        await cargarScript();
      } catch {
        return; // Queda sin token: el botón no se habilita y se ofrece el correo.
      }
      if (!vivo || !caja.current || !window.turnstile || idWidget.current) return;
      idWidget.current = window.turnstile.render(caja.current, {
        sitekey: clave,
        action: accion,
        language: "es",
        theme: "auto",
        size: "flexible",
        callback: (t: string) => setToken(t),
        "expired-callback": () => setToken(null),
        "error-callback": () => setToken(null),
      });
    });
    return () => {
      vivo = false;
      if (idWidget.current && window.turnstile) {
        window.turnstile.remove(idWidget.current);
        idWidget.current = null;
      }
    };
  }, [accion]);

  const reiniciar = useCallback(() => {
    setToken(null);
    if (idWidget.current && window.turnstile) {
      window.turnstile.reset(idWidget.current);
    }
  }, []);

  return {
    /** Dónde se dibuja. Va dentro del formulario, antes del botón. */
    widget: <div ref={caja} style={activo ? { minHeight: 65 } : undefined} />,
    token,
    /** Hay desafío y todavía no se resolvió: el envío tiene que esperar. */
    pendiente: activo !== false && !token,
    reiniciar,
  };
}

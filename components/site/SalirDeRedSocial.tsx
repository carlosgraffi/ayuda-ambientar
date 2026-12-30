"use client";

import { useEffect, useState } from "react";
import { enlacesAfuera, esRedSocial } from "@/lib/navegador";

const YA_INTENTADO = "salir-red-social";

/**
 * Prueba los destinos de a uno. Si después de un momento la página sigue
 * a la vista, ese navegador no está y se pasa al siguiente.
 */
function salir(destinos: string[]) {
  const [primero, ...resto] = destinos;
  if (!primero) return;
  window.location.href = primero;
  if (!resto.length) return;
  setTimeout(() => {
    if (document.visibilityState === "visible") salir(resto);
  }, 1200);
}

/**
 * Quien llega desde Instagram o Facebook queda dentro del navegador de
 * esa app, donde «Transferir» no puede abrir Mercado Pago. Se la lleva a
 * su navegador: una vez sola y sin preguntar, y si el teléfono no lo
 * permite queda la banda con el botón y la salida a mano.
 */
export function SalirDeRedSocial() {
  const [destinos, setDestinos] = useState<string[]>([]);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    if (!esRedSocial(ua)) return;
    setVisible(true);
    const lista = enlacesAfuera(new URL(window.location.href), ua);
    setDestinos(lista);
    if (!lista.length) return;
    try {
      // Un solo intento por visita: si no funcionó, insistir sólo molesta.
      if (sessionStorage.getItem(YA_INTENTADO)) return;
      sessionStorage.setItem(YA_INTENTADO, "1");
    } catch {
      return;
    }
    salir(lista);
  }, []);

  if (!visible) return null;
  return (
    <div
      role="status"
      style={{
        background: "var(--ink-900)",
        color: "var(--ink-100)",
        padding: "10px 16px",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
        gap: "8px 12px",
        fontSize: "0.9375rem",
        textAlign: "center",
      }}
    >
      <span>Para donar, abrí Ayuda en tu navegador.</span>
      {destinos.length > 0 && (
        <a
          href={destinos[0]}
          onClick={(e) => {
            e.preventDefault();
            salir(destinos);
          }}
          style={{
            color: "var(--ink-900)",
            background: "var(--ink-100)",
            borderRadius: 999,
            padding: "4px 12px",
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          Abrir
        </a>
      )}
      <span style={{ opacity: 0.75, flexBasis: "100%" }}>
        ¿No abre? Tocá ⋯ y elegí «Abrir en el navegador».
      </span>
    </div>
  );
}

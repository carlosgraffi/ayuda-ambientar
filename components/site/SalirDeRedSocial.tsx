"use client";

import { useEffect, useState } from "react";
import { enlaceAfuera, esRedSocial } from "@/lib/navegador";

const YA_INTENTADO = "salir-red-social";

/**
 * Quien llega desde Instagram o Facebook queda dentro del navegador de
 * esa app, donde «Transferir» no puede abrir Mercado Pago. Se la lleva a
 * su navegador: una vez sola y sin preguntar, y si el teléfono no lo
 * permite queda la banda con el botón y la salida a mano.
 */
export function SalirDeRedSocial() {
  const [afuera, setAfuera] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    if (!esRedSocial(ua)) return;
    setVisible(true);
    const destino = enlaceAfuera(new URL(window.location.href), ua);
    setAfuera(destino);
    if (!destino) return;
    try {
      // Un solo intento por visita: si no funcionó, insistir sólo molesta.
      if (sessionStorage.getItem(YA_INTENTADO)) return;
      sessionStorage.setItem(YA_INTENTADO, "1");
    } catch {
      return;
    }
    window.location.href = destino;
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
      {afuera && (
        <a
          href={afuera}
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

"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Monta su contenido sólo en pantallas anchas o sólo en angostas. Es para
 * el mapa: esconderlo con CSS igual lo cargaría, con sus mosaicos, y
 * Leaflet no se lleva bien con un contenedor sin tamaño.
 */
export function SegunAncho({
  cuando,
  children,
}: {
  cuando: "ancho" | "angosto";
  children: ReactNode;
}) {
  const [ancho, setAncho] = useState<boolean | null>(null);

  useEffect(() => {
    // 768px es el corte `md` del resto del sitio.
    const consulta = window.matchMedia("(min-width: 768px)");
    const leer = () => setAncho(consulta.matches);
    leer();
    consulta.addEventListener("change", leer);
    return () => consulta.removeEventListener("change", leer);
  }, []);

  if (ancho === null) return null;
  return ancho === (cuando === "ancho") ? <>{children}</> : null;
}

"use client";

import { useEffect, useRef } from "react";
import type { CircleMarker, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { PLACE_LEVEL_LABEL, type AffectedPlace } from "@/lib/types";

/**
 * Mapa de localidades afectadas, para emergencias que no son fuego.
 *
 * A diferencia del mapa de focos no lee ningún satélite: muestra lo que se
 * relevó a mano en `content/`, con la fuente de cada dato. Por eso no hay
 * estado "sin señal": si no hay localidades, la página no lo monta.
 *
 * Leaflet pinta con atributos SVG, que no resuelven `var()`. Estos son
 * --agua-700 y --agua-500 de `globals.css`, copiados a mano por esa razón.
 */
const AGUA_700 = "#1d4ed8";
const AGUA_500 = "#3b82f6";

/**
 * Argenmap, del Instituto Geográfico Nacional. Los mosaicos de CARTO que
 * usa el mapa de focos pasaron a pedir clave; estos son públicos y además
 * son la cartografía oficial del país. Se sirven como TMS (eje Y invertido).
 */
const IGN = "https://wms.ign.gob.ar/geoserver/gwc/service/tms/1.0.0";
const TILES = {
  light: `${IGN}/mapabase_gris@EPSG%3A3857@png/{z}/{x}/{y}.png`,
  dark: `${IGN}/argenmap_oscuro@EPSG%3A3857@png/{z}/{x}/{y}.png`,
};

const ATRIBUCION =
  '<a href="https://www.ign.gob.ar/AreaServicios/Argenmap/Introduccion" target="_blank" rel="noopener noreferrer">IGN</a> + <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** "27 dic", sin pasar por zonas horarias: la fecha ya viene como día. */
function dia(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${d} ${MES[m - 1]}`;
}

function ventana(p: AffectedPlace): string {
  const datos = p.facts
    .map(
      (f) =>
        `<li>${esc(f.text)} <a href="${esc(f.source.url)}" target="_blank" rel="noopener noreferrer">${esc(f.source.name)}, ${dia(f.source.date)}</a></li>`,
    )
    .join("");
  return (
    `<strong>${esc(p.name)}</strong>, ${esc(p.province)}<br>` +
    `${PLACE_LEVEL_LABEL[p.level]}${p.river ? ` · río ${esc(p.river)}` : ""}` +
    `<ul style="margin:6px 0 0;padding-left:16px">${datos}</ul>`
  );
}

export function AffectedMap({ places }: { places: AffectedPlace[] }) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<LeafletMap | null>(null);

  useEffect(() => {
    if (!contenedor.current || mapa.current) return;

    let cancelado = false;
    let observador: MutationObserver | undefined;

    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelado || !contenedor.current) return;

      const map = L.map(contenedor.current, {
        scrollWheelZoom: false, // no secuestrar el scroll de la página
        attributionControl: true,
      });
      mapa.current = map;

      const tema = () =>
        document.documentElement.getAttribute("data-theme") === "dark"
          ? "dark"
          : "light";
      const mosaicos = () =>
        L.tileLayer(TILES[tema()], { attribution: ATRIBUCION, maxZoom: 12, tms: true });

      let capa = mosaicos().addTo(map);
      observador = new MutationObserver(() => {
        capa.remove();
        capa = mosaicos().addTo(map);
      });
      observador.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });

      // Primero las alertas y arriba los evacuados: donde se pisan, se ve
      // la localidad con gente fuera de su casa.
      const orden = [...places].sort(
        (a, b) => Number(a.level === "evacuados") - Number(b.level === "evacuados"),
      );
      const puntos: CircleMarker[] = [];
      for (const p of orden) {
        const evac = p.level === "evacuados";
        const color = evac ? AGUA_700 : AGUA_500;
        const marca = L.circleMarker([p.lat, p.lon], {
          radius: evac ? 8 : 5,
          color,
          fillColor: color,
          fillOpacity: evac ? 0.75 : 0.25,
          weight: 1.5,
        }).addTo(map);
        marca.bindPopup(ventana(p), { maxWidth: 260 });
        puntos.push(marca);
      }

      map.fitBounds(L.featureGroup(puntos).getBounds().pad(0.12));
    })();

    return () => {
      cancelado = true;
      observador?.disconnect();
      mapa.current?.remove();
      mapa.current = null;
    };
  }, [places]);

  const evacuados = places.filter((p) => p.level === "evacuados").length;

  return (
    <figure className="flex flex-col gap-3">
      <div
        ref={contenedor}
        className="rounded-[var(--r-card)]"
        style={{
          height: "clamp(260px, 45vh, 420px)",
          border: "1px solid var(--border-hairline)",
          zIndex: 0,
        }}
        role="img"
        aria-label={`Mapa con ${places.length} localidades afectadas, ${evacuados} de ellas con evacuados. El detalle está en la lista de abajo.`}
      />
      <figcaption
        className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
        style={{ color: "var(--text-muted)" }}
      >
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden
            style={{
              width: 14,
              height: 14,
              borderRadius: "50%",
              background: AGUA_700,
              opacity: 0.85,
            }}
          />
          Con evacuados
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              border: `1.5px solid ${AGUA_500}`,
              background: "rgba(59,130,246,.25)",
            }}
          />
          Río en alerta
        </span>
        <span>Tocá un punto para ver el dato y su fuente.</span>
      </figcaption>
    </figure>
  );
}

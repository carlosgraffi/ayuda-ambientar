import { PLACE_LEVEL_LABEL } from "@/lib/types";
import type { Situacion } from "@/lib/tenants";
import { num } from "@/lib/format";

/**
 * Lo mismo que el mapa, en texto: el total, y cada provincia con sus
 * localidades. Es la versión que se puede leer con lector de pantalla,
 * buscar con Ctrl+F y que indexa un buscador.
 *
 * Las provincias van de más a menos gente afuera de su casa, y arrancan
 * todas plegadas: son 27 localidades y en un teléfono la lista entera
 * hace la página interminable.
 */

function fecha(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${d} ${MES[m - 1]}`;
}

/** El total, solo: es lo único de la situación que entra arriba de todo. */
export function AffectedTotal({ situacion }: { situacion: Situacion }) {
  const { totals, totalsSource } = situacion;
  const total = totals.reduce((s, t) => s + t.people, 0);
  return (
    <div className="metric metric-xl">
      <p className="metric-label">Personas fuera de su casa</p>
      <p className="metric-value">{num(total)}</p>
      <p className="metric-sub">
        evacuadas y autoevacuadas en {totals.length} provincias, al{" "}
        {fecha(totalsSource.date)} ·{" "}
        <a href={totalsSource.url} target="_blank" rel="noopener noreferrer">
          {totalsSource.name}
        </a>
        . Es un parte parcial.
      </p>
    </div>
  );
}

export function AffectedList({
  situacion,
  sinTotal = false,
}: {
  situacion: Situacion;
  /** El total ya está en otro lado de la página. */
  sinTotal?: boolean;
}) {
  const { places, totals } = situacion;
  const provincias = [...totals].sort((a, b) => b.people - a.people);

  return (
    <div className="flex flex-col gap-6">
      {!sinTotal && <AffectedTotal situacion={situacion} />}

      <div className="flex flex-col">
        {provincias.map((prov) => {
          const suyas = places
            .filter((p) => p.province === prov.province)
            .sort(
              (a, b) =>
                Number(b.level === "evacuados") - Number(a.level === "evacuados"),
            );
          return (
            <details
              key={prov.province}
              style={{ borderTop: "1px solid var(--border-hairline)" }}
            >
              <summary
                className="flex cursor-pointer items-baseline justify-between gap-4 py-4"
                style={{ color: "var(--text-strong)" }}
              >
                <span>
                  {prov.province}
                  <span className="ml-2 text-sm" style={{ color: "var(--text-muted)" }}>
                    {suyas.length} {suyas.length === 1 ? "localidad" : "localidades"}
                  </span>
                </span>
                <span className="num shrink-0 text-2xl font-medium tabular-nums">
                  {num(prov.people)}
                </span>
              </summary>

              <ul className="flex flex-col gap-4 pb-5">
                {suyas.map((p) => (
                  <li key={p.name} className="flex flex-col gap-1.5">
                    <p className="flex flex-wrap items-center gap-2">
                      <span style={{ color: "var(--text-strong)" }}>{p.name}</span>
                      <span
                        className={`badge ${
                          p.level === "evacuados" ? "badge-accent" : "badge-outline"
                        }`}
                      >
                        {PLACE_LEVEL_LABEL[p.level]}
                      </span>
                      {p.river && (
                        <span className="text-sm" style={{ color: "var(--text-muted)" }}>
                          Río {p.river}
                        </span>
                      )}
                    </p>
                    <ul className="flex flex-col gap-1 text-sm" style={{ color: "var(--text-muted)" }}>
                      {p.facts.map((f) => (
                        <li key={f.text}>
                          {f.text}{" "}
                          <a href={f.source.url} target="_blank" rel="noopener noreferrer">
                            {f.source.name}, {fecha(f.source.date)}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
    </div>
  );
}

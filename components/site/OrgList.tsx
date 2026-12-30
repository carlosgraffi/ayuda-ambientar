"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Shuffle, X } from "lucide-react";
import type { Organization, OrgType } from "@/lib/types";
import { ORG_TYPE_LABEL } from "@/lib/types";
import { OrgCard } from "./OrgCard";
import { Toast } from "./Toast";

/**
 * Lista de organizaciones con búsqueda y filtros.
 *
 * El filtro por tipo es lo que convierte 25 registros en algo elegible, y
 * sólo es posible porque `type` salió de adentro de la descripción. Los
 * chips seleccionados van en TINTA, no en el color del desastre:
 * seleccionar no es una acción, y el naranja ya está diciendo "fuego".
 */

type Filter = "todas" | "urgentes" | OrgType;

const TYPE_ORDER: OrgType[] = [
  "bomberos",
  "brigada",
  "viandas",
  "familias",
  "comunidad",
  "ong",
  "municipio",
  "red_informal",
  "otro",
];

export function OrgList({
  organizations,
  tenantSlug,
  closed = false,
}: {
  organizations: Organization[];
  tenantSlug: string;
  closed?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("todas");
  const [insumo, setInsumo] = useState<string>("");
  const [toast, setToast] = useState<string | null>(null);
  // La organización que salió al azar; se muestra en una ventana.
  const [alAzar, setAlAzar] = useState<Organization | null>(null);

  useEffect(() => {
    if (!alAzar) return;
    const cerrar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAlAzar(null);
    };
    document.addEventListener("keydown", cerrar);
    return () => document.removeEventListener("keydown", cerrar);
  }, [alAzar]);

  /**
   * "¿Quién necesita motobombas cerca de Epuyén?" — el filtro por insumo
   * sale de lo que las entidades declararon necesitar AHORA. Cubierto no
   * cuenta: ya no hace falta traer más.
   */
  const insumos = useMemo(() => {
    const set = new Set<string>();
    for (const org of organizations)
      for (const n of org.needs)
        if (n.supplyName && n.urgency && n.urgency !== "cubierto")
          set.add(n.supplyName);
    return [...set].sort((a, b) => a.localeCompare(b, "es"));
  }, [organizations]);

  const counts = useMemo(() => {
    const byType = Object.fromEntries(
      TYPE_ORDER.map((t) => [t, 0]),
    ) as Record<OrgType, number>;
    let urgentes = 0;
    for (const org of organizations) {
      byType[org.type]++;
      if (org.urgent) urgentes++;
    }
    return { byType, urgentes, todas: organizations.length };
  }, [organizations]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return organizations
      .filter((org) => {
        if (filter === "urgentes" && !org.urgent) return false;
        if (filter !== "todas" && filter !== "urgentes" && org.type !== filter)
          return false;
        if (
          insumo &&
          !org.needs.some(
            (n) => n.supplyName === insumo && n.urgency && n.urgency !== "cubierto",
          )
        )
          return false;
        if (!q) return true;
        return (
          org.name.toLowerCase().includes(q) ||
          org.description.toLowerCase().includes(q) ||
          org.channels.some((c) => c.identifier.toLowerCase().includes(q)) ||
          (org.holderName?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => Number(b.urgent) - Number(a.urgent));
  }, [organizations, query, filter, insumo]);

  /** Para quien quiere ayudar y no sabe a cuál: una distinta cada vez. */
  function pickRandom() {
    if (!visible.length) return;
    const otras = visible.filter((o) => o.slug !== alAzar?.slug);
    const lista = otras.length ? otras : visible;
    setAlAzar(lista[Math.floor(Math.random() * lista.length)]);
  }

  async function share(org: Organization) {
    const canal = org.channels[0];
    const text = `${org.name} — ${org.description}${
      !canal
        ? ""
        : canal.rail === "mp_donar"
          ? " Se dona desde Mercado Pago."
          : ` Alias: ${canal.identifier}`
    }`;
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (navigator.share) {
      try {
        await navigator.share({ title: org.name, text, url });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setToast("Datos copiados para compartir");
    } catch {
      setToast("No se pudo compartir. Copiá el alias a mano.");
    }
  }

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: "todas", label: "Todas", count: counts.todas },
    { id: "urgentes", label: "Urgentes", count: counts.urgentes },
    ...TYPE_ORDER.map((t) => ({
      id: t as Filter,
      label: ORG_TYPE_LABEL[t],
      count: counts.byType[t],
    })).filter((f) => f.count > 0),
  ];

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="relative">
          <Search
            size={18}
            strokeWidth={1.75}
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2"
            style={{ color: "var(--text-faint)" }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, alias o titular"
            aria-label="Buscar organizaciones"
            className="w-full py-3 pr-4 pl-11"
            style={{
              background: "var(--surface-card)",
              border: "1px solid var(--border-hairline)",
              borderRadius: "var(--r-field)",
              color: "var(--text-strong)",
              minHeight: "var(--touch-min)",
            }}
          />
        </div>

        <div
          role="group"
          aria-label="Filtrar por tipo de organización"
          className="flex flex-wrap gap-2"
        >
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              className="chip"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
              <span className="chip-count">{f.count}</span>
            </button>
          ))}
          {insumos.length > 0 && (
            <select
              value={insumo}
              onChange={(e) => setInsumo(e.target.value)}
              aria-label="Filtrar por insumo que necesitan"
              className="chip"
              style={{ appearance: "auto" }}
            >
              <option value="">Necesitan…</option>
              {insumos.map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
          )}
        </div>

        {!closed && organizations.length > 1 && (
          <button
            type="button"
            className="btn btn-secondary btn-lg w-full whitespace-nowrap sm:w-auto sm:self-start"
            onClick={pickRandom}
          >
            <Shuffle size={18} strokeWidth={1.75} aria-hidden />
            ¿No sabés a cuál? Elegí una al azar
          </button>
        )}

        <p aria-live="polite" className="text-sm" style={{ color: "var(--text-muted)" }}>
          {visible.length === organizations.length
            ? `${organizations.length} organizaciones`
            : `${visible.length} de ${organizations.length} organizaciones`}
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="card card-subtle mt-6 flex flex-col items-start gap-3">
          <p style={{ color: "var(--text-muted)" }}>
            Ninguna organización coincide con esa búsqueda. Puede que esté
            relevada con otro nombre.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setQuery("");
              setFilter("todas");
              setInsumo("");
            }}
          >
            <X size={15} strokeWidth={1.75} aria-hidden />
            Limpiar la búsqueda
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 items-start gap-4 md:grid-cols-2">
          {visible.map((org) => (
            <div key={org.slug} id={`org-${org.slug}`} style={{ scrollMarginTop: 88 }}>
              <OrgCard
                org={org}
                tenantSlug={tenantSlug}
                closed={closed}
                onShare={share}
                onCopied={setToast}
              />
            </div>
          ))}
        </div>
      )}

      {alAzar && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Al azar: ${alAzar.name}`}
          className="fixed inset-0 z-[150] flex items-end justify-center overflow-y-auto p-4 sm:items-center"
          style={{ background: "rgba(0, 0, 0, 0.55)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setAlAzar(null);
          }}
        >
          <div className="flex w-full max-w-md flex-col gap-3">
            <OrgCard
              org={alAzar}
              tenantSlug={tenantSlug}
              closed={closed}
              onShare={share}
              onCopied={setToast}
            />
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                className="btn btn-primary btn-lg whitespace-nowrap"
                onClick={pickRandom}
              >
                <Shuffle size={18} strokeWidth={1.75} aria-hidden />
                Elegir otra
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-lg whitespace-nowrap"
                onClick={() => setAlAzar(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </>
  );
}

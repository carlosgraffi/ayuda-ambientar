"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FileSearch, Image as ImageIcon, Link2, Phone } from "lucide-react";
import { safeUrl } from "@/lib/safe-url";
import type { OrgEvidence } from "@/lib/types";

/**
 * Con qué se constató la organización. La lista sirve suelta (perfil) y
 * adentro de la ventanita de la tarjeta.
 */
export function EvidenceList({ items }: { items: OrgEvidence[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((e, i) => {
        const href = safeUrl(e.url ?? "");
        const Icon =
          e.kind === "imagen" ? ImageIcon : e.kind === "contacto" ? Phone : Link2;
        return (
          <li key={i} className="flex items-start gap-2.5 text-sm">
            <Icon
              size={15}
              strokeWidth={1.75}
              aria-hidden
              className="mt-0.5 shrink-0"
              style={{ color: "var(--text-faint)" }}
            />
            <div className="flex min-w-0 flex-col gap-1.5">
              {href && e.kind !== "imagen" ? (
                <a href={href} target="_blank" rel="noopener noreferrer nofollow">
                  {e.label}
                </a>
              ) : (
                <span style={{ color: "var(--text-body)" }}>{e.label}</span>
              )}
              {href && e.kind === "imagen" && (
                <a href={href} target="_blank" rel="noopener noreferrer nofollow">
                  {/* Imagen subida por quien valida: sin tamaño conocido. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={href}
                    alt={e.label}
                    loading="lazy"
                    className="max-h-40 rounded-[10px]"
                    style={{ border: "1px solid var(--border-hairline)" }}
                  />
                </a>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Botón chico que abre la evidencia sin salir de la tarjeta. La ventanita
 * se ancla a la fila que lo contiene (que tiene que ser `relative`), no al
 * botón: así nunca se sale del ancho de la tarjeta.
 */
export function EvidencePopover({
  items,
  alAbrir,
}: {
  items: OrgEvidence[];
  /** Para medir cuánto se mira la evidencia. */
  alAbrir?: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLSpanElement>(null);
  const id = useId();

  useEffect(() => {
    if (!abierto) return;
    const afuera = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    document.addEventListener("pointerdown", afuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", afuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  if (!items.length) return null;

  return (
    <span ref={raiz} className="inline-flex">
      <button
        type="button"
        className="badge badge-outline"
        style={{ cursor: "pointer" }}
        aria-expanded={abierto}
        aria-controls={id}
        onClick={() => {
          if (!abierto) alAbrir?.();
          setAbierto(!abierto);
        }}
      >
        <FileSearch size={12} strokeWidth={2} aria-hidden />
        Evidencia
      </button>
      {abierto && (
        <div
          id={id}
          role="dialog"
          aria-label="Evidencia"
          className="absolute top-full left-0 z-30 mt-2 w-full max-w-xs rounded-[14px] p-4 shadow-lg"
          style={{
            background: "var(--surface-overlay)",
            border: "1px solid var(--border-hairline)",
          }}
        >
          <p className="metric-label mb-3" style={{ fontSize: 10 }}>
            Cómo se constató
          </p>
          <EvidenceList items={items} />
        </div>
      )}
    </span>
  );
}

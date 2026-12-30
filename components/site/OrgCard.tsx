"use client";

import { safeUrl } from "@/lib/safe-url";
import Image from "next/image";
import {
  Copy,
  Check,
  Flame,
  Globe,
  HandHeart,
  HeartHandshake,
  House,
  Instagram,
  Landmark,
  Mail,
  Network,
  Newspaper,
  Share2,
  Shield,
  Users,
  Utensils,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { Organization, OrgLink, OrgType } from "@/lib/types";
import { ORG_TYPE_LABEL, URGENCY_LABEL } from "@/lib/types";
import { VerificationBadge } from "./VerificationBadge";
import { ValidatedBy } from "./ValidatedBy";
import { EvidencePopover } from "./Evidence";
import { getRail, primaryChannel } from "@/lib/rails";
import { num } from "@/lib/format";
import { track } from "@/lib/track";
import { medir } from "@/lib/medir";
import { enlaceAppAndroid, esAndroid, esIOS } from "@/lib/navegador";

/**
 * La tarjeta responde tres preguntas antes de pedir plata:
 * qué hacen, QUIÉN RECIBE LA TRANSFERENCIA, y cuánta gente ya transfirió.
 *
 * Jerarquía de acciones, y el orden importa:
 * · Transferir es la única acción con palabra y color (el de Mercado Pago,
 *   que es de ellos y no se toca).
 * · Copiar va pegado al alias, que es donde hace falta.
 * · Compartir e Instagram son sólo ícono.
 * · El titular es dato, no botón.
 *
 * El naranja aparece únicamente en el borde y la píldora de urgencia, donde
 * significa "fuego". Ningún botón de acción es naranja.
 */

const LINK_ICON = {
  instagram: Instagram,
  facebook: Globe,
  web: Globe,
  prensa: Newspaper,
  whatsapp: Share2,
  email: Mail,
} as const;

/** Un ícono por tipo, para reconocer la tarjeta de un vistazo. */
const TYPE_ICON: Record<OrgType, typeof Flame> = {
  bomberos: Flame,
  brigada: Shield,
  viandas: Utensils,
  familias: House,
  comunidad: Users,
  ong: HeartHandshake,
  municipio: Landmark,
  red_informal: Network,
  otro: HandHeart,
};

/** Lo que se lee del enlace: el usuario de Instagram o el dominio. */
function textoEnlace(link: OrgLink): string {
  if (link.kind === "instagram") {
    const usuario =
      link.handle ?? link.url.replace(/\/+$/, "").split("/").pop() ?? "";
    return `@${usuario.replace(/^@/, "")}`;
  }
  if (link.kind === "prensa") return link.label ?? "Nota de prensa";
  if (link.kind === "email") return link.url.replace(/^mailto:/, "");
  try {
    return new URL(link.url).hostname.replace(/^www\./, "");
  } catch {
    return link.label ?? "Sitio";
  }
}

/**
 * El contacto va con texto, no sólo con ícono: es donde la gente chequea
 * que la organización existe antes de mandar plata.
 */
function Contacto({ link }: { link: OrgLink }) {
  const Icon = LINK_ICON[link.kind];
  const href = safeUrl(link.url);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-w-0 items-center gap-1.5 text-sm"
    >
      <Icon size={15} strokeWidth={1.75} aria-hidden className="shrink-0" />
      <span className="truncate">{textoEnlace(link)}</span>
    </a>
  );
}

export function OrgCard({
  org,
  tenantSlug,
  transfers,
  closed = false,
  onShare,
  onCopied,
}: {
  org: Organization;
  tenantSlug: string;
  /**
   * Campaña cerrada: la tarjeta deja de ofrecer copiar y transferir.
   * El dato queda visible como registro, pero dejar los botones sería
   * invitar a mandar plata a una colecta que terminó — y nadie está
   * verificando ya que esa cuenta siga siendo de quien dice ser.
   */
  closed?: boolean;
  /**
   * Cuánta gente copió o transfirió desde el sitio. Llega en F3 con los
   * contadores migrados de Firestore. Sin ese dato el bloque no se
   * renderiza: mostrar un número inventado en una tarjeta de donación es
   * exactamente lo que este proyecto existe para evitar.
   */
  transfers?: number;
  onShare: (org: Organization) => void;
  onCopied: (message: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  // Se resuelve después de montar: el HTML es estático y no sabe de
  // teléfonos.
  const [android, setAndroid] = useState(false);
  const [iphone, setIphone] = useState(false);
  useEffect(() => {
    setAndroid(esAndroid(navigator.userAgent));
    setIphone(esIOS(navigator.userAgent));
  }, []);
  const channel = primaryChannel(org.channels);
  if (!channel) return null;

  const rail = getRail(channel.rail);
  const actions = rail.actions(channel.identifier);
  const deeplink = actions.find((a) => a.kind === "deeplink");

  async function copyAlias() {
    try {
      await navigator.clipboard.writeText(channel!.identifier);
      track(tenantSlug, "copiar_alias", org.slug, { canal: channel!.rail, como: "boton" });
      setCopied(true);
      onCopied("Alias copiado");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onCopied("No se pudo copiar. Seleccionalo y copialo a mano.");
    }
  }

  /**
   * Transferir copia el alias y abre la app. Nada de esto frena el
   * enlace: la navegación tiene que salir del toque mismo, o el teléfono
   * abre la web en vez de la app.
   */
  function abrirTransferencia() {
    track(tenantSlug, "abrir_transferencia", org.slug, { canal: channel!.rail });
    if (rail.sinCuenta) {
      onCopied(`En Mercado Pago, elegí «${channel!.identifier}».`);
      return;
    }
    try {
      void navigator.clipboard
        .writeText(channel!.identifier)
        .then(() => {
          track(tenantSlug, "copiar_alias", org.slug, {
            canal: channel!.rail,
            como: "al_transferir",
          });
          onCopied("Alias copiado. Pegalo en Mercado Pago.");
        })
        .catch(() => {});
    } catch {
      // Sin portapapeles, el alias sigue a la vista para copiarlo a mano.
    }
  }

  const TypeIcon = TYPE_ICON[org.type] ?? HandHeart;

  const transferHref =
    deeplink?.href && android && deeplink.androidPackage
      ? enlaceAppAndroid(
          deeplink.appHref ?? deeplink.href,
          deeplink.androidPackage,
          deeplink.href,
        )
      : deeplink?.href;

  return (
    <article
      className="card flex h-full flex-col gap-4"
      style={
        org.urgent
          ? { borderColor: "var(--accent-soft)" }
          : undefined
      }
    >
      <header className="flex items-start gap-3">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-[12px]"
          style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
        >
          <TypeIcon size={20} strokeWidth={1.75} />
        </span>
        <div className="min-w-0 grow">
          <p className="eyebrow" style={{ color: "var(--text-faint)" }}>
            {ORG_TYPE_LABEL[org.type]}
            {org.locality && ` · ${org.locality}`}
          </p>
          {/* El nombre lleva al perfil: avales, necesidades completas y
              el botón de reporte viven ahí. */}
          <h3 className="heading-3 mt-1.5">
            <a
              href={`/e/${org.slug}/`}
              style={{ color: "var(--text-strong)", textDecoration: "none" }}
            >
              {org.name}
            </a>
          </h3>
        </div>
        {org.urgent && (
          <span className="badge badge-accent shrink-0">
            <Flame size={12} strokeWidth={2} aria-hidden />
            Urgente
          </span>
        )}
      </header>

      <div className="relative flex flex-wrap items-center gap-2">
        <VerificationBadge level={org.verificationLevel ?? 2} />
        <ValidatedBy by={org.validatedBy} />
        <EvidencePopover
          items={org.evidence ?? []}
          alAbrir={() =>
            medir("evidencia_abierta", { campana: tenantSlug, organizacion: org.slug })
          }
        />
        {org.endorsements && org.endorsements.length > 0 && (
          <a href={`/e/${org.slug}/`} className="text-sm">
            {org.endorsements.length}{" "}
            {org.endorsements.length === 1 ? "aval" : "avales"}
          </a>
        )}
      </div>

      {/* Insumos que faltan AHORA. Cubierto no aparece acá: la tarjeta es
          para decidir, el historial vive en el perfil. */}
      {(() => {
        const faltan = org.needs.filter(
          (n) => n.supplyName && n.urgency && n.urgency !== "cubierto",
        );
        if (!faltan.length) return null;
        return (
          <div className="flex flex-wrap gap-1.5">
            {faltan.slice(0, 4).map((n) => (
              <span
                key={n.supplyName}
                className="badge"
                style={
                  n.urgency === "urgente"
                    ? { background: "var(--riesgo-5-soft)", color: "var(--riesgo-5)" }
                    : { background: "var(--bg-sunken)", color: "var(--text-muted)" }
                }
                title={`${URGENCY_LABEL[n.urgency!]}${n.quantityNote ? ` · ${n.quantityNote}` : ""}`}
              >
                {n.supplyName}
              </span>
            ))}
            {faltan.length > 4 && (
              <a href={`/e/${org.slug}/`} className="badge badge-outline">
                +{faltan.length - 4}
              </a>
            )}
          </div>
        );
      })()}

      <p className="grow" style={{ color: "var(--text-muted)" }}>
        {org.description}
      </p>

      {org.links.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="metric-label" style={{ fontSize: 10 }}>
            Chequeá en
          </span>
          {org.links.slice(0, 3).map((link) => (
            <Contacto key={link.url} link={link} />
          ))}
        </div>
      )}

      {/* Quién recibe la plata. Nunca se omite: si no está declarado, la
          tarjeta lo dice, que es más útil que dejar el hueco. */}
      {!rail.sinCuenta && (
      <div
        className="flex items-end justify-between gap-4 rounded-[14px] px-4 py-3.5"
        style={{ background: "var(--surface-card-subtle)" }}
      >
        {transfers !== undefined && (
          <div className="metric metric-sm shrink-0">
            <p className="metric-label" style={{ fontSize: 10 }}>
              Ya transfirieron
            </p>
            <p className="metric-value">{num(transfers)}</p>
            <p className="metric-sub whitespace-nowrap">desde este sitio</p>
          </div>
        )}
        <div className={transfers === undefined ? "min-w-0" : "min-w-0 text-right"}>
          <p className="metric-label" style={{ fontSize: 10 }}>
            Titular de la cuenta
          </p>
          <p
            className="mt-1.5 text-sm font-medium"
            style={{
              color:
                org.holderStatus === "declarado"
                  ? "var(--text-strong)"
                  : "var(--text-faint)",
            }}
          >
            {org.holderStatus === "declarado"
              ? org.holderName
              : "Sin titular declarado"}
          </p>
        </div>
      </div>
      )}

      {/* El alias es lo que la gente efectivamente copia: mono, con cuerpo,
          y el botón de copiar al lado y no en otra fila. */}
      <div
        className="flex items-center justify-between gap-3 rounded-[14px] px-4 py-3"
        style={{ border: "1px solid var(--border-hairline)" }}
      >
        <div className="min-w-0">
          <p className="metric-label" style={{ fontSize: 10 }}>
            {rail.identifierLabel}
          </p>
          {/* Sin `truncate`: el alias es exactamente lo que la persona va a
              copiar o tipear, y cortarlo con puntos suspensivos lo vuelve
              inservible en pantallas angostas. Envuelve. */}
          <p className={rail.sinCuenta ? "mt-1 font-medium" : "alias mt-1"}>
            {channel.identifier}
          </p>
        </div>
        {!closed && !rail.sinCuenta && (
          <button
            type="button"
            onClick={copyAlias}
            className="btn btn-secondary btn-sm shrink-0"
          >
            {copied ? (
              <Check size={15} strokeWidth={1.75} aria-hidden />
            ) : (
              <Copy size={15} strokeWidth={1.75} aria-hidden />
            )}
            {copied ? "Copiado" : "Copiar"}
          </button>
        )}
      </div>

      {/* Cada acción en su fila y a todo el ancho: en un teléfono no hay
          lugar para tres botones juntos sin que el texto se parta. */}
      <div className="flex flex-col gap-2.5">
        {deeplink && !closed && (
          <a
            href={transferHref}
            // En el teléfono el enlace abre la app: una pestaña nueva
            // sólo deja el navegador abierto en la web de Mercado Pago.
            target={android || iphone ? undefined : "_blank"}
            rel="noopener noreferrer"
            className={`btn ${deeplink.brandClass} btn-lg w-full whitespace-nowrap`}
            onClick={abrirTransferencia}
          >
            <span className="text-base">{deeplink.label}</span>
            {deeplink.brandLogo && (
              <Image
                src={deeplink.brandLogo.src}
                alt={deeplink.brandLogo.alt}
                width={deeplink.brandLogo.width}
                height={deeplink.brandLogo.height}
                className="h-7 w-auto shrink-0"
              />
            )}
          </a>
        )}
        <button
          type="button"
          onClick={() => {
            track(tenantSlug, "compartir", org.slug, { canal: channel.rail });
            onShare(org);
          }}
          className="btn btn-secondary btn-lg w-full whitespace-nowrap"
        >
          <Share2 size={18} strokeWidth={1.75} aria-hidden />
          Compartir
        </button>
      </div>
    </article>
  );
}

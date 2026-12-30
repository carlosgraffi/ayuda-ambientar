import { safeUrl } from "@/lib/safe-url";
import type { Organization } from "@/lib/types";

/**
 * Quién dio fe. La insignia dice «verificada»; esto dice por quién, con
 * un enlace para constatarlo. Es el nombre público que eligió quien
 * valida (una institución o una persona), nunca su correo.
 */
export function ValidatedBy({
  by,
  conFecha = false,
}: {
  by: Organization["validatedBy"];
  conFecha?: boolean;
}) {
  if (!by) return null;
  const href = safeUrl(by.url);
  const fecha =
    conFecha && by.date
      ? new Date(by.date).toLocaleDateString("es-AR", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "America/Argentina/Buenos_Aires",
        })
      : null;

  return (
    <span className="text-sm" style={{ color: "var(--text-muted)" }}>
      Validada por{" "}
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer nofollow">
          {by.name}
        </a>
      ) : (
        <span style={{ color: "var(--text-body)" }}>{by.name}</span>
      )}
      {fecha && ` · ${fecha}`}
    </span>
  );
}

/**
 * Un enlace cargado por una persona termina en un `href`. Sólo pasan
 * http(s) y correo: `javascript:` o `data:` en un botón del sitio serían
 * código ajeno corriendo con nuestra marca. La base tiene la misma regla
 * como restricción; esto cubre el contenido versionado y cualquier fila
 * anterior a la restricción.
 */
export function safeUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  const limpio = url.trim();
  return /^(https?:\/\/|mailto:)/i.test(limpio) ? limpio : undefined;
}

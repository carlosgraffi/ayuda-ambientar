/**
 * Desde qué navegador llega la persona, y cómo sacarla de uno que no sirve
 * para donar.
 *
 * Instagram, Facebook, TikTok y compañía abren los enlaces en un navegador
 * propio, metido dentro de la app. Ahí los enlaces que abren otra app
 * (Mercado Pago) suelen caer a la web. Por eso primero se la lleva a su
 * navegador de siempre.
 */

/** Marcas que dejan las apps de redes en el user agent. */
const REDES =
  /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Barcelona|musical_ly|Bytedance|TikTok|LinkedInApp|Line\/|Snapchat|Pinterest/i;

export function esRedSocial(ua: string): boolean {
  return REDES.test(ua);
}

export function esAndroid(ua: string): boolean {
  return /Android/i.test(ua);
}

export function esIOS(ua: string): boolean {
  return /iPhone|iPad|iPod/i.test(ua);
}

/**
 * La misma dirección, pero pidiéndole al sistema que la abra afuera.
 * Devuelve `null` cuando no hay forma de pedirlo (escritorio).
 *
 * · Android: un `intent` dirigido a Chrome.
 * · iPhone: el esquema `x-safari-https`, que existe desde iOS 17. En
 *   versiones anteriores no hace nada, y por eso la banda además explica
 *   cómo salir a mano.
 */
export function enlaceAfuera(url: URL, ua: string): string | null {
  if (url.protocol !== "https:") return null;
  const resto = `${url.host}${url.pathname}${url.search}`;
  if (esAndroid(ua)) {
    return `intent://${resto}#Intent;scheme=https;package=com.android.chrome;end`;
  }
  if (esIOS(ua)) {
    return `x-safari-https://${resto}`;
  }
  return null;
}

/**
 * Enlace a una app en Android: abre el paquete indicado y, si no está
 * instalado, el navegador sigue a la dirección web.
 */
export function enlaceAppAndroid(href: string, paquete: string): string {
  const url = new URL(href);
  const resto = `${url.host}${url.pathname}${url.search}`;
  return (
    `intent://${resto}#Intent;scheme=https;package=${paquete};` +
    `S.browser_fallback_url=${encodeURIComponent(href)};end`
  );
}

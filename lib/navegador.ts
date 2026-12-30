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
 * La misma dirección, pero pidiéndole al sistema que la abra afuera. Van
 * en orden de preferencia: se prueba la primera y, si el teléfono no
 * responde, la siguiente. Lista vacía cuando no hay forma (escritorio).
 *
 * Chrome va primero en los dos sistemas porque es lo que usa la mayoría.
 *
 * · Android: un `intent` dirigido a Chrome.
 * · iPhone: Chrome (`googlechromes`) y, si no está instalado, Safari
 *   (`x-safari-https`, que existe desde iOS 17). Si nada responde, la
 *   banda explica cómo salir a mano.
 */
export function enlacesAfuera(url: URL, ua: string): string[] {
  if (url.protocol !== "https:") return [];
  const resto = `${url.host}${url.pathname}${url.search}`;
  if (esAndroid(ua)) {
    return [`intent://${resto}#Intent;scheme=https;package=com.android.chrome;end`];
  }
  if (esIOS(ua)) {
    return [`googlechromes://${resto}`, `x-safari-https://${resto}`];
  }
  return [];
}

/**
 * Enlace a una app en Android: abre el paquete indicado y, si no está
 * instalado, el navegador sigue a la dirección web.
 *
 * `href` puede ser una dirección web o un enlace propio de la app
 * (`mercadopago://…`). Con el propio, la app sabe adónde ir; con una
 * dirección web que no reconoce, la app abre y la devuelve al navegador.
 */
export function enlaceAppAndroid(
  href: string,
  paquete: string,
  siNoEsta: string = href,
): string {
  const url = new URL(href);
  const esquema = url.protocol.replace(":", "");
  const resto = `${url.host}${url.pathname}${url.search}`;
  return (
    `intent://${resto}#Intent;scheme=${esquema};package=${paquete};` +
    `S.browser_fallback_url=${encodeURIComponent(siNoEsta)};end`
  );
}

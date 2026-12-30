"use client";

import { useEffect } from "react";
import { iniciarMedicion } from "@/lib/medir";

/** Arranca la medición de uso. Las visitas las cuenta PostHog solo. */
export function Medicion() {
  useEffect(() => {
    iniciarMedicion();
  }, []);
  return null;
}

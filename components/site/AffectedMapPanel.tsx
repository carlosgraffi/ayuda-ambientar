"use client";

import dynamic from "next/dynamic";
import type { AffectedPlace } from "@/lib/types";

/** Leaflet toca `window` al importarse: entra sin SSR, como el de focos. */
const AffectedMap = dynamic(
  () => import("./AffectedMap").then((m) => m.AffectedMap),
  {
    ssr: false,
    loading: () => (
      <div
        className="rounded-[var(--r-card)]"
        style={{ height: "clamp(260px, 45vh, 420px)", background: "var(--bg-sunken)" }}
        aria-busy="true"
      />
    ),
  },
);

export function AffectedMapPanel({ places }: { places: AffectedPlace[] }) {
  return <AffectedMap places={places} />;
}

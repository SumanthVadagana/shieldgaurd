import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ShieldGuard Pest AI",
    short_name: "ShieldGuard",
    description:
      "Instant AI pest identification, safe prep guidance, and professional inspection booking.",
    start_url: "/",
    display: "standalone",
    background_color: "#FBF8F1",
    theme_color: "#0F3D2E",
  };
}

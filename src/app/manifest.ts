import type { MetadataRoute } from "next";

/** Lets Android (and desktop Chrome) install the site as an app. iPhone has the real one. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RoutineX: dance and cheer scoring",
    short_name: "RoutineX",
    description: "A judge-style score out of 300 for your routine, and the exact moments to fix.",
    id: "/",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#09090B",
    theme_color: "#09090B",
    categories: ["sports", "education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

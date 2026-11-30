import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    background_color: "#09090b",
    categories: ["business", "productivity"],
    description: "Granite purchases, receiving, and factory operations.",
    display: "standalone",
    icons: [
      { sizes: "192x192", src: "/icon-192.png", type: "image/png" },
      { sizes: "512x512", src: "/icon-512.png", type: "image/png" },
      {
        purpose: "maskable",
        sizes: "512x512",
        src: "/icon-512.png",
        type: "image/png",
      },
    ],
    id: "/",
    lang: "en",
    name: "Granite ERP",
    scope: "/",
    short_name: "Granite ERP",
    start_url: "/",
    theme_color: "#18181b",
  };
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Vercel Capability Lab",
    short_name: "Capability Lab",
    description:
      "A deployable probe suite for Vercel capabilities and EdgeOne migration validation.",
    start_url: "/console",
    display: "standalone",
    background_color: "#070b09",
    theme_color: "#c6f36b",
    icons: [
      {
        src: "/lab-image.png",
        sizes: "1280x720",
        type: "image/png",
      },
    ],
  };
}

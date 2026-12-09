import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Développement seulement : l'indicateur Next recouvrait la barre du parcours en bas d'écran sur téléphone
  // (charte, section 2). Les erreurs de compilation et d'exécution restent affichées.
  devIndicators: false,
  async headers() {
    return [{
      source: "/fiches/:jeton",
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        { key: "Cache-Control", value: "private, no-store, max-age=0" },
      ],
    }];
  },
};

export default nextConfig;

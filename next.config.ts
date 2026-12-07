import type { NextConfig } from "next";

/**
 * Cabeceras de seguridad. La app no se deja incrustar en otra página (clickjacking), el
 * enlace de la entrevista (con su token) no viaja como referencia a otros sitios y solo
 * esta app puede pedir el micrófono (la voz de Map).
 */
const CABECERAS_SEGURIDAD = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: CABECERAS_SEGURIDAD }];
  },
  cacheComponents: true,
  // PGlite carga su WASM desde node_modules; empaquetarlo rompe la ruta.
  serverExternalPackages: ["@electric-sql/pglite"],
  partialPrefetching: true,
  // Transcripciones .docx de reuniones largas superan el 1 MB por defecto; Vercel admite hasta 4,5 MB.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

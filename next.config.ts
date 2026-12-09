import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Painel interno 100% autenticado: toda página depende da sessão, então renderizamos sob demanda.
  // O PDF dos relatórios lê as fontes e o logo do disco: garante que entrem no pacote da função.
  outputFileTracingIncludes: {
    "/api/relatorios/pdf": ["./src/assets/fonts/**/*", "./public/logo-jovens-genios.png"],
  },
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;

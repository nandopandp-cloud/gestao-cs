import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Gestão de CS · Jovens Gênios",
    template: "%s · Gestão de CS · Jovens Gênios",
  },
  description: "Capacidade, carteiras e governança do time de Sucesso do Cliente da Jovens Gênios.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#170d2e",
  // Ocupa a tela toda no iPhone; as barras usam env(safe-area-inset-*).
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}

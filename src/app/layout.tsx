import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], variable: "--fuente-archivo", display: "swap" });

export const metadata: Metadata = {
  title: "Gaspar",
  description: "Gestión de proyectos de Gaspar Experiential",
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  icons: { apple: "/icono-192.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#8229d2" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={archivo.variable}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}

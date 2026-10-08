import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { LayoutWrapper } from "@/components/shared/LayoutWrapper";
import CookieConsentBanner from "@/components/legal/CookieConsentBanner";
import { PwaRegistration } from "@/components/shared/PwaRegistration";

const fontSans = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const fontHeading = Plus_Jakarta_Sans({
  variable: "--font-heading",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#ea580c",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Komi — Catálogo Digital, Tienda Online & POS en Tiempo Real",
  description: "Plataforma SaaS para comercios y restaurantes. Catálogo web interactivo con pedidos directos a WhatsApp, punto de venta (POS) sincronizado, comandero móvil y control total de inventario sin comisiones.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Komi POS",
  },
  icons: {
    icon: [
      { url: "/logokomi.png", sizes: "any" },
    ],
    apple: [
      { url: "/logokomi.png", sizes: "180x180" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" data-scroll-behavior="smooth">
      <head>
        <meta name="theme-color" content="#ea580c" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body
        className={`${fontSans.variable} ${fontHeading.variable} antialiased bg-gray-50`}
      >
        <LayoutWrapper>{children}</LayoutWrapper>
        <CookieConsentBanner />
        <PwaRegistration />
      </body>
    </html>
  );
}
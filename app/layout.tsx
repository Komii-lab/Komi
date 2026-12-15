import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { LayoutWrapper } from "@/components/shared/LayoutWrapper";
import CookieConsentBanner from "@/components/legal/CookieConsentBanner";
import { PwaRegistration } from "@/components/shared/PwaRegistration";
import { WhatsAppClickTracker } from "@/components/shared/WhatsAppClickTracker";

const fontSans = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const fontHeading = Plus_Jakarta_Sans({
  variable: "--font-heading",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#0b0d14",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://komi-lab.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Komi — Software para Restaurantes y Bares en Perú | POS, Comandero & KDS",
    template: "%s | Komi",
  },
  description: "Plataforma operativa integral para restaurantes, restobares, pollerías y cafeterías en Perú. Comandero móvil para mozos, pantalla KDS de cocina en vivo, menú digital QR y pedidos delivery 0% comisiones.",
  keywords: [
    "software para restaurantes peru",
    "sistema pos restaurante",
    "comandero movil mozos",
    "pantalla kds cocina",
    "carta digital qr",
    "delivery propio sin comisiones",
    "punto de venta restobar",
    "control de caja y mesas",
    "software polleria lima",
    "komi saas"
  ],
  authors: [{ name: "Komi", url: siteUrl }],
  creator: "Komi",
  publisher: "Komi",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "es_PE",
    url: siteUrl,
    siteName: "Komi — Software para Restaurantes",
    title: "Komi — Software para Restaurantes y Bares en Perú",
    description: "Digitaliza tu salón y cocina. Comandero móvil para mozos, pantalla KDS en vivo, carta QR y delivery propio sin comisiones.",
    images: [
      {
        url: "/principal.png",
        width: 1200,
        height: 630,
        alt: "Komi — Software Operativo para Restaurantes y Bares",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Komi — Software para Restaurantes y Bares en Perú",
    description: "Comandero móvil, cocina KDS en vivo, menú QR y pedidos web 0% comisiones para restaurantes peruanos.",
    images: ["/principal.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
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
        <meta name="theme-color" content="#0b0d14" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body
        className={`${fontSans.variable} ${fontHeading.variable} antialiased bg-[#0b0d14]`}
      >
        <LayoutWrapper>{children}</LayoutWrapper>
        <CookieConsentBanner />
        <PwaRegistration />
        <WhatsAppClickTracker />
      </body>
    </html>
  );
}
import type { Metadata, Viewport } from "next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { GeistSans } from "geist/font/sans";
import localFont from "next/font/local";
import "./globals.css";
import "./document-canvas.css";
import JsonLd from "@/components/shared/json-ld";
import { cn } from "@/lib/utils";
import { getMetadataBase, SITE_DESCRIPTION } from "@/lib/metadata";
import { buildSiteGraphJsonLd } from "@/lib/structured-data";
import { documentThemeColors } from "@/lib/document-viewport";
import { initialAssetRecoveryScript } from "@/lib/initial-asset-recovery";

declare const __KOCTEAU_BUILD_COMMIT__: string | null;
const assetRecoveryScript = initialAssetRecoveryScript(
  typeof __KOCTEAU_BUILD_COMMIT__ === "undefined" ? null : __KOCTEAU_BUILD_COMMIT__,
);

const supabaseAssetOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL;
const geistPixelSquare = localFont({
  src: "../node_modules/geist/dist/fonts/geist-pixel/GeistPixel-Square.woff2",
  variable: "--font-geist-pixel-square",
  weight: "500",
  display: "swap",
  fallback: [
    "Geist Mono",
    "ui-monospace",
    "SFMono-Regular",
    "Roboto Mono",
    "Menlo",
    "Monaco",
    "Liberation Mono",
    "DejaVu Sans Mono",
    "Courier New",
    "monospace",
  ],
  adjustFontFallback: false,
});

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: documentThemeColors.background,
};

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  applicationName: "Kocteau",
  title: {
    default: "Kocteau",
    template: "%s | Kocteau",
  },
  description: SITE_DESCRIPTION,
  manifest: "/manifest.webmanifest",
  openGraph: {
    siteName: "Kocteau",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
      { url: "/logo.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(GeistSans.variable, geistPixelSquare.variable, "dark font-sans")}
    >
      <head>
        {assetRecoveryScript ? (
          <script dangerouslySetInnerHTML={{ __html: assetRecoveryScript }} suppressHydrationWarning />
        ) : null}
        <link rel="preconnect" href="https://cdn-images.dzcdn.net" crossOrigin="" />
        <link rel="dns-prefetch" href="https://cdn-images.dzcdn.net" />
        {supabaseAssetOrigin ? (
          <>
            <link rel="preconnect" href={supabaseAssetOrigin} crossOrigin="" />
            <link rel="dns-prefetch" href={supabaseAssetOrigin} />
          </>
        ) : null}
      </head>
      <body className={`${GeistSans.className} antialiased`}>
        <JsonLd data={buildSiteGraphJsonLd()} id="site-structured-data" />
        {children}
        {process.env.VERCEL === "1" && process.env.VERCEL_ENV === "production" ? (
          <SpeedInsights />
        ) : null}
      </body>
    </html>
  );
}

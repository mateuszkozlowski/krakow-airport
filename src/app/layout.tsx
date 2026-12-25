import "./globals.css";
import "@/components/weather/weather.css";
import { headers } from "next/headers";
import localFont from "next/font/local";
import Script from "next/script";
import type { Metadata, Viewport } from "next";
import { site } from "@/lib/seo";
import { ConsentManager } from "@/components/site/ConsentManager";
const geist = localFont({ src: "./fonts/GeistVF.woff", display: "swap" });
const display = localFont({
  src: "./fonts/SpaceGrotesk-Variable.ttf",
  weight: "300 700",
  display: "swap",
  variable: "--font-display",
  preload: false,
});
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "KRK.flights", template: "%s | KRK.flights" },
  icons: { icon: "/icon.svg", apple: "/app-icon-192.png" },
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0c1525",
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = (await headers()).get("x-krk-locale") === "en" ? "en" : "pl";
  const configuredGa = process.env.NEXT_PUBLIC_GA4_KEY;
  const ga =
    configuredGa && /^G-[A-Z0-9]+$/.test(configuredGa)
      ? configuredGa
      : undefined;
  return (
    <html lang={locale}>
      <head>
        <Script
          id="krk-consent-default"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `window.ckySettings=Object.assign({},window.ckySettings,{dataLayerName:'krkCookieConsent'});window.krkCookieConsent=window.krkCookieConsent||[];window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments)};${ga ? `window[${JSON.stringify(`ga-disable-${ga}`)}]=true;` : ""}window.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});`,
          }}
        />
        <Script
          id="cookieyes"
          src="https://cdn-cookieyes.com/client_data/5b7fbeaf30a93710701352a2/script.js"
          strategy="lazyOnload"
        />
      </head>
      <body className={`${geist.className} ${display.variable}`}>
        {children}
        <ConsentManager gaId={ga} locale={locale} />
      </body>
    </html>
  );
}

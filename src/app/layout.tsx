import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { CatalogProvider } from "@/context/CatalogContext";
import { FirebaseMessagingProvider } from "@/components/notifications/FirebaseMessagingProvider";
import { ChunkErrorListener } from "@/components/system/ChunkErrorListener";
import { RouteTransition } from "@/components/system/RouteTransition";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0B1221",
};

export const metadata: Metadata = {
  title: "NGTICKET — Billetterie officielle",
  description: "Réservez vos places pour les matchs FECAFOOT, concerts et événements au Cameroun. 100 % cashless. Développé par NGSER.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body
        className="antialiased min-h-screen font-sans bg-[#F4F6F9] text-[#0B1221] selection:bg-[#1E3A8A] selection:text-white"
        suppressHydrationWarning
      >
        <ChunkErrorListener />
        <AppProvider>
          <CatalogProvider>
            <FirebaseMessagingProvider>
              <RouteTransition>{children}</RouteTransition>
            </FirebaseMessagingProvider>
          </CatalogProvider>
        </AppProvider>
      </body>
    </html>
  );
}

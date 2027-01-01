import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { PortalServiceWorker } from "../components/portal-service-worker";
import "./globals.css";

export const metadata: Metadata = {
  title: "Scientica Portal",
  description: "Student and guardian learning portal",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Scientica",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f766e",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <PortalServiceWorker />
      </body>
    </html>
  );
}

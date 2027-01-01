import type { ReactNode } from "react";
import "./globals.css";
import "../../../packages/pdf/src/print.css";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "TECNICAT · Gestió de tecnificacions",
  description: "Inscripcions, recepció i economia del patinatge",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ca">
      <body>{children}</body>
    </html>
  );
}

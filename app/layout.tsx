import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Persona Mail — Temporary Inbox",
  description: "Create a temporary email address and receive messages in one simple inbox.",
  applicationName: "Persona Mail",
  authors: [{ name: "TinoXD" }],
  creator: "TinoXD",
  publisher: "TinoXD",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#f5f0e6", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

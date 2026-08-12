import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Foxymojo Invest AI",
  description: "Transparent, subscriber-ready equity research for Malaysia and U.S. markets, with read-only Moomoo market data.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

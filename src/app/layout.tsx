import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "Meet-O-Mania — Collaborative Study Studio",
  description:
    "Focused group study rooms with WebRTC video, centralized synchronized timers, collaborative whiteboard with PDF export, Meet Master AI, and break-time mini-games.",
  openGraph: {
    title: "Meet-O-Mania — Collaborative Study Studio",
    description:
      "Focused group study rooms with WebRTC video, centralized synchronized timers, collaborative whiteboard, Meet Master AI, and break-time mini-games.",
    siteName: "Meet-O-Mania",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body className="antialiased min-h-screen bg-[#070709] text-[#F5F5F7] selection:bg-[#EF233C]/30 selection:text-white">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

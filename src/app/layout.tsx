import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600", "700"],
});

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
      <body
        className={`${plusJakarta.variable} ${jetbrainsMono.variable} antialiased min-h-screen bg-[#070709] text-[#F5F5F7] selection:bg-[#EF233C]/30 selection:text-white`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

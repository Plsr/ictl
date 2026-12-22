import type { Metadata, Viewport } from "next";
import { Geist, Instrument_Serif, Newsreader } from "next/font/google";
import { ThemeScript } from "@/components/ThemeScript";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: "variable",
  style: ["normal", "italic"],
  axes: ["opsz"],
  variable: "--font-newsreader",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const defaultUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: "ictl",
  description: "I'll check that later",
  applicationName: "ictl",
  appleWebApp: {
    capable: true,
    title: "ictl",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#F7F3EB",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${geist.variable} ${newsreader.variable} ${instrumentSerif.variable}`}
    >
      <head>
        <ThemeScript />
      </head>
      <body className="bg-background font-sans text-foreground">
        <main className="flex min-h-screen flex-col items-center">{children}</main>
      </body>
    </html>
  );
}

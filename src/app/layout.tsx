import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Lyrics Card Studio",
  description:
    "Generate Spotify-style lyrics cards without the 5-line limit, with cover-extracted color palettes and high-resolution PNG export.",
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${manrope.variable} h-full dark antialiased`}>
      <body className="min-h-full bg-[#09090b] font-sans text-zinc-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}

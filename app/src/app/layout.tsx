import type { Metadata } from "next";
import { Bowlby_One, JetBrains_Mono, Sniglet } from "next/font/google";
import { Providers } from "@/components/Providers";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AccessGate } from "@/components/AccessGate";
import "./globals.css";

const bowlby = Bowlby_One({ subsets: ["latin"], weight: "400", variable: "--font-bowlby" });
const sniglet = Sniglet({ subsets: ["latin"], weight: ["400", "800"], variable: "--font-sniglet" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-face" });

export const metadata: Metadata = {
  title: { default: "Bellwar — meme wars on the stock market bell", template: "%s · Bellwar" },
  description:
    "When a tokenized stock rings the bell, an AI drafts the memes, the crowd backs one with USDC, and the winner launches on Base.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  openGraph: { siteName: "Bellwar", type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${bowlby.variable} ${sniglet.variable} ${mono.variable}`}>
      <body className="min-h-screen antialiased">
        <Providers>
          <Header />
          <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
          <Footer />
          <AccessGate />
        </Providers>
      </body>
    </html>
  );
}

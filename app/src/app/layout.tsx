import type { Metadata } from "next";
import { Coiny, JetBrains_Mono, Short_Stack } from "next/font/google";
import { Providers } from "@/components/Providers";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AccessGate } from "@/components/AccessGate";
import "./globals.css";

const coiny = Coiny({ subsets: ["latin"], weight: "400", variable: "--font-coiny" });
const shortStack = Short_Stack({ subsets: ["latin"], weight: "400", variable: "--font-shortstack" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-face" });

export const metadata: Metadata = {
  title: { default: "Bellwar — meme wars on the stock market bell", template: "%s · Bellwar" },
  description:
    "When a tokenized stock rings the bell, an AI drafts the memes, the crowd backs one with USDC, and the winner launches on Base.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  openGraph: { siteName: "Bellwar", type: "website" },
  twitter: { card: "summary_large_image" },
  icons: { icon: [{ url: "/art/mark.svg", type: "image/svg+xml" }, { url: "/favicon.ico" }] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${coiny.variable} ${shortStack.variable} ${mono.variable}`}>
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

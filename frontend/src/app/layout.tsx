import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Last Crown — Eldoria Succession",
  description:
    "AI-powered medieval political negotiation game for the throne of Eldoria.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-obsidian text-parchment antialiased selection:bg-gold/30 selection:text-gold-bright">
        {children}
      </body>
    </html>
  );
}

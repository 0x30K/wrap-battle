import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import { FestiveBackground } from "@/components/FestiveBackground";
import { SnowfallCanvas } from "@/components/SnowfallCanvas";
import "./globals.css";

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-nunito",
});

export const metadata: Metadata = {
  title: "Wrap Battle — Simple Family Gift Exchange",
  description:
    "A warm, easy-to-use Secret Santa and family wishlist app designed so everyone in the family can join with zero confusion.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={nunito.variable}>
      <body className="font-sans antialiased text-slate-900 min-h-screen overflow-x-hidden">
        {/* Festive snowy night background with twinkling string lights & readability scrim */}
        <FestiveBackground />
        <div
          aria-hidden="true"
          className="fixed inset-0 -z-10 bg-gradient-to-b from-slate-950/55 via-slate-950/42 to-slate-950/72 backdrop-blur-[1px]"
        />
        <SnowfallCanvas />
        {children}
      </body>
    </html>
  );
}

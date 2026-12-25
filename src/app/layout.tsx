import type { Metadata } from "next";
import { Bebas_Neue, Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/Toaster";
import "./globals.css";

// Tall condensed headings, a plain sans to read, and a typewriter face for small labels.
const display = Bebas_Neue({ subsets: ["latin", "latin-ext"], weight: "400", display: "swap", variable: "--font-display" });
const sans = Geist({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-sans" });
const mono = Geist_Mono({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Townhall - Internal Employee Network",
  description: "The company's internal network: news, people, departments and perks.",
};

// Applies the saved theme before first paint so dark mode doesn't flash white.
// Static string, no user input. Mirrors the logic in ThemeToggle.
const themeInit = `(function(){try{var t=localStorage.getItem("theme");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;if(d)document.documentElement.classList.add("dark")}catch(e){}})()`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}

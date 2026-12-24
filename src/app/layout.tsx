import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Toaster } from "@/components/Toaster";
import "./globals.css";

// Geist: a clean, contemporary sans with good screen rendering at UI sizes.
const geist = Geist({ subsets: ["latin"], display: "swap" });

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
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body className={geist.className}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}

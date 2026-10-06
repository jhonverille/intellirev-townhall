"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/cn";

type Theme = "light" | "dark";

/** Light/dark switch. The saved choice is applied pre-paint by the script in layout.tsx. */
export function ThemeToggle({ className }: { className?: string }) {
  // Start unset so the server markup matches; read the real value after mount.
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("theme", next);
    } catch {}
    setTheme(next);
  };

  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      className={cn(
        "relative flex h-10 w-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface-2 hover:text-fg",
        className
      )}
    >
      {/* Both icons render; CSS picks one, so there's no flicker on hydration. */}
      <Sun className="h-5 w-5 rotate-0 scale-100 transition-transform duration-300 ease-out dark:-rotate-90 dark:scale-0" aria-hidden />
      <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-transform duration-300 ease-out dark:rotate-0 dark:scale-100" aria-hidden />
    </button>
  );
}

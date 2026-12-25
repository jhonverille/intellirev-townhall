import { Picture } from "@/components/ui/Picture";
import { cn } from "@/lib/cn";

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  className?: string;
}

const sizes = {
  xs: "h-6 w-6 text-xs",
  sm: "h-8 w-8 text-base",
  md: "h-10 w-10 text-xl",
  lg: "h-12 w-12 text-2xl",
  xl: "h-20 w-20 text-4xl",
  "2xl": "h-28 w-28 text-5xl",
};

export function initialsOf(name?: string | null) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}

/** Square portrait if there is a photo, otherwise initials on a soft terracotta tint. */
export function Avatar({ src, name, size = "md", className }: AvatarProps) {
  const base = cn("shrink-0 overflow-hidden rounded-sm ring-1 ring-edge", sizes[size], className);
  const initials = (
    <span
      aria-hidden={!name}
      role={name ? "img" : undefined}
      aria-label={name ?? undefined}
      className={cn(base, "flex select-none items-center justify-center bg-primary-100 font-display tracking-wide text-primary-700")}
    >
      {initialsOf(name)}
    </span>
  );
  return <Picture src={src} alt={name ?? ""} className={cn(base, "object-cover")} fallback={initials} />;
}

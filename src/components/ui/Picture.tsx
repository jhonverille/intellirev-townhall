"use client";

import { useEffect, useState, type ReactNode } from "react";

/** A picture from an address people provide. Shows `fallback` when there is none or it will not load. */
export function Picture({ src, alt = "", className, fallback }: { src?: string | null; alt?: string; className?: string; fallback: ReactNode }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  if (!src || broken) return <>{fallback}</>;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setBroken(true)}
      // It may have failed before React was listening.
      ref={(el) => { if (el?.complete && !el.naturalWidth) setBroken(true); }}
    />
  );
}

import React from "react";
import { Tv, Gamepad2, Sticker, Package } from "lucide-react";
import type { ContentType } from "@/types";

/**
 * Single source of truth for how a catalog item's type is presented.
 *
 * This used to be a `content_type === 'movie' ? <Tv/> : <Gamepad2/>` ternary duplicated across
 * four files, which meant every type added after movie/game silently rendered as a gamepad.
 * Add a new content_type here once and every surface picks it up.
 */
export function contentTypeIcon(type: string | undefined, className = "w-4 h-4"): React.ReactNode {
  switch (type) {
    case "movie":
      return <Tv className={`${className} text-red-500`} />;
    case "game":
      return <Gamepad2 className={`${className} text-blue-500`} />;
    case "sticker":
      return <Sticker className={`${className} text-amber-500`} />;
    default:
      return <Package className={`${className} text-slate-400`} />;
  }
}

export function contentTypeLabel(type: string | undefined): string {
  switch (type) {
    case "movie":
      return "Movie";
    case "game":
      return "Game";
    case "sticker":
      return "Sticker";
    default:
      return "Item";
  }
}

/** Verb for the "open this thing" action on an owned item. */
export function contentTypeAction(type: string | undefined): string {
  switch (type) {
    case "movie":
      return "Watch";
    case "game":
      return "Play";
    default:
      return "Open";
  }
}

export const CONTENT_TYPES: ContentType[] = ["movie", "game", "sticker"];

"use client";

import React, { useState } from "react";
import { StickerText } from "@/components/StickerText";

/** Post text with its line breaks kept. Long text is cut after a few lines until "Read more". */
export function PostText({ text }: { text?: string | null }) {
  const [expanded, setExpanded] = useState(false);
  if (!text) return null;
  const isLong = text.length > 300 || text.split("\n").length > 6;
  return (
    <>
      <p className={`whitespace-pre-wrap break-words ${isLong && !expanded ? "line-clamp-6" : ""}`}><StickerText text={text} /></p>
      {isLong && !expanded && (
        <button type="button" onClick={() => setExpanded(true)} className="mt-1 text-xs font-semibold text-primary-600 hover:underline">Read more</button>
      )}
    </>
  );
}

"use client";

import React from "react";
import { ToggleLeft, ToggleRight } from "lucide-react";
import { type Feature, Panel, type TabProps } from "@/components/admin/shared";
import { failed } from "@/lib/notify";
import { supabase } from "@/lib/supabase";

const DESCRIPTIONS: Record<string, string> = {
  news_feed: "The latest posts, and the box to write one.",
  popular_posts: "Posts sorted by likes.",
  saved_posts: "Bookmarks on posts, and the list of them.",
  people: "“My Profile” in the menu and the My Network box. The photo at the top still opens your profile.",
  departments: "The list of departments, and asking to join one.",
  wallet: "Everything with coins: the wallet, sending, the leaderboard and Office Perks.",
};

export function FeaturesTab({ data, reload }: TabProps) {
  const toggle = async (f: Feature) => {
    const { error } = await supabase.from("platform_features").update({ is_active: !f.is_active }).eq("key", f.key).select("key").single();
    if (!failed(`change ${f.label}`, error)) await reload();
  };
  return (
    <Panel title="Menu" note="Choose what employees see in the menu. It changes the next time they open Townhall.">
      <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
        {data.features.map((f) => (
          <div key={f.key} className="flex items-center justify-between gap-3 rounded-xl border border-edge bg-canvas p-4">
            <div>
              <p className="text-sm font-semibold text-fg">{f.label}</p>
              {DESCRIPTIONS[f.key] && <p className="mt-0.5 text-xs text-muted">{DESCRIPTIONS[f.key]}</p>}
            </div>
            <button type="button" role="switch" aria-checked={f.is_active} aria-label={`Show ${f.label}`} onClick={() => toggle(f)} className={f.is_active ? "text-primary-600" : "text-faint"}>
              {f.is_active ? <ToggleRight className="h-8 w-8" aria-hidden /> : <ToggleLeft className="h-8 w-8" aria-hidden />}
            </button>
          </div>
        ))}
      </div>
    </Panel>
  );
}

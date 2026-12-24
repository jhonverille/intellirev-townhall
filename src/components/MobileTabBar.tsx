"use client";

import { Bookmark, Newspaper, User, Users, Wallet } from "lucide-react";
import { useDashboard, type ActiveTab } from "@/context/DashboardContext";
import { cn } from "@/lib/cn";

const FEED_TABS: ActiveTab[] = ["feed", "feed_popular"];

/** Bottom navigation for screens below `lg`, where the sidebar is hidden. */
export function MobileTabBar() {
  const { activeTab, setActiveTab, handleOpenDept, isOn } = useDashboard();

  // Popular has no button of its own here: the feed switches between the two.
  const isPopularOnly = !isOn("news_feed") && isOn("popular_posts");
  type Tab = { key: string; tab: ActiveTab; label: string; icon: typeof Newspaper; isActive: boolean };
  const allTabs: Tab[] = [
    { key: isPopularOnly ? "popular_posts" : "news_feed", tab: isPopularOnly ? "feed_popular" : "feed", label: "Feed", icon: Newspaper, isActive: FEED_TABS.includes(activeTab) },
    { key: "departments", tab: "departments", label: "Teams", icon: Users, isActive: activeTab === "departments" },
    { key: "wallet", tab: "wallet", label: "Wallet", icon: Wallet, isActive: activeTab === "wallet" },
    { key: "saved_posts", tab: "saved_posts", label: "Saved", icon: Bookmark, isActive: activeTab === "saved_posts" },
    { key: "people", tab: "profile", label: "Profile", icon: User, isActive: activeTab === "profile" },
  ];
  const tabs = allTabs.filter((t) => isOn(t.key));

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-edge bg-surface/90 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-around px-2">
        {tabs.map(({ key, tab, label, icon: Icon, isActive }) => (
          <li key={key} className="flex-1">
            <button
              type="button"
              onClick={() => {
                if (tab === "departments") handleOpenDept(null);
                else setActiveTab(tab);
                window.scrollTo({ top: 0 });
              }}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex w-full flex-col items-center gap-1 py-2.5 text-2xs font-medium transition-colors duration-150",
                isActive ? "text-primary-600" : "text-muted hover:text-fg"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-200",
                  isActive && "bg-primary-50"
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 2} aria-hidden />
              </span>
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

import { useEffect, useMemo, useState } from "react";
import { GAMES, getCategory, type Game } from "@/lib/games-data";

const STORAGE_KEY = "gamezoo-category-filter";
const ALL = "All";

interface CategoryPillsProps {
  visibleGames: (Game & { isCommunity?: boolean })[];
  value: string;
  onChange: (v: string) => void;
}

/**
 * Horizontal pill row of game categories. Persists to localStorage.
 * "All" = no filter. "Community" filters to community-built games.
 */
export default function CategoryPills({ visibleGames, value, onChange }: CategoryPillsProps) {
  // Derive categories + counts from currently-visible games (so admin-hidden
  // games don't inflate counts).
  const counts = useMemo(() => {
    const map: Record<string, number> = { [ALL]: visibleGames.length };
    let community = 0;
    for (const g of visibleGames) {
      if ((g as any).isCommunity) {
        community++;
        continue;
      }
      const cat = getCategory(g);
      map[cat] = (map[cat] || 0) + 1;
    }
    if (community > 0) map["Community"] = community;
    return map;
  }, [visibleGames]);

  const categories = useMemo(() => {
    const keys = Object.keys(counts).filter((k) => k !== ALL && k !== "Community");
    keys.sort((a, b) => counts[b] - counts[a]);
    const result = [ALL, ...keys];
    if (counts["Community"]) result.push("Community");
    return result;
  }, [counts]);

  return (
    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide -mx-1 px-1">
      {categories.map((cat) => {
        const isActive = value === cat;
        const isCommunity = cat === "Community";
        return (
          <button
            key={cat}
            onClick={() => onChange(cat)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-display tracking-wider uppercase border transition-all whitespace-nowrap ${
              isActive
                ? isCommunity
                  ? "bg-secondary text-secondary-foreground border-secondary"
                  : "bg-primary text-primary-foreground border-primary glow-cyan"
                : "bg-muted/30 text-muted-foreground border-border/40 hover:border-primary/40 hover:text-foreground"
            }`}
          >
            {isCommunity && "✨ "}
            {cat}
            <span className="ml-1.5 opacity-60">{counts[cat] || 0}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Read the persisted category from localStorage. */
export function loadStoredCategory(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || ALL;
  } catch {
    return ALL;
  }
}

/** Persist the category to localStorage. */
export function persistCategory(cat: string) {
  try {
    localStorage.setItem(STORAGE_KEY, cat);
  } catch {
    /* no-op */
  }
}

export const CATEGORY_ALL = ALL;

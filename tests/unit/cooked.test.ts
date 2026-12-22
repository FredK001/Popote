import { describe, expect, it } from "vitest";
import { cookedLine, cookedLongAgo, summarizeCooks } from "@/lib/recipes/cooked";

const NOW = Date.parse("2026-12-22T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000).toISOString();

describe("summarizeCooks", () => {
  it("counts the user's cooks per recipe and keeps the last date", () => {
    const summary = summarizeCooks([
      { recipe_id: "a", created_at: daysAgo(40) },
      { recipe_id: "b", created_at: daysAgo(3) },
      { recipe_id: "a", created_at: daysAgo(2) },
      { recipe_id: "a", created_at: daysAgo(100) },
    ]);
    expect(summary.get("a")).toEqual({ count: 3, lastAt: daysAgo(2) });
    expect(summary.get("b")).toEqual({ count: 1, lastAt: daysAgo(3) });
    expect(summary.get("c")).toBeUndefined();
  });
});

describe("cookedLongAgo", () => {
  it("keeps recipes cooked more than 3 months ago, the oldest first", () => {
    const items = [
      { id: "recent", lastCookedAt: daysAgo(10) },
      { id: "never", lastCookedAt: null },
      { id: "old", lastCookedAt: daysAgo(120) },
      { id: "older", lastCookedAt: daysAgo(400) },
      { id: "edge", lastCookedAt: daysAgo(90) },
    ];
    expect(cookedLongAgo(items, NOW).map((i) => i.id)).toEqual(["older", "old", "edge"]);
  });
});

describe("cookedLine", () => {
  it.each([
    [{ count: 1, lastAt: daysAgo(0) }, "Faite 1 fois · la dernière aujourd'hui"],
    [{ count: 2, lastAt: daysAgo(1) }, "Faite 2 fois · la dernière hier"],
    [{ count: 3, lastAt: daysAgo(5) }, "Faite 3 fois · la dernière il y a 5 jours"],
    [{ count: 3, lastAt: daysAgo(21) }, "Faite 3 fois · la dernière il y a 3 semaines"],
    [{ count: 4, lastAt: daysAgo(65) }, "Faite 4 fois · la dernière il y a 2 mois"],
    [{ count: 9, lastAt: daysAgo(500) }, "Faite 9 fois · la dernière il y a plus d'un an"],
  ])("%o", (summary, expected) => {
    expect(cookedLine(summary, NOW)).toBe(expected);
  });

  it("says nothing for a recipe never cooked", () => {
    expect(cookedLine(undefined, NOW)).toBeNull();
    expect(cookedLine({ count: 0, lastAt: null }, NOW)).toBeNull();
  });
});

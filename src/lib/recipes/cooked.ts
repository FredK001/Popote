import { format, t } from "@/messages";

/** How long without cooking a recipe before it counts as "pas faite depuis longtemps". */
export const LONG_AGO_DAYS = 90;
const DAY = 86_400_000;

export type CookSummary = { count: number; lastAt: string | null };

/** The user's own "Je l'ai faite !" rows → count and last date per recipe. */
export function summarizeCooks(rows: Array<{ recipe_id: string; created_at: string }>): Map<string, CookSummary> {
  const byRecipe = new Map<string, CookSummary>();
  for (const row of rows) {
    const current = byRecipe.get(row.recipe_id) ?? { count: 0, lastAt: null };
    current.count += 1;
    if (!current.lastAt || row.created_at > current.lastAt) current.lastAt = row.created_at;
    byRecipe.set(row.recipe_id, current);
  }
  return byRecipe;
}

/** Recipes already cooked, but not for LONG_AGO_DAYS: the oldest first, to bring them back. */
export function cookedLongAgo<T extends { lastCookedAt: string | null }>(items: T[], now = Date.now()): T[] {
  return items
    .filter((i) => i.lastCookedAt && now - new Date(i.lastCookedAt).getTime() >= LONG_AGO_DAYS * DAY)
    .sort((a, b) => a.lastCookedAt!.localeCompare(b.lastCookedAt!));
}

/** "Faite 3 fois · la dernière il y a 2 mois". Null when never cooked. */
export function cookedLine(summary: CookSummary | undefined, now = Date.now()): string | null {
  if (!summary || summary.count === 0 || !summary.lastAt) return null;
  const times = summary.count === 1 ? t.cookedCount.once : format(t.cookedCount.times, { n: summary.count });
  return `${times} · ${format(t.cookedCount.last, { when: sinceDays(summary.lastAt, now) })}`;
}

/** "aujourd'hui", "hier", "il y a 5 jours", "il y a 3 semaines", "il y a 2 mois", "il y a plus d'un an". */
function sinceDays(iso: string, now: number): string {
  const days = Math.max(0, Math.floor((now - new Date(iso).getTime()) / DAY));
  if (days === 0) return t.cookedCount.today;
  if (days === 1) return t.cookedCount.yesterday;
  if (days < 14) return format(t.cookedCount.days, { n: days });
  if (days < 60) return format(t.cookedCount.weeks, { n: Math.round(days / 7) });
  if (days < 365) return format(t.cookedCount.months, { n: Math.round(days / 30) });
  return t.cookedCount.overAYear;
}

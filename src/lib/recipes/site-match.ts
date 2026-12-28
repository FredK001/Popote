import type { RecipeDraft } from "@/lib/ai/schema";
import { timerIn } from "./caption";

/**
 * Finds, on the author's own website, the recipe a social post only half gives (its
 * ingredients but not its method). Pure logic; fetching is in `source-site.ts`.
 */
export type RecipeSite = {
  /** The post is by this brand, or names it as the place where the recipe is. */
  mention: RegExp;
  sitemap: string;
  /** Recipe pages in the sitemap; the first group is the slug, without its identifier. */
  recipeUrl: RegExp;
};

/** Sites that list their recipes in a public sitemap and describe them with schema.org/Recipe. */
export const RECIPE_SITES: RecipeSite[] = [
  {
    mention: /(?<!\p{L})jow(?!\p{L})/iu,
    sitemap: "https://jow.fr/sitemap.xml",
    recipeUrl: /^https:\/\/jow\.fr\/recipes\/([a-z0-9-]+)-[a-z0-9]{16,24}$/,
  },
];

export const siteFor = (text: string): RecipeSite | null => RECIPE_SITES.find((s) => s.mention.test(text)) ?? null;

export type SiteRecipe = { url: string; slug: string };

export function recipesInSitemap(xml: string, site: RecipeSite): SiteRecipe[] {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].flatMap(([, url]) => {
    const slug = url.match(site.recipeUrl)?.[1];
    return slug ? [{ url, slug }] : [];
  });
}

const EMPTY = new Set(
  "de du des la le les au aux et en un une avec sans sur pour ou dan mon ma no notre vo votre maison express facile rapide recette bien frai fraiche petit petite grand gro grosse demi par façon facon tranche".split(" "),
);

/** Significant words, without accents nor plural marks. */
export function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/œ/g, "oe")
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .split(/[^a-z0-9]+/)
      .map((w) => w.replace(/[sx]$/, ""))
      .filter((w) => w.length > 2 && !/^\d+$/.test(w) && !EMPTY.has(w)),
  );
}

/** The recipes whose name best fits the post, best first. Their ingredients are checked afterwards. */
export function candidates(recipes: SiteRecipe[], caption: string, draft: RecipeDraft, max = 6): SiteRecipe[] {
  const title = words(`${draft.title.value ?? ""} ${draft.description ?? ""}`);
  const all = new Set([...title, ...words(caption)]);
  return recipes
    .map((recipe) => {
      const slug = [...words(recipe.slug.replace(/-/g, " "))];
      const known = slug.filter((w) => all.has(w)).length;
      const named = slug.filter((w) => title.has(w)).length;
      return { recipe, share: slug.length ? known / slug.length : 0, score: slug.length ? (known / slug.length) * 2 + known * 0.5 + named * 0.5 : 0 };
    })
    .filter((c) => c.share >= 0.6)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((c) => c.recipe);
}

/** Cupboard basics that sites list and posts leave out (or the other way round). */
const BASIC = new Set(["sel", "poivre", "huile", "olive", "eau", "beurre", "sucre"]);

/** How much two ingredient lists agree, from 0 to 1 (basics aside). */
export function sameIngredients(a: RecipeDraft, b: RecipeDraft): number {
  const lists = [a, b].map((d) => d.ingredients.map((i) => words(i.name)).filter((w) => [...w].some((x) => !BASIC.has(x))));
  const share = (from: Set<string>[], to: Set<string>[]) =>
    from.length ? from.filter((i) => to.some((j) => [...i].some((w) => !BASIC.has(w) && j.has(w)))).length / from.length : 0;
  const [x, y] = [share(lists[0], lists[1]), share(lists[1], lists[0])];
  return x + y ? (2 * x * y) / (x + y) : 0;
}

/** The method found on the author's site. */
export type SiteSteps = {
  title: string;
  url: string;
  host: string;
  steps: RecipeDraft["steps"];
  prep_minutes: number | null;
  cook_minutes: number | null;
};

/** Same recipe: its method is used as it is. Below, it is only proposed. */
export const SAME_RECIPE = 0.95;
export const CLOSE_RECIPE = 0.7;

export function siteSteps(recipe: RecipeDraft, url: string): SiteSteps {
  return {
    title: recipe.title.value ?? "",
    url,
    host: new URL(url).hostname.replace(/^www\./, ""),
    steps: recipe.steps.map((s) => ({ ...s, timer_minutes: s.timer_minutes ?? timerIn(s.text) })),
    prep_minutes: recipe.prep_minutes.value,
    cook_minutes: recipe.cook_minutes.value,
  };
}

/** The post's own ingredients and servings, with the method (and missing times) of the site. */
export function withSteps(draft: RecipeDraft, found: SiteSteps, sameRecipe: boolean): RecipeDraft {
  const time = (own: RecipeDraft["prep_minutes"], theirs: number | null) => (own.value == null && theirs != null ? { ...own, value: theirs } : own);
  return {
    ...draft,
    title: sameRecipe && found.title ? { value: found.title, confidence: "high", alternatives: [] } : draft.title,
    prep_minutes: time(draft.prep_minutes, found.prep_minutes),
    cook_minutes: time(draft.cook_minutes, found.cook_minutes),
    steps: found.steps,
    problem: "none",
  };
}

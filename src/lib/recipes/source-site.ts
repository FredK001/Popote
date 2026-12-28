import "server-only";
import type { RecipeDraft } from "@/lib/ai/schema";
import { fetchPage, fetchXml } from "@/lib/fetch-page";
import { findRecipeNode, recipeFromJsonLd } from "./jsonld";
import { CLOSE_RECIPE, candidates, recipesInSitemap, SAME_RECIPE, sameIngredients, siteFor, siteSteps, type RecipeSite, type SiteRecipe, type SiteSteps } from "./site-match";

const DAY = 24 * 3600 * 1000;
const sitemaps = new Map<string, { at: number; recipes: Promise<SiteRecipe[]> }>();

/** The site's recipe list, read once a day at most. */
function recipesOf(site: RecipeSite): Promise<SiteRecipe[]> {
  const known = sitemaps.get(site.sitemap);
  if (known && Date.now() - known.at < DAY) return known.recipes;
  const recipes = fetchXml(site.sitemap).then((xml) => recipesInSitemap(xml, site));
  sitemaps.set(site.sitemap, { at: Date.now(), recipes });
  // A failed read is tried again next time.
  recipes.catch(() => sitemaps.delete(site.sitemap));
  return recipes;
}

/**
 * Looks for the method of a recipe on its author's site. `same` when the ingredients say it
 * is the same recipe, otherwise a close one to propose. Null when nothing fits or on any failure.
 */
export async function findSteps(caption: string, author: string | null, draft: RecipeDraft): Promise<{ found: SiteSteps; same: boolean } | null> {
  const site = siteFor(`${author ?? ""} ${caption}`);
  if (!site) return null;
  try {
    const pages = await Promise.all(
      candidates(await recipesOf(site), caption, draft).map(async ({ url }) => {
        const page = await fetchPage(url).catch(() => null);
        const node = page && findRecipeNode(page.html);
        const recipe = node ? recipeFromJsonLd(node) : null;
        return recipe ? { url, recipe, score: sameIngredients(draft, recipe) } : null;
      }),
    );
    const best = pages.filter((p) => p != null).sort((a, b) => b.score - a.score)[0];
    if (!best || best.score < CLOSE_RECIPE) return null;
    return { found: siteSteps(best.recipe, best.url), same: best.score >= SAME_RECIPE };
  } catch {
    return null;
  }
}

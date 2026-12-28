import { describe, expect, it } from "vitest";
import { recipeFromCaption } from "@/lib/recipes/caption";
import { recipeFromJsonLd } from "@/lib/recipes/jsonld";
import { screenText, stepsFromScreenText } from "@/lib/recipes/screenshot-text";
import { candidates, CLOSE_RECIPE, RECIPE_SITES, recipesInSitemap, SAME_RECIPE, sameIngredients, siteFor, siteSteps, withSteps } from "@/lib/recipes/site-match";

const url = (slug: string) => `https://jow.fr/recipes/${slug}-98ff10fu1jj47hqp0s18`;
const SITEMAP = `<urlset>${["tiramisu", "truffes-au-tiramisu", "gratin-de-courgette-feta-et-jambon", "pain-a-l-ail"].map((s) => `<url><loc>${url(s)}</loc></url>`).join("")}<url><loc>https://jow.fr/contact</loc></url></urlset>`;
const site = (name: string, ingredients: string[]) =>
  recipeFromJsonLd({ "@type": "Recipe", name, cookTime: "PT35M", recipeIngredient: ingredients, recipeInstructions: [{ "@type": "HowToStep", text: "Mélangez.*\n*Consultez nos tips pour cette étape" }, { "@type": "HowToStep", text: "Enfournez 35 minutes à 200°C." }] })!;

// Real public captions (2026), shortened.
const TRUFFES = recipeFromCaption("Le dessert de Noël qui détrône (presque) la bûche\nRecette dispo Jow : truffes tiramisu !\nIngrédients pour 10 truffes :\n200g de biscuit boudoirs\n80g de mascarpone\n1 càs de sucre glace\n10g de café\n60g de cacao en poudre")!;
const GRATIN = recipeFromCaption("Gratin de courgette, jambon & fromage\nIngrédients pour 2 personnes :\n- 1 courgette\n- 4 tranches de jambon blanc\n- 75g de comté râpé\n- 1 càs de chapelure")!;

describe("steps from the author's site", () => {
  it("only looks at sites the post is about", () => {
    expect(siteFor("jow_fr Ce gratin")).toBe(RECIPE_SITES[0]);
    expect(siteFor("lesdubuissonencuisine Ce gratin de jowls")).toBeNull();
  });

  it("finds the recipe by its name", () => {
    const list = recipesInSitemap(SITEMAP, RECIPE_SITES[0]);
    expect(list).toHaveLength(4);
    expect(candidates(list, "truffes tiramisu", TRUFFES)[0].slug).toBe("truffes-au-tiramisu");
  });

  it("tells the same recipe from a close one and from another", () => {
    const same = site("Truffes au tiramisu", ["100 g Biscuit à la cuillère", "80 g Mascarpone", "1 càs Sucre glace", "10 g Café", "60 g Cacao (en poudre)"]);
    expect(sameIngredients(TRUFFES, same)).toBeGreaterThanOrEqual(SAME_RECIPE);
    const close = sameIngredients(GRATIN, site("Gratin", ["400 g Courgette", "1 càs Chapelure", "4 tran. Jambon blanc", "80 g Feta", "40 g Comté (râpé)"]));
    expect(close).toBeGreaterThanOrEqual(CLOSE_RECIPE);
    expect(close).toBeLessThan(SAME_RECIPE);
    expect(sameIngredients(GRATIN, site("Pain à l'ail", ["1 Demi-baguette", "2 gou. Ail"]))).toBe(0);
  });

  it("keeps the post's ingredients and takes the site's method and missing times", () => {
    const draft = withSteps(GRATIN, siteSteps(site("Gratin feta", ["400 g Courgette", "80 g Feta"]), url("gratin")), false);
    expect(draft.problem).toBe("none");
    expect(draft.title.value).toBe("Gratin de courgette, jambon & fromage");
    expect(draft.ingredients).toEqual(GRATIN.ingredients);
    expect(draft.cook_minutes.value).toBe(35);
    expect(draft.steps).toEqual([{ text: "Mélangez.", timer_minutes: null }, { text: "Enfournez 35 minutes à 200°C.", timer_minutes: 35 }]);
  });
});

describe("steps from screenshots", () => {
  const line = (text: string, confidence = 90) => ({ text, confidence });

  it("leaves out buttons, decoration and unsure lines", () => {
    expect(screenText([[line("Reels"), line("12:41"), line("Couvre les filets de sel."), line("J’aime"), line("| ~ e"), line("‘. Rince | la viande."), line("xqz vbn", 20), line("@auteur")]])).toBe("Couvre les filets de sel.\nRince la viande.");
  });

  it("joins cut lines and follows the numbers", () => {
    expect(stepsFromScreenText("Préparation\n1. Couvre les filets\nde gros sel. Attends\n2. Rince et sèche\n3) Enrobe d'épices")).toEqual(["Couvre les filets de gros sel. Attends", "Rince et sèche", "Enrobe d'épices"]);
  });

  it("starts a step after a full stop without numbers, and drops repeats", () => {
    expect(stepsFromScreenText("Couvre les filets de\ngros sel.\nRince la viande.\nRince la viande.")).toEqual(["Couvre les filets de gros sel.", "Rince la viande."]);
  });

  it("leaves out the ingredient list", () => {
    expect(stepsFromScreenText("Ingrédients\n2 filets mignons\n1 kg de gros sel\nCouvre les filets de sel pendant 12 h.")).toEqual(["Couvre les filets de sel pendant 12 h."]);
    expect(stepsFromScreenText("Ingrédients\n2 filets\n1 kg de sel")).toEqual([]);
  });
});

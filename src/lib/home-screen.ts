import { createHash, timingSafeEqual } from "node:crypto";
import type { Ingredient, Recipe, Step } from "@/lib/recipes/types";

/** Read-only view of one notebook for the family's wall screen (see src/app/api/maison/route.ts). */
export type HomeRecipeCard = {
  id: string;
  title: string;
  photo: string | null;
  minutes: number | null;
  category: string | null;
  favorite: boolean;
  from: string | null;
};

export type HomeRecipe = {
  id: string;
  title: string;
  photo: string | null;
  servings: number;
  prep: number | null;
  cook: number | null;
  ingredients: { name: string; quantity: number | null; unit: string | null }[];
  steps: { text: string; timer: number | null }[];
};

const MIN_TOKEN_LENGTH = 32;
const digest = (value: string) => createHash("sha256").update(value).digest();

/** Constant-time check of "Authorization: Bearer <token>". A missing or short expected token closes the door. */
export function isHomeScreen(authorization: string | null, expected: string | undefined): boolean {
  if (!expected || expected.length < MIN_TOKEN_LENGTH) return false;
  const given = /^Bearer (\S+)$/.exec(authorization ?? "")?.[1];
  return given !== undefined && timingSafeEqual(digest(given), digest(expected));
}

/**
 * Photo through Next's optimizer: the screen is an iPad on iOS 12, which cannot read WebP,
 * and the optimizer falls back to JPEG for browsers that do not ask for WebP.
 */
export function homePhotoUrl(site: string, fileUrl: string | null, width: 384 | 1080): string | null {
  return fileUrl ? `${site.replace(/\/$/, "")}/_next/image?url=${encodeURIComponent(fileUrl)}&w=${width}&q=75` : null;
}

type RecipeRow = Pick<Recipe, "id" | "title" | "servings" | "prep_minutes" | "cook_minutes"> & {
  recipe_ingredients: Pick<Ingredient, "id" | "position" | "quantity" | "unit" | "name">[];
  recipe_steps: Pick<Step, "position" | "text" | "timer_seconds">[];
};

/** The recipe as the owner cooks it: their own quantities ("ma version") replace the original ones. */
export function toHomeRecipe(row: RecipeRow, overrides: Record<string, number>, photo: string | null): HomeRecipe {
  return {
    id: row.id,
    title: row.title,
    photo,
    servings: row.servings,
    prep: row.prep_minutes,
    cook: row.cook_minutes,
    ingredients: [...row.recipe_ingredients]
      .sort((a, b) => a.position - b.position)
      .map((i) => {
        const quantity = overrides[i.id] ?? i.quantity;
        return { name: i.name, quantity: quantity == null ? null : Number(quantity), unit: i.unit };
      }),
    steps: [...row.recipe_steps]
      .sort((a, b) => a.position - b.position)
      .map((s) => ({ text: s.text, timer: s.timer_seconds })),
  };
}

import type { NextRequest } from "next/server";
import { z } from "zod";
import { categoryLabel } from "@/lib/categories";
import { homePhotoUrl, isHomeScreen, toHomeRecipe, type HomeRecipeCard } from "@/lib/home-screen";
import type { Category, Ingredient, Recipe, Step } from "@/lib/recipes/types";
import { totalMinutes } from "@/lib/recipes/types";
import { publicFileUrl } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The owner's notebook for the screen in their kitchen: GET lists it, GET ?id= returns one recipe.
 * Read only, one fixed user (HOME_SCREEN_USER_ID), behind HOME_SCREEN_TOKEN. Without both, the route is a 404.
 * The admin client bypasses RLS: every query below must stay filtered on that user's notebook entries.
 */
export const dynamic = "force-dynamic";

// The screen is served by another origin. No cookie is read here, the token is the only key.
const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization",
  "Access-Control-Max-Age": "86400",
  "Cache-Control": "no-store",
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: HEADERS });

export function OPTIONS() {
  return new Response(null, { status: 204, headers: HEADERS });
}

type CardRow = {
  favorite_at: string | null;
  sender: { first_name: string } | null;
  category: Category | null;
  recipe: Pick<Recipe, "id" | "title" | "photo_path" | "prep_minutes" | "cook_minutes"> | null;
};
type SheetRow = {
  quantity_overrides: Record<string, number> | null;
  recipe: (Recipe & { recipe_ingredients: Ingredient[]; recipe_steps: Step[] }) | null;
};

export async function GET(request: NextRequest) {
  const userId = process.env.HOME_SCREEN_USER_ID;
  if (!process.env.HOME_SCREEN_TOKEN || !userId) return reply({ error: "not_found" }, 404);
  if (!isHomeScreen(request.headers.get("authorization"), process.env.HOME_SCREEN_TOKEN)) {
    return reply({ error: "unauthorized" }, 401);
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? request.nextUrl.origin;
  const entries = createAdminClient().from("notebook_entries");
  const id = request.nextUrl.searchParams.get("id");

  if (id !== null) {
    if (!z.uuid().safeParse(id).success) return reply({ error: "not_found" }, 404);
    const { data, error } = await entries
      .select(
        "quantity_overrides, recipe:recipes(id, title, photo_path, servings, prep_minutes, cook_minutes, recipe_ingredients(id, position, quantity, unit, name), recipe_steps(position, text, timer_seconds))",
      )
      .eq("user_id", userId)
      .eq("recipe_id", id)
      .maybeSingle<SheetRow>();
    if (error) return reply({ error: "unavailable" }, 502);
    if (!data?.recipe) return reply({ error: "not_found" }, 404);
    const photo = homePhotoUrl(site, publicFileUrl("recipe-photos", data.recipe.photo_path), 1080);
    return reply(toHomeRecipe(data.recipe, data.quantity_overrides ?? {}, photo));
  }

  const { data, error } = await entries
    .select(
      "favorite_at, sender:profiles!notebook_entries_received_from_fkey(first_name), category:categories(id, user_id, default_key, name, color_token, icon_key, position), recipe:recipes(id, title, photo_path, prep_minutes, cook_minutes)",
    )
    .eq("user_id", userId)
    .order("added_at", { ascending: false })
    .returns<CardRow[]>();
  if (error) return reply({ error: "unavailable" }, 502);

  const recipes: HomeRecipeCard[] = [];
  for (const { recipe, category, favorite_at, sender } of data ?? []) {
    if (!recipe) continue;
    recipes.push({
      id: recipe.id,
      title: recipe.title,
      photo: homePhotoUrl(site, publicFileUrl("recipe-photos", recipe.photo_path), 384),
      minutes: totalMinutes(recipe),
      category: category ? categoryLabel(category) : null,
      favorite: favorite_at !== null,
      from: sender?.first_name ?? null,
    });
  }
  return reply({ recipes });
}

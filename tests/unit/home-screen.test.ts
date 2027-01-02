import { afterEach, describe, expect, it, vi } from "vitest";
import { homePhotoUrl, isHomeScreen, toHomeRecipe } from "@/lib/home-screen";

vi.mock("server-only", () => ({}));

const TOKEN = "a".repeat(40);

describe("isHomeScreen", () => {
  it("accepts only the exact token", () => {
    expect(isHomeScreen(`Bearer ${TOKEN}`, TOKEN)).toBe(true);
    for (const header of [null, "", TOKEN, "Bearer ", `Bearer ${TOKEN}b`, `Basic ${TOKEN}`]) {
      expect(isHomeScreen(header, TOKEN)).toBe(false);
    }
  });
  it("stays closed when the server has no token, or a weak one", () => {
    expect(isHomeScreen("Bearer ", undefined)).toBe(false);
    expect(isHomeScreen("Bearer court", "court")).toBe(false);
  });
});

it("serves photos through the optimizer, for a browser without WebP", () => {
  expect(homePhotoUrl("https://p.example/", "https://s.example/a b.webp", 384)).toBe(
    "https://p.example/_next/image?url=https%3A%2F%2Fs.example%2Fa%20b.webp&w=384&q=75",
  );
  expect(homePhotoUrl("https://p.example", null, 384)).toBeNull();
});

it("orders the recipe and uses the owner's own quantities", () => {
  const recipe = toHomeRecipe(
    {
      id: "r", title: "Crêpes", servings: 4, prep_minutes: 10, cook_minutes: null,
      recipe_ingredients: [
        { id: "b", position: 1, quantity: 3, unit: null, name: "Œufs" },
        { id: "a", position: 0, quantity: 250, unit: "g", name: "Farine" },
        { id: "c", position: 2, quantity: null, unit: null, name: "Sel" },
      ],
      recipe_steps: [
        { position: 1, text: "Cuis.", timer_seconds: 120 },
        { position: 0, text: "Mélange.", timer_seconds: null },
      ],
    },
    { a: 300 },
    null,
  );
  expect(recipe.ingredients).toEqual([
    { name: "Farine", quantity: 300, unit: "g" },
    { name: "Œufs", quantity: 3, unit: null },
    { name: "Sel", quantity: null, unit: null },
  ]);
  expect(recipe.steps).toEqual([{ text: "Mélange.", timer: null }, { text: "Cuis.", timer: 120 }]);
});

describe("GET /api/maison", () => {
  afterEach(() => vi.unstubAllEnvs());
  const call = async (headers: Record<string, string> = {}) => {
    const [{ GET }, { NextRequest }] = await Promise.all([import("@/app/api/maison/route"), import("next/server")]);
    return GET(new NextRequest("https://p.example/api/maison", { headers }));
  };
  it("does not exist until it is configured", async () => {
    vi.stubEnv("HOME_SCREEN_TOKEN", "");
    vi.stubEnv("HOME_SCREEN_USER_ID", "");
    expect((await call()).status).toBe(404);
  });
  it("refuses a missing or wrong token before reading anything", async () => {
    vi.stubEnv("HOME_SCREEN_TOKEN", TOKEN);
    vi.stubEnv("HOME_SCREEN_USER_ID", "u");
    expect((await call()).status).toBe(401);
    expect((await call({ authorization: "Bearer nope" })).status).toBe(401);
  });
});

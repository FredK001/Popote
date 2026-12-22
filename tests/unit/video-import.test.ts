import { describe, expect, it } from "vitest";
import { recipeFromCaption } from "@/lib/recipes/caption";
import { tiktokCanonical, tiktokCaption, tiktokVideoUrl } from "@/lib/recipes/tiktok";
import { youtubeApiUrl, youtubeCaption, youtubeVideoId } from "@/lib/recipes/youtube";

// Real public TikTok captions (December 2026), as the page gives them: line breaks
// flattened into runs of spaces.
const CREPES_DESC =
  "ᑕᖇᕮ̂ᑭᕮS 🥞  Les meilleurs crêpes du monde 👀🤭 Ingrédients : 250g de farine 3 oeufs 500 ml de lait 60g de sucre 80g de beurre Sucre vanillé  une pincée de sel Dans un bol, mélanger la farine, le sucre et le sel avec un fouet. Ajouter les oeufs et le beurre fondu. Versez le lait progressivement pour éviter les grumeaux et fouetter vivement. Ajouter l’arôme de votre choix et laisser reposer 30 minutes. Faire cuire les crêpes dans une poêle anti adhésif. • • • • • • • • • • • • #pourtoi #crêpes #pancake #fyp  #recettefacile #recette #chandeleur  #crepes  #brunch ";
const TIEB_DESC =
  "TIEBOU YAPP (Riz à la viande)  Hello, j’espère que vous allez bien 🫶🏾 Je vous présente mon plat favori de la cuisine sénégalaise 😍😋 *L’étape de la pré cuisson du riz sera postée en story   Ingrédients : 1 Kg de riz cassé 1 fois 🍚  1,5 L d’eau 💧  1 Kg de gigot d’agneau 🥩  1 CàS de concentré de tomates 🍅  La moitié d’un Chou 🥬  4 Carottes 🥕  1 Aubergine 🍆  Feuilles de laurier 🍂  1 oignon émincé 🧅  De l’huile 🧴 Demi poivron vert, jaune et rouge  Une bonne poignée de persil  Paprika fumé  1. Pour réaliser ce Tieb, commencez par préparer votre Nokoss en mixant tous les ingrédients puis réservez  2. Faites chauffer de l’huile dans une grande casserole. Une fois l’huile bien chaude, ajoutez la viande, du sel, du poivre et mélangez  3. Laissez dorer la viande 10 minutes à feu vif puis ajoutez une CàS de tomate concentrée et laissez mijoter 10 minutes 4. Ajoutez 1,5 L d’eau, les feuilles de laurier. Laissez mijoter 25 minutes  #tieb #thieb #rizalaviande ";
const COMMENTS_DESC =
  "Une Recette avec les restes de mon frigo !! 🤤🥔 Les ingrédients pour refaire la recette sont dispo en commentaire ! 👇 #recette #recetterapide #recettefacile #cuisine #tiktokfood #food #gnocchi ";

const tiktokPage = (desc: string) =>
  `<html><head></head><body><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({
    __DEFAULT_SCOPE__: {
      "webapp.app-context": {},
      "webapp.video-detail": {
        itemInfo: { itemStruct: { id: "7344384793259396384", desc, author: { uniqueId: "foodblog.fr" }, video: { cover: "https://p16-sign.tiktokcdn.com/obj/cover.jpeg", originCover: "https://p16-sign.tiktokcdn.com/obj/origin.jpeg" } } },
      },
    },
  })}</script></body></html>`;

describe("tiktokVideoUrl", () => {
  it.each([
    ["https://www.tiktok.com/@foodblog.fr/video/7344384793259396384?lang=fr&is_from_webapp=1", "https://www.tiktok.com/@foodblog.fr/video/7344384793259396384"],
    ["https://m.tiktok.com/@tay_liicious/video/7303872668221082913/", "https://www.tiktok.com/@tay_liicious/video/7303872668221082913"],
    ["https://vm.tiktok.com/ZMabc123/", "https://vm.tiktok.com/ZMabc123/"],
    ["https://www.tiktok.com/t/ZTabc123/", "https://www.tiktok.com/t/ZTabc123/"],
  ])("%s", (raw, expected) => {
    expect(tiktokVideoUrl(raw)).toBe(expected);
  });

  it.each(["https://www.tiktok.com/@foodblog.fr", "https://www.tiktok.com.evil.com/@a/video/7344384793259396384", "https://evil.com/@a/video/7344384793259396384"])(
    "not a video: %s",
    (raw) => {
      expect(tiktokVideoUrl(raw)).toBeNull();
    },
  );

  it("keeps only a real video after a short link's redirect", () => {
    expect(tiktokCanonical("https://www.tiktok.com/@foodblog.fr/video/7344384793259396384?_r=1")).toBe("https://www.tiktok.com/@foodblog.fr/video/7344384793259396384");
    expect(tiktokCanonical("https://www.tiktok.com/login")).toBeNull();
    expect(tiktokCanonical("https://vm.tiktok.com/ZMabc123/")).toBeNull();
  });
});

describe("tiktokCaption", () => {
  it("reads the caption, author and cover from the rehydration data, line breaks restored", () => {
    const post = tiktokCaption(tiktokPage(CREPES_DESC))!;
    expect(post.author).toBe("foodblog.fr");
    expect(post.imageUrl).toBe("https://p16-sign.tiktokcdn.com/obj/origin.jpeg");
    expect(post.caption.split("\n").slice(0, 4)).toEqual([
      "ᑕᖇᕮ̂ᑭᕮS 🥞",
      "Les meilleurs crêpes du monde 👀🤭",
      "Ingrédients : 250g de farine 3 oeufs 500 ml de lait 60g de sucre 80g de beurre Sucre vanillé",
      expect.stringMatching(/^une pincée de sel Dans un bol/),
    ]);
  });

  it("returns null without video data (login wall, removed video)", () => {
    expect(tiktokCaption("<html><body>Log in</body></html>")).toBeNull();
    expect(tiktokCaption(tiktokPage(""))).toBeNull();
  });
});

describe("youtubeVideoId", () => {
  it.each([
    ["https://www.youtube.com/shorts/mqz7sepdb8Q", "mqz7sepdb8Q"],
    ["https://youtube.com/shorts/qG-2z4fcMr8?si=abc", "qG-2z4fcMr8"],
    ["https://www.youtube.com/watch?v=CKN4CLMFUsI&t=10s", "CKN4CLMFUsI"],
    ["https://m.youtube.com/watch?v=CKN4CLMFUsI", "CKN4CLMFUsI"],
    ["https://youtu.be/CKN4CLMFUsI?si=x", "CKN4CLMFUsI"],
  ])("%s", (raw, expected) => {
    expect(youtubeVideoId(raw)).toBe(expected);
  });

  it.each(["https://www.youtube.com/@ChefClick/shorts", "https://www.youtube.com/watch?v=bad", "https://youtube.com.evil.com/shorts/mqz7sepdb8Q"])("not a video: %s", (raw) => {
    expect(youtubeVideoId(raw)).toBeNull();
  });

  it("builds the API call with the key escaped", () => {
    expect(youtubeApiUrl("mqz7sepdb8Q", "a b")).toBe("https://www.googleapis.com/youtube/v3/videos?part=snippet&id=mqz7sepdb8Q&key=a%20b");
  });
});

describe("youtubeCaption", () => {
  // Shape of a YouTube Data API v3 videos.list answer (part=snippet). Description written for the test.
  const answer = {
    items: [
      {
        snippet: {
          title: "Cookies 🍪🍫 - Recette facile et rapide",
          channelTitle: "Les Casseroles",
          description:
            "Des cookies incroyables et faits en un rien de temps.\n\nIngrédients :\n125g de beurre mou\n70g de sucre roux\n1 oeuf\n200g de farine\n100g de pépites de chocolat\n\nPréparation :\nMélange le beurre et le sucre, ajoute l'oeuf puis la farine et les pépites.\nForme des boules et enfourne 10 min à 180°C.\n\n#cookies #shorts",
          thumbnails: { high: { url: "https://i.ytimg.com/vi/qG-2z4fcMr8/hqdefault.jpg" }, maxres: { url: "https://i.ytimg.com/vi/qG-2z4fcMr8/maxresdefault.jpg" } },
        },
      },
    ],
  };

  it("puts the title first, then the description", () => {
    const post = youtubeCaption(answer)!;
    expect(post.author).toBe("Les Casseroles");
    expect(post.imageUrl).toBe("https://i.ytimg.com/vi/qG-2z4fcMr8/maxresdefault.jpg");
    const d = recipeFromCaption(post.caption)!;
    expect(d.title.value).toBe("Cookies");
    expect(d.ingredients).toHaveLength(5);
    expect(d.steps.at(-1)).toEqual({ text: "Forme des boules et enfourne 10 min à 180°C.", timer_minutes: 10 });
  });

  it("returns null for a removed or private video", () => {
    expect(youtubeCaption({ items: [] })).toBeNull();
    expect(youtubeCaption(null)).toBeNull();
  });
});

describe("recipeFromCaption on flattened TikTok captions", () => {
  it("reads the crêpes: decorative title skipped, flat ingredient list split, prose method", () => {
    const d = recipeFromCaption(tiktokCaption(tiktokPage(CREPES_DESC))!.caption)!;
    expect(d.title.value).toBe("Les meilleurs crêpes du monde");
    expect(d.ingredients.map((i) => [i.quantity, i.unit, i.name])).toEqual([
      [250, "g", "farine"],
      [3, null, "oeufs"],
      [500, "ml", "lait"],
      [60, "g", "sucre"],
      [80, "g", "beurre"],
      [null, null, "Sucre vanillé"],
      [null, null, "une pincée de sel"],
    ]);
    expect(d.steps.map((s) => s.text)).toEqual([
      "Dans un bol, mélanger la farine, le sucre et le sel avec un fouet.",
      "Ajouter les oeufs et le beurre fondu.",
      "Versez le lait progressivement pour éviter les grumeaux et fouetter vivement.",
      "Ajouter l’arôme de votre choix et laisser reposer 30 minutes.",
      "Faire cuire les crêpes dans une poêle anti adhésif.",
    ]);
    expect(d.steps[3].timer_minutes).toBe(30);
  });

  it("reads the tieb: one ingredient per restored line, inline numbered steps", () => {
    const d = recipeFromCaption(tiktokCaption(tiktokPage(TIEB_DESC))!.caption)!;
    expect(d.title.value).toBe("TIEBOU YAPP (Riz à la viande)");
    const names = d.ingredients.map((i) => i.name);
    expect(names).toContain("riz cassé 1 fois");
    expect(names).toContain("Demi poivron vert, jaune et rouge");
    expect(names).toContain("Paprika fumé");
    expect(d.ingredients.find((i) => i.name === "eau")).toMatchObject({ quantity: 1.5, unit: "l" });
    expect(d.steps[0].text).toBe("Pour réaliser ce Tieb, commencez par préparer votre Nokoss en mixant tous les ingrédients puis réservez.");
    expect(d.steps.map((s) => s.text)).toContain("Laissez mijoter 25 minutes.");
    expect(d.steps.find((s) => s.text === "Laissez mijoter 25 minutes.")?.timer_minutes).toBe(25);
    expect(JSON.stringify(d)).not.toMatch(/#|\p{Extended_Pictographic}/u);
  });

  it("refuses a caption that sends to the comments", () => {
    expect(recipeFromCaption(tiktokCaption(tiktokPage(COMMENTS_DESC))!.caption)).toBeNull();
  });
});

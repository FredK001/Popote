import { describe, expect, it } from "vitest";
import { recipeFromCaption } from "@/lib/recipes/caption";
import { instagramCaption, instagramPostUrl, isInstagramPhotoPost } from "@/lib/recipes/instagram";
import { sharedLink } from "@/lib/recipes/shared-link";
import manifest from "@/app/manifest";

// A real public Reel caption (December 2026), author renamed. Ingredients sit on one
// line after each heading, quantities are glued ("320g", "1cc"), the method is prose.
const MILLE_CREPES = `Gâteau milles crêpes 🥞 + recette de pâte à tartiner façon snickers 🍫 🥜 !

Pour 8 parts :
La pâte à crêpes : 320g de farine, 3 œufs, 1cc de vanille en poudre, environ 500ml de lait (ici d’avoine)

La pâte à tartiner facon snickers : 250g de cacahuètes non salées (au four à 180•c pendant 10min, puis mixées au blender grandes lames jusqu’à obtenir une purée de cacahuètes), 1 tablette de chocolat noir pâtissier

La crème fouettée : 250ml de crème entière 30% froide, 2cs de pâte à tartiner choco cacahuètes, 3cs de sucre glace (à adapter selon vos goûts + ou - sucré)

L’assemblage : on assemble crêpe / pâte à tartiner, on termine par une crêpe nature et on recouvre le tout de crème fouettée. 30min au frigo avant de découper et de servir.

#millescrepes #millecrepecake #pateatartiner #crêpes #chandeleur`;

// A real public Reel with no recipe at all (an ad pointing to a link in bio).
const NO_RECIPE = `🥑 ¡Transforma tu vida con la Guía Definitiva Keto! 🥑 ¿Cansado de las restricciones alimenticias? ¡Dile adiós a las dietas aburridas y hola a la #DietaKeto! 🔗 Visita el link en nuestro perfil y comienza tu vida más saludable y feliz.  #KetoLife #TransformaTuCuerpo`;

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/\n/g, "&#x0a;").replace(/[^\x00-\x7f]/gu, (c) => `&#x${c.codePointAt(0)!.toString(16)};`);
const page = (caption: string) => `<!DOCTYPE html><html><head>
<meta property="og:title" content="${escape(`Auteur on Instagram: "${caption.slice(0, 80)}"`)}" />
<meta property="og:image" content="https://scontent-cdg4-2.cdninstagram.com/v/t51/1_n.jpg?stp=dst-jpg&amp;_nc_cat=106" />
<meta property="og:description" content="${escape(`1,828 likes, 78 comments - auteur.exemple on January 27, 2025: "${caption}". `)}" />
</head><body></body></html>`;

describe("instagramPostUrl", () => {
  it.each([
    ["https://www.instagram.com/reel/C5FEnQZLBKz/?evlk=MWZpbXV6ZWtnOGt4Mw==", "https://www.instagram.com/reel/C5FEnQZLBKz/"],
    ["https://instagram.com/reels/C5FEnQZLBKz", "https://www.instagram.com/reel/C5FEnQZLBKz/"],
    ["https://www.instagram.com/yumiaouss/reel/DFVj4A8sqOU/?igsh=abc", "https://www.instagram.com/reel/DFVj4A8sqOU/"],
    ["https://m.instagram.com/p/Cabc123xyz/", "https://www.instagram.com/p/Cabc123xyz/"],
    [" https://www.instagram.com/tv/Cabc123xyz ", "https://www.instagram.com/tv/Cabc123xyz/"],
  ])("%s", (raw, expected) => {
    expect(instagramPostUrl(raw)).toBe(expected);
  });

  it.each(["https://www.instagram.com/yumiaouss/", "https://evil.com/reel/C5FEnQZLBKz/", "https://instagram.com.evil.com/reel/C5FEnQZLBKz/", "ftp://instagram.com/reel/C5FEnQZLBKz/", "pas un lien"])(
    "not a post: %s",
    (raw) => {
      expect(instagramPostUrl(raw)).toBeNull();
    },
  );
});

describe("isInstagramPhotoPost", () => {
  const url = "https://www.instagram.com/p/Cabc123xyz/";
  const media = (code: string, type: number) => `{"pk":"1","code":"${code}","taken_at":1797058800,"media_type":${type},"product_type":"x"}`;

  it.each([
    ["carousel", 8, true],
    ["photo", 1, true],
    ["video", 2, false],
  ])("%s", (_, type, expected) => {
    expect(isInstagramPhotoPost(media("Cabc123xyz", type), url)).toBe(expected);
  });

  it("ignores the author's other posts and pages without data", () => {
    expect(isInstagramPhotoPost(`[${media("Cabc123xyz", 2)},${media("Cother12345", 8)}]`, url)).toBe(false);
    expect(isInstagramPhotoPost("<html></html>", url)).toBe(false);
  });
});

describe("instagramCaption", () => {
  it("reads the full caption and author from og:description", () => {
    const post = instagramCaption(page(MILLE_CREPES))!;
    expect(post.author).toBe("auteur.exemple");
    expect(post.caption.startsWith("Gâteau milles crêpes 🥞")).toBe(true);
    expect(post.caption.endsWith("#chandeleur")).toBe(true);
    expect(post.caption).toContain("Pour 8 parts :\nLa pâte à crêpes");
  });

  it("falls back to og:title", () => {
    const html = `<meta property="og:title" content="Chef on Instagram: &quot;Tarte aux pommes&quot;" />`;
    expect(instagramCaption(html)).toEqual({ author: null, caption: "Tarte aux pommes" });
  });

  it("returns null on a login wall", () => {
    expect(instagramCaption(`<html><head><meta property="og:title" content="Instagram" /></head></html>`)).toBeNull();
  });
});

describe("recipeFromCaption", () => {
  it("reads a real caption with headed one-line ingredient lists", () => {
    const d = recipeFromCaption(MILLE_CREPES)!;
    expect(d.title).toMatchObject({ value: "Gâteau milles crêpes", confidence: "low" });
    expect(d.servings.value).toBe(8);
    expect(d.category_key).toBe("desserts");
    const names = d.ingredients.map((i) => i.name);
    expect(names).toEqual([
      "farine",
      "œufs",
      "vanille en poudre",
      "lait (ici d’avoine)",
      "cacahuètes non salées",
      "tablette de chocolat noir pâtissier",
      "crème entière 30% froide",
      "pâte à tartiner choco cacahuètes",
      "sucre glace (à adapter selon vos goûts + ou - sucré)",
    ]);
    expect(d.ingredients[0]).toMatchObject({ quantity: 320, unit: "g", ingredient_key: expect.any(String) });
    expect(d.ingredients[2]).toMatchObject({ quantity: 1, unit: "c. à café" });
    expect(d.ingredients[3]).toMatchObject({ quantity: 500, unit: "ml" });
    expect(d.ingredients[7]).toMatchObject({ quantity: 2, unit: "c. à soupe" });
    expect(d.steps.map((s) => s.text)).toEqual([
      "Cacahuètes non salées : au four à 180•c pendant 10min, puis mixées au blender grandes lames jusqu’à obtenir une purée de cacahuètes.",
      "On assemble crêpe / pâte à tartiner, on termine par une crêpe nature et on recouvre le tout de crème fouettée.",
      "30min au frigo avant de découper et de servir.",
    ]);
    expect(d.steps[2].timer_minutes).toBe(30);
    // No hashtag, mention or emoji reaches the draft.
    expect(JSON.stringify(d)).not.toMatch(/#|\p{Extended_Pictographic}/u);
  });

  it("reads one ingredient per line and a numbered method", () => {
    const d = recipeFromCaption(`Pâtes crémeuses au citron 🍋
Prêtes en 15 minutes, parfaites pour un soir de semaine.

🛒 Ingrédients (4 personnes) :
- 400 g de spaghetti
- 2 citrons
- 20 cl de crème
- 50 g de parmesan
- Sel, poivre

👩‍🍳 Préparation :
1️⃣ Fais cuire les pâtes 10 min dans l'eau salée.
2️⃣ Mélange la crème, le zeste et le jus des citrons.
3️⃣ Égoutte, mélange et sers avec le parmesan.

#pates #recettefacile`)!;
    expect(d.title.value).toBe("Pâtes crémeuses au citron");
    expect(d.description).toBe("Prêtes en 15 minutes, parfaites pour un soir de semaine.");
    expect(d.servings.value).toBe(4);
    expect(d.ingredients.map((i) => [i.quantity, i.unit, i.name])).toEqual([
      [400, "g", "spaghetti"],
      [2, null, "citrons"],
      [20, "cl", "crème"],
      [50, "g", "parmesan"],
      [null, null, "Sel, poivre"],
    ]);
    expect(d.steps.map((s) => s.text)).toEqual([
      "Fais cuire les pâtes 10 min dans l'eau salée.",
      "Mélange la crème, le zeste et le jus des citrons.",
      "Égoutte, mélange et sers avec le parmesan.",
    ]);
    expect(d.steps[0].timer_minutes).toBe(10);
  });

  it("reads times and bulleted ingredients without a heading", () => {
    const d = recipeFromCaption(`Cookies moelleux
Préparation : 15 min
Cuisson : 12 min
• 200 g de farine
• 100 g de beurre mou
• 1 œuf
• 80 g de pépites de chocolat
Mélange le beurre et l'œuf, ajoute la farine puis les pépites. Forme des boules et enfourne 12 min à 180 °C.`)!;
    expect(d.prep_minutes.value).toBe(15);
    expect(d.cook_minutes.value).toBe(12);
    expect(d.ingredients).toHaveLength(4);
    expect(d.steps.map((s) => s.text)).toEqual([
      "Mélange le beurre et l'œuf, ajoute la farine puis les pépites.",
      "Forme des boules et enfourne 12 min à 180 °C.",
    ]);
    expect(d.steps[1].timer_minutes).toBe(12);
  });

  it.each([
    ["an ad with a link in bio", NO_RECIPE],
    ["a recipe in the comments", "Le meilleur tiramisu de ma vie 😍\nRecette en commentaire 👇\n#tiramisu"],
    ["a list without quantities nor method", "Salade d'été\n- tomates\n- 1 concombre\n- Feta"],
    ["an empty caption", ""],
  ])("returns null for %s", (_, caption) => {
    expect(recipeFromCaption(caption)).toBeNull();
  });
});

describe("share target", () => {
  it("opens the add screen with the shared link", () => {
    expect(manifest().share_target).toEqual({ action: "/ajouter", method: "GET", params: { title: "title", text: "text", url: "url" } });
  });

  it.each([
    [{ url: "https://www.instagram.com/reel/C5FEnQZLBKz/" }, "https://www.instagram.com/reel/C5FEnQZLBKz/"],
    [{ text: "Regarde cette recette ! https://www.instagram.com/reel/DFVj4A8sqOU/?igsh=abc." }, "https://www.instagram.com/reel/DFVj4A8sqOU/?igsh=abc"],
    [{ title: "Tarte", text: "Tarte aux pommes (https://www.marmiton.org/recettes/tarte.aspx)" }, "https://www.marmiton.org/recettes/tarte.aspx"],
    [{ text: "pas de lien ici" }, null],
    [{ url: ["https://a.fr", "https://b.fr"] }, null],
    [{ text: "javascript:alert(1)" }, null],
    [{}, null],
  ])("%o", (params, expected) => {
    expect(sharedLink(params)).toBe(expected);
  });
});

describe("recipeFromCaption, ingredients separated by middle dots", () => {
  // A real public Reel caption (December 2026), app name removed.
  const COOKIE = `Dessert express à l'airfryer : 8 min à 180°C 🍪 Un cookie fondant au cœur coulant

👉 Retrouve cette recette en entier (ingrédients, étapes, mode et cuisson) dans l'app, lien dans la bio.

🍪 30 g de beurre · 30 g de sucre roux · 1 jaune d'œuf · 45 g de farine · 1 pincée de sel · 30 g de pépites de chocolat (+ 1 boule de glace vanille)
🔥 Beurre fondu : Bake · 150 °C · 2 min, puis cuisson : Bake · 180 °C · 8 min dans un ramequin

#airfryer #dessertexpress #cookie`;

  it("reads the ingredients and one step per cooking phase", () => {
    const draft = recipeFromCaption(COOKIE)!;
    expect(draft.title.value).toBe("Dessert express à l'airfryer");
    expect(draft.ingredients.map((i) => [i.quantity, i.unit, i.name])).toEqual([
      [30, "g", "beurre"],
      [30, "g", "sucre roux"],
      [1, null, "jaune d'œuf"],
      [45, "g", "farine"],
      [1, "pincée", "sel"],
      [30, "g", "pépites de chocolat"],
      [1, null, "boule de glace vanille"],
    ]);
    expect(draft.steps).toEqual([
      { text: "Beurre fondu : Bake · 150 °C · 2 min.", timer_minutes: 2 },
      { text: "Cuisson : Bake · 180 °C · 8 min dans un ramequin.", timer_minutes: 8 },
    ]);
    expect(draft.cook_minutes).toMatchObject({ value: 10, confidence: "low" });
    expect(draft.description).toBeNull();
    expect(draft.category_key).toBe("desserts");
  });

  it("does not take a list of cooking times for a recipe", () => {
    const guide = `Le guide des cuissons airfryer à enregistrer 📌 tout est dans le carrousel 👉
🥩 Steak 2 cm : Air Fry 200 °C · 6 à 10 min
🍗 Pilons : Air Fry 190 °C · 22 à 28 min
🍟 Frites maison : Air Fry 200 °C · 18 à 25 min
Ces temps changent selon ton airfryer.`;
    expect(recipeFromCaption(guide)).toBeNull();
  });
});

describe("recipeFromCaption, recipe pointed to elsewhere", () => {
  // A real public Reel caption (2026), brand name removed.
  const GRATIN = `Ce gratin de courgette plaira à petits... et grands !
À peine 5 minutes pour le préparer, et on enfourne pendant 45 minutes à 180°C 😋

Ingrédients pour 2 personnes :
- 1 courgette
- 4 tranches de jambon blanc
- 75g de comté râpé
- 1 càs de chapelure
Retrouvez la recette sur notre profil : Gratin de courgette, jambon & fromage 🧑‍🍳`;

  it("takes the name from the pointer line, times and baking from the introduction", () => {
    const draft = recipeFromCaption(GRATIN)!;
    expect(draft.title.value).toBe("Gratin de courgette, jambon & fromage");
    expect([draft.servings.value, draft.prep_minutes.value, draft.cook_minutes.value]).toEqual([2, 5, 45]);
    expect(draft.ingredients).toHaveLength(4);
    expect(draft.steps).toEqual([{ text: "On enfourne pendant 45 minutes à 180°C.", timer_minutes: 45 }]);
  });

  it("has no steps when the pointer line is the only method", () => {
    const draft = recipeFromCaption(GRATIN.replace(/À peine.*\n/, ""))!;
    expect(draft).toMatchObject({ problem: "partial", steps: [], title: { value: "Gratin de courgette, jambon & fromage" } });
  });
});

describe("recipeFromCaption, cooking line", () => {
  // A real public Reel caption (2026).
  const YAOURT = `🍰 GÂTEAU AU YAOURT AU AIRFRYER 🤤

🥣 Ingrédients :

* 1 yaourt (garde le pot pour mesurer)
* 1 pot de sucre
* 3 pots de farine
* 3 œufs

👩‍🍳 Préparation :
Mélange tous les ingrédients et verse dans un moule adapté au Airfryer.

🔥 Cuisson : 170 °C pendant 25 min en mode Bake.

📌 Enregistre la recette pour la refaire ! ❤️`;
  const COOKING = { text: "Cuisson : 170 °C pendant 25 min en mode Bake.", timer_minutes: 25 };

  it("keeps the temperature as a step and drops calls to action", () => {
    const draft = recipeFromCaption(YAOURT)!;
    expect(draft.cook_minutes).toMatchObject({ value: 25, confidence: "high" });
    expect(draft.steps).toEqual([{ text: "Mélange tous les ingrédients et verse dans un moule adapté au Airfryer.", timer_minutes: null }, COOKING]);
  });

  it("puts it last when written before the method", () => {
    const moved = YAOURT.replace(/🔥.*\n/, "").replace("🥣", "🔥 Cuisson : 170 °C pendant 25 min en mode Bake.\n🥣");
    expect(recipeFromCaption(moved)!.steps.at(-1)).toEqual(COOKING);
  });

  it("does not count resting or preheating as cooking, nor drop a real 'partage'", () => {
    const draft = recipeFromCaption("Pain maison\nIngrédients :\n- 500 g de farine\n- 1 sachet de levure\nPréparation :\nPréchauffe le four à 200°C 10 min.\nPartage la pâte en deux.\nLaisse reposer 30 min.\nEnfourne 35 min à 200°C.")!;
    expect(draft.cook_minutes.value).toBe(35);
    expect(draft.steps).toHaveLength(4);
  });
});

describe("recipeFromCaption, ads and contests", () => {
  it.each([
    ["contest", "CONCOURS TERMINÉ\nPour cuisiner nos recettes de Noël :\n- Sapin de Noël\n- feuilletés au saumon\n- truffes tiramisu\nEt bien d’autres !\nJusqu’au 23/12"],
    ["price list", "Le fabricant baisse le prix de ses airfryers\n👉 Petit : 109,99 € au lieu de 134,99 €\n👉 Grand : 199,99 € au lieu de 249,99 €\nÀ savoir : le verre est lourd, prends-le par les poignées."],
  ])("%s", (_, caption) => {
    expect(recipeFromCaption(caption)).toBeNull();
  });

  it("keeps the recipe and leaves out the e-book, price and partnership lines", () => {
    const draft = recipeFromCaption("Truffes\nIngrédients pour 10 truffes :\n200g de biscuits\n80g de mascarpone\nCollaboration commerciale\nPréparation :\nMélange tout.\nCuisson : 160 °C pendant 25 min en mode Bake. Vérifie avec la lame d’un couteau.\nCette recette vient de mon ebook !\nEbook à 7,90 €")!;
    expect(draft.ingredients.map((i) => i.name)).toEqual(["biscuits", "mascarpone"]);
    expect(draft.cook_minutes.value).toBe(25);
    expect(draft.steps.map((s) => s.text)).toEqual(["Mélange tout.", "Cuisson : 160 °C pendant 25 min en mode Bake.", "Vérifie avec la lame d’un couteau."]);
  });
});

describe("recipeFromCaption, method only in the video", () => {
  // A real public Reel caption (2026), shortened.
  const FILET = `La recette vous attend à la fin de la vidéo ! ❤️

C’est une recette que ma grand-mère faisait tous les ans pour les fêtes.

Ingrédients :
* 2 filets mignons de porc bien frais
* 1 kg de gros sel
* 50 g d’ail en poudre
* 1 cuillère à soupe de cassonade. Précaution sanitaire : le salage maison nécessite une température maîtrisée entre 0 et 4 °C. Le sel seul ne garantit pas l’élimination des agents pathogènes. Cette préparation est déconseillée aux femmes enceintes.`;

  it("imports the ingredients without inventing steps, and keeps the health warning", () => {
    const draft = recipeFromCaption(FILET)!;
    expect(draft.problem).toBe("partial");
    expect(draft.steps).toEqual([]);
    expect(draft.title.value).toBeNull();
    expect(draft.ingredients.map((i) => i.name)).toEqual(["filets mignons de porc bien frais", "gros sel", "ail en poudre", expect.stringContaining("cassonade")]);
    expect(draft.description).toMatch(/^C’est une recette[^]*Précaution sanitaire[^]*femmes enceintes\.$/);
  });

  it("takes the name from the line after 'recette en commentaire'", () => {
    const draft = recipeFromCaption("Recette en description 👇\nTarte aux pommes\nIngrédients :\n- 3 pommes\n- 100 g de sucre\nPréparation :\nEnfourne 30 min à 180°C.")!;
    expect(draft).toMatchObject({ problem: "none", title: { value: "Tarte aux pommes" } });
  });

  it("separates the last ingredient from the method that follows it", () => {
    const draft = recipeFromCaption("Meringues\nIngrédients :\n* 3 blancs d’œufs\n* 150 g de sucre. Fouette le tout. Enfourne 60 min à 100°C.")!;
    expect(draft.ingredients).toHaveLength(2);
    expect(draft.steps.map((x) => x.text)).toEqual(["Fouette le tout.", "Enfourne 60 min à 100°C."]);
  });

  it("leaves out a link-in-bio title and a question to the audience", () => {
    const draft = recipeFromCaption("Lien dans le bio insta\nBoules apéritives\n- 300 g de fromage frais\n- 90 g de noix\n- Vous faites quoi au réveillon ?")!;
    expect(draft.title.value).toBe("Boules apéritives");
    expect(draft.ingredients).toHaveLength(2);
  });
});

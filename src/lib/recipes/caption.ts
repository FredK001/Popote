import type { DraftIngredient, RecipeDraft } from "@/lib/ai/schema";
import { aisleFor } from "./ingredient-catalog";
import { parseIngredientLine } from "./ingredient-line";
import { guessIngredientKey } from "./ingredient-picto";
import { guessCategory } from "./jsonld";

/**
 * Turns a social media caption (Instagram, TikTok, a YouTube description) into a
 * recipe draft, without any AI. Captions have no fixed format: ingredients come one
 * per line, as a bulleted list, in one line after a heading ("La pâte : 320g de
 * farine, 3 œufs") or flattened without separators (TikTok: "250g de farine 3 oeufs
 * 500 ml de lait"), and steps as a numbered list or as prose. Null when the caption
 * holds no recipe: "recipe in the comments", "link in bio". When it gives the ingredients
 * but the method is only shown in the video, the draft has no steps and
 * `problem: "partial"`: the cook writes them before saving.
 */
export function recipeFromCaption(caption: string): RecipeDraft | null {
  const all = unflatten(clean(caption))
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l && !/^[-–—_.•·*=~]+$/.test(l));
  // Skip a first line written in decorative letters ("ᑕᖇᕮ̂ᑭᕮS"): the title is the first readable one.
  const start = all.findIndex((l) => (l.match(/\p{Script=Latin}/gu)?.length ?? 0) >= 3);
  let lines = start < 0 ? [] : all.slice(start);
  if (lines.length < 2) return null;

  let title = titleFrom(lines[0]);
  if (WHERE_IS_IT.test(lines[0]) || LINK_IN_BIO.test(lines[0])) {
    // "La recette vous attend à la fin de la vidéo !" is no name: the next line may be one.
    const next = lines[1];
    const named = next.length <= 80 && !/[:.]$/.test(next) && !BULLET.test(next) && !NUMBERED.test(next) && !startsWithQuantity(next);
    title = named ? titleFrom(next) : null;
    if (named) lines = lines.slice(1);
  }
  let servings: number | null = null;
  let prep: number | null = null;
  let cook: number | null = null;
  const ingredients: DraftIngredient[] = [];
  const prepNotes: string[] = [];
  const steps: string[] = [];
  const description: string[] = [];
  const warnings: string[] = [];
  let mode: "intro" | "ingredients" | "steps" = "intro";

  const addIngredient = (raw: string) => {
    const item = ingredientFrom(raw);
    if (!item) return;
    ingredients.push(item.ingredient);
    if (item.note) prepNotes.push(item.note);
  };
  const addSteps = (text: string) => steps.push(...sentences(text).filter((s) => !CALL_TO_ACTION.test(s) && !PROMO.test(s)));
  // "Cuisson : 170 °C pendant 25 min" written before the method still comes last.
  const cookingLast: string[] = [];

  for (const line of lines.slice(1)) {
    if ((LINK_IN_BIO.test(line) || CALL_TO_ACTION.test(line.replace(BULLET, ""))) && !/\d/.test(line)) continue;
    if (POINTER.test(line) && !/\d/.test(line)) {
      // "Retrouvez la recette sur notre profil : Gratin de courgette": the dish's real name.
      const named = line.match(/\s:\s+(\p{L}[^:]{2,80})$/u);
      if (named) title = titleFrom(named[1]) ?? title;
      continue;
    }
    if (PROMO.test(line)) continue;
    if (WARNING.test(line.replace(BULLET, ""))) {
      warnings.push(line.replace(BULLET, ""));
      continue;
    }
    // "Vous faites quel dessert au réveillon ?", under the list: for the audience.
    if (mode === "ingredients" && /\?$/.test(line)) continue;
    const dotted = dottedIngredients(line);
    if (dotted) {
      mode = "ingredients";
      dotted.forEach(addIngredient);
      continue;
    }
    if (mode !== "intro" && isCookingLine(line)) {
      steps.push(...cookingSteps(line));
      continue;
    }
    const lineServings = servingsIn(line);
    servings ??= lineServings;
    if (lineServings != null && line.replace(BULLET, "").length <= 30) {
      // "Pour 8 parts :" opens the ingredient list.
      if (mode === "intro") mode = "ingredients";
      continue;
    }
    // "Ingrédients pour 10 truffes :", with or without the colon.
    if (/^ingr[ée]dients?(?:\s+pour\s[^:]{1,40})?\s*:?$/i.test(line.replace(BULLET, ""))) {
      mode = "ingredients";
      continue;
    }
    const heading = line.match(/^([^:\d]{2,45}?)\s*:\s*(.*)$/);
    const label = heading?.[1].replace(BULLET, "").trim().toLowerCase() ?? null;
    const rest = heading?.[2].trim() ?? "";

    if (label != null) {
      const duration = minutesIn(rest);
      if (/^(temps de )?(préparation|prépa|prep)$/.test(label) && duration != null && rest.length < 30) {
        prep = duration;
        continue;
      }
      if (/^(temps de )?(cuisson|repos)$/.test(label) && duration != null && rest.length < 40) {
        if (label.endsWith("cuisson")) {
          cook = duration;
          // The temperature has no field of its own: it is kept as a step.
          if (TEMPERATURE.test(rest)) (steps.length > 0 ? steps : cookingLast).push(...sentences(`Cuisson : ${rest}`));
        }
        continue;
      }
      if (label === "cuisson" && /^\d{2,3}\s*°/.test(rest)) {
        (steps.length > 0 ? steps : cookingLast).push(...sentences(`Cuisson : ${rest}`));
        cook ??= minutesIn(rest);
        continue;
      }
      if (STEP_HEADINGS.test(label)) {
        mode = "steps";
        if (rest) addSteps(rest);
        continue;
      }
      if (INGREDIENT_HEADINGS.test(label) || mode !== "steps") {
        // "Ingrédients :", or a part of the recipe ("La pâte à crêpes : 320g de farine, 3 œufs").
        mode = "ingredients";
        for (const item of rest ? itemsOf(rest) : []) {
          if (looksLikeIngredient(item)) addIngredient(item);
          else addSteps(item);
        }
        continue;
      }
    }

    const bulleted = BULLET.test(line);
    const numbered = NUMBERED.test(line);
    const text = line.replace(NUMBERED, "").replace(BULLET, "").trim();
    if (!text) continue;

    if (mode === "steps") addSteps(text);
    else if (numbered && !looksLikeIngredient(text)) {
      mode = "steps";
      addSteps(text);
    } else if (mode === "ingredients" || bulleted || numbered) {
      if (looksLikeIngredient(text)) {
        mode = "ingredients";
        if (startsWithQuantity(text) && !/\.$/.test(text)) itemsOf(text).forEach(addIngredient);
        else addIngredient(text);
      } else if (mode === "ingredients" && looksLikeStep(text)) {
        // "* 1 cuillère à soupe de sucre. Mélange le tout.": the method follows the last ingredient.
        const [first, ...others] = text.split(/(?<=\p{L}{3}\.)\s+(?=\p{Lu})/u);
        const glued = bulleted && others.length > 0 && startsWithQuantity(first) && looksLikeIngredient(first) && minutesIn(first) == null;
        if (glued) addIngredient(first);
        mode = "steps";
        addSteps(glued ? others.join(" ") : text);
      } else if (mode === "ingredients") {
        // "Demi poivron vert, jaune et rouge": still an ingredient, flagged to check.
        addIngredient(text);
      } else description.push(text);
    } else description.push(text);
  }

  const intro = description.join(" ");
  prep ??= minutesIn(intro.match(PREP_TIME)?.[0] ?? "");
  const baking = intro.match(BAKING);
  if (baking) cook ??= minutesIn(baking[0]);
  // The only method given is in the introduction: "… et on enfourne pendant 45 minutes à 180°C".
  if (steps.length === 0 && baking) addSteps(baking[0]);

  const allSteps = [...prepNotes, ...steps, ...cookingLast].filter(Boolean);
  // Not announced as such: added up from the steps, to check.
  const cookFromSteps = cook == null ? steps.reduce((sum, s) => sum + (bakingMinutes(s) ?? 0), 0) : 0;
  if (ingredients.length < 2) return null;
  const partial = steps.length === 0 && cookingLast.length === 0;
  // Without a method, only a real list of quantities tells a recipe from an ad.
  if (partial && ingredients.filter((i) => i.quantity != null).length < 2) return null;
  // A list without a single quantity is something else: a contest, a menu, a shop's selection.
  if (ingredients.every((i) => i.quantity == null)) return null;

  const low = <T,>(value: T | null) => ({ value, confidence: "low" as const, alternatives: [] as T[] });
  const sure = <T,>(value: T | null) => ({ value, confidence: "high" as const, alternatives: [] as T[] });

  return {
    // The first line of a caption is often a hook rather than a title: to check.
    title: low(title),
    // Health warnings are kept whole, whatever the length of the story before them.
    description: [description.join(" ").slice(0, 500), warnings.join(" ").slice(0, 1000)].filter(Boolean).join("\n\n") || null,
    servings: servings != null ? sure<number>(servings) : low<number>(null),
    prep_minutes: sure<number>(prep),
    cook_minutes: cookFromSteps > 0 ? low<number>(cookFromSteps) : sure<number>(cook),
    difficulty: sure<number>(null),
    category_key: guessCategory(`${title ?? ""} ${caption.match(/#\S+/g)?.join(" ") ?? ""}`),
    tags: [],
    origin_label: null,
    ingredients: ingredients.slice(0, 80),
    steps: allSteps.slice(0, 60).map((s) => ({ text: s.slice(0, 2000), timer_minutes: timerIn(s) })),
    questions: [],
    dish_photo_index: null,
    problem: partial ? "partial" : "none",
  };
}

/** "Retrouvez la recette sur notre profil": says where the recipe is, not how to make it. */
const POINTER = /\b(?:retrouve[rz]?|découvre[rz]?)\b.*\brecette\b.*\b(?:profil|bio|app|application|appli|site|compte|blog)\b|\brecette (?:complète )?(?:est )?(?:dispo(?:nible)?\b|(?:sur|dans) (?:le|la|notre|mon|ma|l['’])\s?(?:profil|bio|app|site|compte|blog))/i;
/** "La recette vous attend à la fin de la vidéo", "Recette en commentaire": where it is, not its name. */
const WHERE_IS_IT = /^(?:la |ma |notre )?recette (?:complète |détaillée )?(?:(?:vous|t['’]|te) ?attend |est |se trouve )?(?:en|dans|sous|à la fin de)\b.{0,25}\b(?:vidéo|commentaires?|description|légende)[\s!.…:]*$/i;
/** Health warnings: worth keeping, but not a step. */
const WARNING = /^(?:précautions?\b|avertissement\b|(?:cette (?:recette|préparation) est )?déconseillée? aux )/i;
/** Prices, e-books and paid partnerships. */
const PROMO = /€|\be-?book\b|^collaboration commerciale|^\d+ recettes\b/i;
const PREP_TIME = /\d{1,3}\s*(?:min|minutes|mn)\s+(?:de préparation|pour (?:(?:le|la|les) )?préparer)/i;
const BAKING = /\b(?:on enfourne|enfourne[rz]?)\b[^.!?\n]*?\d{1,3}\s*(?:min|minutes|mn)\b(?:\s+à\s+\d{2,3}\s*°\s*C?)?/i;

/** "Enregistre la recette pour la refaire !", "Abonne-toi": for the audience, not for the cook. */
const CALL_TO_ACTION = /^(?:enregistre[rz]?|sauvegarde[rz]?|abonne[- ]|abonnez|likez?\b|suis[- ]moi|suivez[- ]|partagez?\s+(?:à|avec|cette|la recette|ce)\s|(?:dis|dites)[- ](?:moi|nous)|identifiez?\s|commentez?\s|bon app[ée]tit)/i;

const LINK_IN_BIO = /\b(?:lien|link) (?:est )?(?:dans|en|in) (?:la |le |ma |ta |notre |my )?bio\b/i;

/**
 * Ingredients on one line, separated by middle dots ("30 g de beurre · 1 jaune d'œuf ·
 * 30 g de chocolat (+ 1 boule de glace)"). Null for anything else, such as cooking
 * settings ("Air Fry · 200 °C · 6 min").
 */
function dottedIngredients(line: string): string[] | null {
  const items = line.replace(BULLET, "").split(/\s+[·•]\s+/).map((i) => i.trim()).filter(Boolean);
  if (items.length < 3 || TEMPERATURE.test(line)) return null;
  if (items.filter(startsWithQuantity).length < 2 || !items.every(looksLikeIngredient)) return null;
  // "(+ 1 boule de glace vanille)" is one more ingredient.
  return items.flatMap((i) => {
    const extra = i.match(/^(.*\S)\s*\(\+\s*([^)]+)\)$/);
    return extra ? [extra[1], extra[2].trim()] : [i];
  });
}

const TEMPERATURE = /\d\s*°/;

/** "Cuisson : Bake · 180 °C · 8 min": a temperature and a time, not an ingredient with a hint in brackets. */
function isCookingLine(line: string): boolean {
  const text = line.replace(/\([^)]*\)/g, "").replace(NUMBERED, "").replace(BULLET, "");
  return /[·•]/.test(text) && TEMPERATURE.test(text) && minutesIn(text) != null && !startsWithQuantity(text);
}

/** One step per phase: "Beurre fondu : … 2 min, puis cuisson : … 8 min". */
function cookingSteps(line: string): string[] {
  return line.replace(NUMBERED, "").replace(BULLET, "").split(/,?\s+puis\s+(?=[^:,]{2,40}:)/i).flatMap(sentences);
}

const BULLET = /^\s*(?:[-–—•·*\u25AA\u25AB\u25E6\u25CF\u25CB\u25BA\u25B6\u2713\u2714\u2192>+]|\.)\s*/;
const NUMBERED = /^\s*(?:[ÉéEe]tape\s*)?\d{1,2}\s*(?:[.)]|[-–:]\s)\s*/u;
const STEP_HEADINGS = /^(?:la |les |le |l['’])?(?:préparation|prépa|étapes?|instructions?|recette|méthode|réalisation|déroulé|marche à suivre|assemblage|montage|dressage|cuisson|étapes de préparation|comment faire)$/;
const INGREDIENT_HEADINGS = /^(?:les )?ingr[ée]dients?(?: pour .*)?$/;

/**
 * Puts back the line breaks a flattened caption lost: before an inline heading
 * ("… du monde Ingrédients : …"), a numbered step ("… réservez 2. Faites chauffer"),
 * the start of the method ("… une pincée de sel Dans un bol, mélange…"), and in place
 * of decorative bullet runs ("• • • •").
 */
function unflatten(text: string): string {
  return text
    .replace(/(?:[ \t]*[•·][ \t]*){2,}/g, "\n")
    .replace(/([^\n])[ \t]+(?=(?:Ingr[ée]dients?|Préparation|Étapes|Instructions)\s*:)/g, "$1\n")
    .replace(/([^\n])[ \t]+(?=(?:Précautions?(?: sanitaires?)?|Avertissement)\s*:)/g, "$1\n")
    .replace(/([^\n\d])[ \t]+(?=\d{1,2}[.)][ \t]+\p{Lu})/gu, "$1\n")
    .replace(/([^\n])[ \t]+(?=(?:Dans (?:un|une|le|la|les) |Préchauffe[rz]? |Commence[rz]? par |Pour réaliser ))/g, "$1\n");
}

/** Hashtags, mentions, emoji (keycap digits keep their digit) and "link in bio" noise out. */
function clean(caption: string): string {
  return caption
    .replace(/\r/g, "")
    // Keycap digits ("1️⃣ Fais cuire") number the steps.
    .replace(/(\d)\uFE0F?\u20E3\s*/g, "$1. ")
    .replace(/[\uFE0F\u20E3\u200D\u{1F3FB}-\u{1F3FF}]/gu, "")
    .replace(/\p{Extended_Pictographic}/gu, " ")
    .replace(/(^|\s)#+[\p{L}\p{N}_]+/gu, " ")
    .replace(/(^|\s)@[\w.]+/g, " ")
    .replace(/[ \t]+$/gm, "");
}

function titleFrom(line: string): string | null {
  let title = line.split(/\s[+|]\s|\s[-–—]\s(?=recette|la recette)/i)[0];
  // "Dessert express : 8 min à 180°C Un cookie fondant": the settings and what follows are not the name.
  title = title.replace(/\s*:\s*\d{1,3}\s*(?:min|minutes|mn)\b.*$/i, "");
  title = title.replace(/^(?:recette\s*(?:du jour)?\s*:?\s*)/i, "").replace(/[\s!.:,]+$/, "").trim();
  return title.length >= 3 ? title.slice(0, 120) : null;
}

/**
 * Items of an ingredient line: split on commas, or, when a flattened line has none
 * ("250g de farine 3 oeufs 500 ml de lait 80g de beurre Sucre vanillé"), before
 * each quantity and each capitalised word.
 */
function itemsOf(text: string): string[] {
  if (/;|,(?!\d)|(?<!\d),/.test(text)) return splitItems(text);
  const quantities = text.match(/(?:^|\s)\d+(?:[.,/]\d+)?\s?(?!fois\b)\p{L}/gu)?.length ?? 0;
  if (quantities < 2 || text.length < 30) return [text];
  return text
    .split(/\s+(?=\d+(?:[.,/]\d+)?\s?(?!fois\b)\p{L})|(?<=\p{Ll})\s+(?=\p{Lu}\p{Ll})|\s+(?=une? (?:pincée|poignée|cuill))/u)
    .map((i) => i.trim())
    .filter(Boolean);
}

/** Splits "320g de farine, 3 œufs, 1cc de vanille (en poudre, bio)" on commas outside brackets. */
function splitItems(text: string): string[] {
  const items: string[] = [];
  let depth = 0;
  let current = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "(" || ch === "[") depth++;
    if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    // Not a decimal comma ("1,5 L d'eau").
    const decimal = ch === "," && /\d$/.test(current) && /^\d/.test(text.slice(i + 1));
    if ((ch === "," || ch === ";") && depth === 0 && !decimal) {
      items.push(current);
      current = "";
    } else current += ch;
  }
  items.push(current);
  // "sel, poivre" read as two items; a trailing "et 2 œufs" too.
  return items.flatMap((i) => i.split(/\s+et\s+(?=\d)/)).map((i) => i.trim()).filter(Boolean);
}

const QUANTITY_START = /^(?:environ\s+|~\s*|±\s*)?(?:\d|[¼½¾⅓⅔]|une?\s|deux\s|trois\s|quatre\s|cinq\s|six\s|quelques\s|un peu\b|une pincée\b|une poignée\b)/i;
const startsWithQuantity = (text: string) => QUANTITY_START.test(text);
const BASICS = /^(?:sel|poivre|sel et poivre|sel, poivre|huile|beurre|sucre|farine|eau|herbes?|épices?)\b/i;

function looksLikeIngredient(text: string): boolean {
  const words = text.replace(/\([^)]*\)/g, "").split(/\s+/).filter(Boolean).length;
  if (startsWithQuantity(text)) return words <= 12 && !/\.\s+\S/.test(text);
  return (words <= 4 && !/[.!?]$/.test(text)) || BASICS.test(text);
}

const STEP_START = /^(?:dans |préchauffe|commence|mélange|fais |faites |faire |verse|ajoute|mets |mettre |cuire |cuis |fouette|bats |battre |laisse|coupe|épluche|pour réaliser|on |puis |enfourne)/i;

/** In an ingredient list, a line that rather starts the method. */
function looksLikeStep(text: string): boolean {
  return /[.!]$/.test(text) || STEP_START.test(text) || text.split(/\s+/).length > 10;
}

const WORD_NUMBERS: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6 };

function ingredientFrom(raw: string): { ingredient: DraftIngredient; note: string | null } | null {
  let text = raw.replace(/^(?:environ|~|±)\s*/i, "").replace(/[.;]+$/, "").trim();
  const word = text.match(/^(une?|deux|trois|quatre|cinq|six)\s+(?=\S)/i);
  if (word && !/^une? (?:peu|pincée|poignée)\b/i.test(text)) text = `${WORD_NUMBERS[word[1].toLowerCase()]} ${text.slice(word[0].length)}`;

  // A long bracket is a preparation hint ("(au four à 180°C pendant 10 min, puis mixées)"): it becomes a step.
  let note: string | null = null;
  const bracket = text.match(/\(([^)]{20,})\)/)?.[1].match(PREP_HINT) ? text.match(/\(([^)]{20,})\)/) : null;
  if (bracket) {
    text = text.replace(bracket[0], " ").replace(/\s+/g, " ").trim();
  }
  const parsed = parseIngredientLine(text);
  const name = parsed.name.replace(/\s+/g, " ").trim();
  if (!name || name.length > 120) return null;
  if (bracket) note = `${capitalize(name)} : ${bracket[1].trim()}.`;

  const key = guessIngredientKey(name);
  const unsure = parsed.quantity == null && !BASICS.test(name) && name.split(" ").length > 4;
  return {
    ingredient: {
      ...parsed,
      name,
      ingredient_key: key,
      aisle: key ? aisleFor(key) : null,
      confidence: unsure ? "low" : "high",
      alternatives: [],
    },
    note,
  };
}

/** Splits prose into one step per sentence, each starting with a capital letter. */
function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=\S)/)
    .map((s) => s.trim())
    .filter((s) => s.replace(/[.!?\s]/g, "").length > 2)
    .map((s) => capitalize(/[.!?]$/.test(s) ? s : `${s}.`));
}

const PREP_HINT = /\d|four|mix|coup|hach|fond|cuit|cuis|chauff|torréf|grill|râp|épluch|éminc/i;

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Pour 8 parts", "4 personnes", "(6 pers.)" → servings. */
function servingsIn(line: string): number | null {
  const m = line.match(/(?:pour\s+)?(\d{1,2})\s*(?:parts?|personnes?|pers\.?|portions?|gourmands?|convives?)\b/i);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 && n <= 50 ? n : null;
}

/** "20 min", "1h30", "1 h 15", "45 minutes" → minutes. */
function minutesIn(text: string): number | null {
  const m = text.match(/(\d{1,2})\s*h(?:eures?)?\s*(\d{1,2})?|(\d{1,3})\s*(?:min|minutes|mn)\b/i);
  if (!m) return null;
  const minutes = m[3] ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2] ?? 0);
  return minutes > 0 && minutes <= 2880 ? minutes : null;
}

/** Oven or airfryer time of a step, leaving out resting and preheating. */
function bakingMinutes(step: string): number | null {
  const baking = step.match(BAKING)?.[0];
  if (baking) return minutesIn(baking);
  if (/repos|frigo|réfrig|congél|préchauff/i.test(step)) return null;
  return TEMPERATURE.test(step) || /\b(?:au four|air ?fryer|air fry)\b/i.test(step) ? minutesIn(step) : null;
}

/** A step that waits ("Enfourne 25 min", "30min au frigo") gets a timer. */
export function timerIn(step: string): number | null {
  if (!TEMPERATURE.test(step) && !/\b(?:four|enfourne|cuire|cuisson|cuis|laisse|repos|reposer|frigo|réfrigérateur|mijoter|mijote|congélateur|attends|patiente)\w*/i.test(step)) return null;
  return minutesIn(step);
}

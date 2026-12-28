/** A line of text read in a screenshot, with how sure the reader is (0 to 100). */
export type ScreenLine = { text: string; confidence: number };

const MIN_CONFIDENCE = 60;
/** Buttons and labels of Instagram, TikTok and YouTube around the video. */
const APP_TEXT =
  /^(?:reels?|instagram|tiktok|youtube|shorts|suivre|suivi\(e\)|abonné|s['’]abonner|j['’]aime|répondre|partager|enregistrer|envoyer|commentaires?|ajouter un commentaire.*|audio d['’]origine|son original.*|pour toi|voir la traduction|plus|\.{3})$/i;
const NUMBERED = /^\s*(?:[ÉéEe]tape\s*)?\d{1,2}\s*[.,):\-–]\s*(?=\p{L})/u;
const BULLET = /^\s*[-–—•·*>\u25B6\u25BA\u2192\u2713\u2714]\s*(?=\p{L})/u;
const METHOD = /^(?:la |les )?(?:préparation|étapes?|instructions?|recette|méthode|réalisation)\s*:?\s*$/i;
const INGREDIENTS = /^(?:les )?ingr[ée]dients?\b.{0,30}$/i;

/** Stray signs read in the picture's texture: alone, or stuck before the first word. */
const tidy = (text: string) =>
  text.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w) || /^[-•*&+:]$/.test(w)).join(" ").replace(/^[‘’“”'"`.,;:|]+\s*/, "");

function readable({ text, confidence }: ScreenLine): boolean {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  // Decoration read as text ("| ~ =", "e A"), clock and counters.
  return confidence >= MIN_CONFIDENCE && letters >= 3 && letters >= text.replace(/\s/g, "").length * 0.6 && !APP_TEXT.test(text) && !/^@/.test(text);
}

/** The text of several screenshots, one line per line, without what surrounds the recipe. */
export function screenText(screens: ScreenLine[][]): string {
  return screens
    .map((lines) => lines.map((l) => ({ ...l, text: tidy(l.text) })).filter(readable).map((l) => l.text).join("\n"))
    .filter(Boolean)
    .join("\n");
}

/**
 * Steps from the text of screenshots. Lines are cut by the width of the picture: a step
 * starts at a number, a bullet, or after a full stop. The ingredient list is left out.
 */
export function stepsFromScreenText(text: string): string[] {
  let lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const method = lines.findIndex((l) => METHOD.test(l));
  if (method >= 0) lines = lines.slice(method + 1);
  else if (lines.some((l) => INGREDIENTS.test(l))) {
    // No heading for the method: it starts after the list, at the first numbered line or sentence.
    lines = lines.slice(lines.findIndex((l) => INGREDIENTS.test(l)) + 1);
    const start = lines.findIndex((l) => NUMBERED.test(l) || (!/^\W*(?:\d|½|¼)/.test(l) && l.split(" ").length >= 5));
    lines = start < 0 ? [] : lines.slice(start);
  }

  const marked = lines.filter((l) => NUMBERED.test(l) || BULLET.test(l)).length >= 2;
  const steps: string[] = [];
  let open = false;
  for (const line of lines) {
    const starts = NUMBERED.test(line) || BULLET.test(line);
    const content = line.replace(NUMBERED, "").replace(BULLET, "").trim();
    if (steps.length > 0 && !starts && (marked || open)) steps[steps.length - 1] += ` ${content}`;
    else steps.push(content);
    open = !/[.!?]$/.test(content);
  }
  // The same screen captured twice, or two screens that overlap.
  const seen = new Set<string>();
  return steps
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .filter((s) => {
      const key = s.toLowerCase().replace(/[^\p{L}\d]/gu, "");
      if (key.length < 6 || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

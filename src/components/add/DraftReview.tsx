"use client";

import { useRef, useState, type ReactNode } from "react";
import { RecipePhoto } from "@/components/recipe/RecipePhoto";
import { Button, IconButton } from "@/components/ui/Button";
import { categoryTint } from "@/components/ui/CategoryChip";
import { Icon, Picto } from "@/components/ui/Icon";
import { IngredientTile, softTint } from "@/components/ui/IngredientTile";
import { InfoPill } from "@/components/ui/Pills";
import { pointsToCheck, type RecipeDraft } from "@/lib/ai/schema";
import { answerQuestion, chooseFieldValue, chooseIngredientQuantity } from "@/lib/ai/to-recipe";
import { cx } from "@/lib/cx";
import { timerIn } from "@/lib/recipes/caption";
import { stepsFromScreenText } from "@/lib/recipes/screenshot-text";
import { withSteps, type SiteSteps } from "@/lib/recipes/site-match";
import { formatDuration } from "@/lib/recipes/format";
import { ingredientPicto } from "@/lib/recipes/ingredient-picto";
import { formatQuantity } from "@/lib/recipes/quantities";
import { format, t } from "@/messages";
import { ScreenshotButton } from "./ScreenshotButton";

const a = t.add;

const CATEGORY_TONES = { mains: "tomate", starters: "sauge", desserts: "prune", apero: "laiton", brunch: "abricot" } as const;

type Props = {
  draft: RecipeDraft;
  onChange: (draft: RecipeDraft, answer?: string) => void;
  sourceUrl: string | null;
  /** Photo copied from the source page (link import). */
  photoPath?: string | null;
  /** The author's site the steps were taken from. */
  stepsFrom?: SiteSteps | null;
  /** A close recipe on the author's site: its steps are proposed. */
  similar?: SiteSteps | null;
  onUseSimilar?: (draft: RecipeDraft) => void;
  /** Photos mode: one more photo to clarify. */
  onMorePhoto?: (file: File) => void;
  refining: boolean;
  onBack: () => void;
  onSave: () => void;
  onEdit: () => void;
  saving: boolean;
  error: string | null;
};

/** One-tap answer button (≥ 48px hit area). */
function Choice({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap-target h-9 rounded-pill border-[1.5px] border-alerte-ink bg-surface px-3 text-small font-bold text-alerte-ink"
    >
      {children}
    </button>
  );
}

/** Coloured fact, same look as on the recipe sheet. Yellow when unsure. */
function Fact({ label, tone, unsure, children }: { label: string; tone: string; unsure: boolean; children: ReactNode }) {
  return (
    <div className={cx("min-w-0 max-w-1/2 flex-1 rounded-card px-3 py-2.5", unsure ? "bg-alerte-soft text-alerte-ink" : tone)}>
      <dt className="text-caption font-semibold">{label}</dt>
      <dd className="mt-0.5 font-bold">{children}</dd>
    </div>
  );
}

/**
 * "Voilà ta fiche": the draft, already looking like the recipe sheet it becomes, with unsure fields highlighted in yellow and the
 * AI's questions as one-tap answers. Everything else is ready to save.
 */
export function DraftReview({ draft, onChange, sourceUrl, photoPath, stepsFrom, similar, onUseSimilar, onMorePhoto, refining, onBack, onSave, onEdit, saving, error }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const toCheck = pointsToCheck(draft);
  const total = (draft.prep_minutes.value ?? 0) + (draft.cook_minutes.value ?? 0);
  const [stepsRead, setStepsRead] = useState(false);
  const noSteps = draft.steps.length === 0;
  const needsCare = toCheck > 0 || noSteps;
  const unsure = (f: { confidence: string }) => f.confidence === "low";
  const difficulty = draft.difficulty.value as 1 | 2 | 3 | null;

  function readSteps(text: string): boolean {
    const steps = stepsFromScreenText(text);
    if (steps.length === 0) return false;
    onChange({ ...draft, problem: "none", steps: steps.slice(0, 60).map((s) => ({ text: s.slice(0, 2000), timer_minutes: timerIn(s) })) });
    setStepsRead(true);
    return true;
  }

  return (
    <>
      {photoPath ? (
        <div className="relative h-72 overflow-hidden">
          <RecipePhoto path={photoPath} alt={draft.title.value ?? ""} sizes="430px" priority />
          <IconButton icon="back" label={a.back} onClick={onBack} className="absolute top-[max(1rem,env(safe-area-inset-top))] left-4 border-0" />
        </div>
      ) : (
        <div className="px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
          <IconButton icon="back" label={a.back} onClick={onBack} className="border-0 bg-transparent" />
        </div>
      )}
      <div className={cx("px-gutter pb-32", photoPath && "relative -mt-7 rounded-t-[28px] bg-fond pt-6")}>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-h3 text-tomate-dark">{a.reviewTitle}</h1>
          {draft.category_key && (
            <span className={cx("inline-flex h-7 items-center rounded-tag px-2.5 text-small font-semibold", categoryTint(CATEGORY_TONES[draft.category_key]))}>
              {t.notebook.categories[draft.category_key]}
            </span>
          )}
        </div>
        <h2 className="mt-2 font-title text-display [overflow-wrap:anywhere]">
          <span className={cx(unsure(draft.title) && "rounded-tag bg-alerte-soft box-decoration-clone px-1.5 text-alerte-ink")}>{draft.title.value ?? a.noValue}</span>
        </h2>
        {unsure(draft.title) && draft.title.alternatives.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-3">
            {draft.title.alternatives.map((alt) => (
              <Choice key={alt} onClick={() => onChange(chooseFieldValue(draft, "title", alt))}>
                {alt}
              </Choice>
            ))}
          </div>
        )}
        {sourceUrl && (
          <p className="mt-2 text-small text-encre-2">{format(a.reviewSource, { host: new URL(sourceUrl).hostname.replace(/^www\./, "") })}</p>
        )}

        {/* Time, difficulty, servings */}
        {(total > 0 || difficulty != null || draft.servings.value != null) && (
          <dl className="mt-5 flex gap-2">
            {total > 0 && (
              <Fact label={t.recipe.time} tone="bg-abricot-soft text-abricot-ink" unsure={unsure(draft.prep_minutes) || unsure(draft.cook_minutes)}>
                {formatDuration(total)}
              </Fact>
            )}
            {difficulty != null && (
              <Fact label={t.recipe.difficultyLabel} tone="bg-sauge-soft text-sauge-ink" unsure={unsure(draft.difficulty)}>
                {t.recipe.difficulty[difficulty]}
              </Fact>
            )}
            {draft.servings.value != null && (
              <Fact label={t.recipe.parts} tone="bg-laiton-soft text-laiton-ink" unsure={unsure(draft.servings)}>
                {draft.servings.value}
              </Fact>
            )}
          </dl>
        )}
        {unsure(draft.servings) && !draft.questions.some((q) => q.field === "servings") && draft.servings.alternatives.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-3 rounded-card bg-alerte-soft p-4 text-small font-semibold text-alerte-ink">
            {t.recipe.parts} :
            {draft.servings.alternatives.map((n) => (
              <Choice key={n} onClick={() => onChange(chooseFieldValue(draft, "servings", n))}>
                {String(n)}
              </Choice>
            ))}
          </div>
        )}

        <p
          role="status"
          className={cx("mt-4 flex items-start gap-2 text-small font-semibold", needsCare ? "text-alerte-ink" : "text-succes")}
        >
          <Icon name={needsCare ? "alert" : "check"} size={20} />
          {noSteps ? a.reviewNoSteps : toCheck === 0 ? a.reviewAllGood : toCheck === 1 ? a.reviewCheck : format(a.reviewChecks, { n: toCheck })}
        </p>

        {draft.questions.length > 0 && (
          <section className="mt-5 space-y-3" aria-labelledby="questions-title">
            <h2 id="questions-title" className="text-h3">
              {a.questionsTitle}
            </h2>
            {draft.questions.map((q, i) => (
              <div key={`${q.field}-${i}`} className="rounded-card bg-alerte-soft p-4">
                <p className="font-semibold text-alerte-ink">{q.question}</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {q.options.map((option) => (
                    <Choice key={option} onClick={() => onChange(answerQuestion(draft, q, option), `${q.question} ${option}`)}>
                      {option}
                    </Choice>
                  ))}
                </div>
              </div>
            ))}
            {onMorePhoto && (
              <>
                <Button variant="secondary" icon="camera" block disabled={refining} onClick={() => fileInput.current?.click()}>
                  {refining ? a.refining : a.morePhoto}
                </Button>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*"
                  aria-label={a.morePhoto}
                  className="sr-only"
                  tabIndex={-1}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onMorePhoto(file);
                    e.target.value = "";
                  }}
                />
              </>
            )}
          </section>
        )}

        {/* Ingredients: the sheet's tiles, an unsure one takes the full width */}
        <h2 className="mt-8 mb-3 text-h2">{t.recipe.ingredients}</h2>
        <ul className="grid grid-cols-2 gap-2.5">
          {draft.ingredients.map((ing, index) => {
            const { picto, tint } = ingredientPicto(ing.ingredient_key);
            const quantity = formatQuantity(ing.quantity, ing.unit) || "–";
            if (ing.confidence !== "low") {
              return (
                <li key={index} className="flex">
                  <IngredientTile picto={picto} tint={tint} quantity={quantity} name={ing.name} />
                </li>
              );
            }
            return (
              <li key={index} className="col-span-2 rounded-[20px] bg-alerte-soft p-3 text-alerte-ink">
                <div className="flex items-center gap-3">
                  <span className={cx("flex size-14 flex-none items-center justify-center rounded-[18px]", softTint[tint])}>
                    <Picto id={picto} width={38} />
                  </span>
                  <span className="min-w-0">
                    <b className="block font-title text-qty underline decoration-alerte decoration-dashed decoration-2 underline-offset-4">{quantity}</b>
                    <span className="mt-2 block text-small font-medium">{ing.name}</span>
                  </span>
                </div>
                {ing.alternatives.length > 0 && (
                  <div className="mt-3 text-small font-semibold">
                    <p>{a.unsureQuantity}</p>
                    <div className="mt-2.5 mb-1 flex flex-wrap gap-3">
                      {ing.alternatives.map((alt, i) => (
                        <Choice key={i} onClick={() => onChange(chooseIngredientQuantity(draft, index, alt))}>
                          {formatQuantity(alt.quantity, alt.unit) || "–"}
                        </Choice>
                      ))}
                      <Choice onClick={onEdit}>{a.other}</Choice>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {/* Steps */}
        <h2 className="mt-8 mb-2 flex items-baseline justify-between text-h2">
          {t.recipe.steps}
          <small className="text-small font-medium text-encre-3">
            {!noSteps && (draft.steps.length === 1 ? a.stepsCountOne : format(a.stepsCount, { n: draft.steps.length }))}
          </small>
        </h2>
        {stepsFrom && !noSteps && (
          <p className="mb-1 text-small text-encre-2">
            {format(a.stepsFrom, { host: stepsFrom.host })}{" "}
            <a href={stepsFrom.url} target="_blank" rel="noreferrer" className="inline-flex min-h-tap items-center font-semibold underline underline-offset-3">
              {stepsFrom.title}
            </a>
          </p>
        )}
        {stepsRead && <p className="mb-1 rounded-card bg-alerte-soft p-4 text-small font-semibold text-alerte-ink">{a.screensRead}</p>}
        {similar && !stepsRead && (
          <div className="mb-3 rounded-card border border-trait bg-surface p-4 text-small">
            <h3 className="text-h3">{format(a.similarTitle, { host: similar.host })}</h3>
            <a href={similar.url} target="_blank" rel="noreferrer" className="inline-flex min-h-tap items-center font-semibold underline underline-offset-3">
              {similar.title}
            </a>
            <p className="mb-3 text-encre-2">{a.similarLead}</p>
            <Button variant="secondary" icon="check" block onClick={() => onUseSimilar?.(withSteps(draft, similar, false))}>
              {a.similarUse}
            </Button>
          </div>
        )}
        {noSteps && (
          <div className="rounded-card bg-alerte-soft p-4 text-small text-alerte-ink">
            <p className="mb-3">{a.noStepsHint}</p>
            <ScreenshotButton onText={readSteps} />
            {sourceUrl && (
              <a href={sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-tap items-center font-bold underline underline-offset-3">
                {a.openSource}
              </a>
            )}
          </div>
        )}
        <ol>
          {draft.steps.map((step, i) => (
            <li key={i} className="grid grid-cols-[2.25rem_1fr] gap-3 py-3">
              <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-[10px] bg-tomate-soft font-bold text-tomate-dark">
                {i + 1}
              </span>
              <div className="pt-1">
                <p className="whitespace-pre-line">{step.text}</p>
                {step.timer_minutes && (
                  <div className="mt-2">
                    <InfoPill kind="time">{formatDuration(step.timer_minutes)}</InfoPill>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-trait bg-surface px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-[398px] space-y-2">
          {error && (
            <p role="alert" className="flex items-start gap-2 text-small font-semibold text-erreur">
              <Icon name="alert" size={18} />
              {error}
            </p>
          )}
          {noSteps ? (
            // A recipe cannot be saved without a method.
            <Button icon="pen" block disabled={saving || refining} onClick={onEdit}>
              {a.writeSteps}
            </Button>
          ) : (
            <div className="flex gap-1">
              <Button variant="text" disabled={saving} onClick={onEdit}>
                {a.edit}
              </Button>
              <Button className="flex-1 px-3" disabled={saving || refining} onClick={onSave}>
                {saving ? a.saving : a.save}
              </Button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

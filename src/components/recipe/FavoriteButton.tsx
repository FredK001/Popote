"use client";

import { useOptimistic, useTransition } from "react";
import { setFavorite } from "@/app/(focus)/recette/actions";
import { Icon } from "@/components/ui/Icon";
import { cx } from "@/lib/cx";
import { t } from "@/messages";

/** The heart on a recipe of the notebook: fills at once, saved in the background. */
export function FavoriteButton({ recipeId, favorite, onError }: { recipeId: string; favorite: boolean; onError: () => void }) {
  const [shown, setShown] = useOptimistic(favorite);
  const [, startTransition] = useTransition();

  return (
    <button
      type="button"
      aria-pressed={shown}
      aria-label={shown ? t.recipe.favoriteRemove : t.recipe.favoriteAdd}
      className="inline-flex size-12 items-center justify-center rounded-pill bg-surface text-tomate-dark"
      onClick={() =>
        startTransition(async () => {
          setShown(!shown);
          const result = await setFavorite(recipeId, !shown);
          if (result.error) onError();
        })
      }
    >
      <Icon name="heart" className={cx(shown && "fill-current")} />
    </button>
  );
}

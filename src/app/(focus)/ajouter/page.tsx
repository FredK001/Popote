import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AddRecipeFlow } from "@/components/add/AddRecipeFlow";
import { getAiProvider } from "@/lib/ai/server";
import { getProfile, requireProfile } from "@/lib/auth";
import { getCategories } from "@/lib/recipes/queries";
import { sharedLink } from "@/lib/recipes/shared-link";
import { t } from "@/messages";

export const metadata: Metadata = { title: t.add.title };

/** Also the manifest's share target: a link shared from another app (Instagram, a browser) is imported right away. */
export default async function AddPage({ searchParams }: PageProps<"/ajouter">) {
  const link = sharedLink(await searchParams);
  if (link && !(await getProfile())) {
    // Keep the shared link through sign-in.
    redirect(`/connexion?next=${encodeURIComponent(`/ajouter?url=${encodeURIComponent(link)}`)}`);
  }
  const profile = await requireProfile();
  const [categories, provider] = await Promise.all([getCategories(), getAiProvider(profile.id)]);
  return <AddRecipeFlow userId={profile.id} categories={categories} hasAi={provider !== null} sharedUrl={link} />;
}

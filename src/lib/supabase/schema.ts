import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Postgres schema holding Popote's tables and functions. The Supabase instance on the VPS
 * (api.kristof.works) is shared with other apps, so Popote stays out of `public`.
 */
export const DB_SCHEMA = "popote" as const;

/** A Supabase client bound to Popote's schema (no generated database types). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type PopoteClient = SupabaseClient<any, any, typeof DB_SCHEMA>;

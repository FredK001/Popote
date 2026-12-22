-- Favourites: a heart on a recipe of the user's notebook. Personal, like the rest of the entry.
-- "Already cooked" needs nothing new: popote.cooks already records each "Je l'ai faite !".

alter table popote.notebook_entries add column favorite_at timestamptz;

-- The user may set or clear it on their own entries ("notebook_entries: update own" applies).
grant update (favorite_at) on popote.notebook_entries to authenticated;

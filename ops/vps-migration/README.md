# Popote : supabase.co → Supabase partagé du VPS (schéma `popote`)

Scripts à copier dans `/root/popote-migration` sur le VPS et à lancer en root.
Aucun secret ici : le mot de passe de la base hébergée est lu dans `/root/.popote-old-db`
(saisi par `read -rs`), la clé service de supabase.co dans `/root/.popote-old-secret`, celle
du VPS dans `/opt/supabase/.env`.

| Étape | Script | Effet |
|---|---|---|
| 1 | `1-schema.sh` | applique `supabase/migrations/*.sql` (schéma `popote`, buckets, règles Storage) en `supabase_admin` |
| 2 | `2-export.sh` | exporte de supabase.co : `auth.users`, `auth.identities`, données de `public` (sans push, ai_requests) |
| 3 | `3-import.sh` | charge dans `popote_stage`, fusionne les comptes déjà présents sur le VPS (même e-mail), recopie dans `popote` |
| 4 | `4-storage.sh` | copie les photos et avatars (chemins renommés pour les comptes fusionnés) |
| — | `9-reset.sh` | répétition seulement : vide `popote` et retire les comptes importés (jamais les comptes préexistants) |

Non repris : sessions (le domaine change, chacun se reconnecte), abonnements push (liés à
l'ancien domaine), `ai_requests` (journal anti-abus), clients OAuth (les connecteurs se
réenregistrent).

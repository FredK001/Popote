@AGENTS.md

# Popote

Social recipe PWA: each user keeps a recipe notebook and shares recipes with friends, who add them to their own notebook in one tap.
Product brief: `popote-prompt-claude-code.md`. Visual reference: `design/popote-v4-ingredients.html` (open in a browser).
The app name is provisional: use `APP_NAME` from `src/lib/config.ts`, never the literal.

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16.3 (App Router, Turbopack), React 19.3, TypeScript 6.0 strict |
| Style | Tailwind CSS 4.3 driven by tokens (`src/styles/tokens.css` → `@theme` in `src/app/globals.css`) |
| Data, auth, files | **Shared self-hosted Supabase** on the user's VPS (https://api.kristof.works, Postgres 17, Auth, Storage), Popote lives in its **own schema `popote`** (darts uses `public`, the wine cellar `cave`). Old hosted project `dlyxwupqucwiglrdrnho` is a frozen backup, to be paused. |
| Hosting | **OVH VPS**, https://popote.kristof.works (since 2026-12-10). Docker image `ghcr.io/fredk001/popote` (Next standalone) built by `.github/workflows/deploy-vps.yml` on push to `main`, container on `127.0.0.1:3102` behind the VPS Caddy. Shared VPS rules: `~/Sites/Kristof.works/docs/infra.md`. Vercel only redirects `popote-weld.vercel.app` there (`vercel.json`). |
| Tests | Vitest 5 (unit), Playwright 1.63 + axe (e2e, 390 × 844), pgTAP (RLS, run in CI only) |
| CI | GitHub Actions: `.github/workflows/ci.yml` |

## Commands

```bash
npm run dev          # local app on :3000
npm run lint         # ESLint (eslint-config-next)
npm run typecheck    # next typegen + tsc
npm test             # Vitest (contrast, design guard, logic)
npm run build && npm run e2e   # Playwright (starts `next start`)
npx supabase migration new <name>   # new migration file
# db:link / db:push / db:test:remote / advisors still target the OLD hosted project: do not use.
# New migration on the VPS: write it in supabase/migrations/ (schema `popote.`), let CI test it,
# then show Fred the command and, once approved, run it on the VPS in one transaction:
#   docker exec -i supabase-db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -1 -f <file>
# (copy the file into the container first; see ops/vps-migration/1-schema.sh).
```

## Conventions

- UI in French, informal "tu". Code, table names and comments in English.
- **All UI strings** live in `src/messages/fr.ts`; use `t` and `format()` from `@/messages`.
- Work phase by phase (brief §9). One branch per phase, PR to `main`, Conventional Commits.
- Before using a library or API, check its current version and docs. Next.js docs ship in `node_modules/next/dist/docs/`.

### Design system rules (enforced by `tests/unit/design-guard.test.ts` and `contrast.test.ts`)

- No hardcoded colour, radius or shadow in components: Tailwind utilities mapped on tokens only. Tailwind's default palette, shadows, radii and type scale are disabled in `globals.css`.
- No gradients, no shadows, no emoji. Literal colours only in `tokens.css` and `src/lib/theme.ts` (for manifest/meta).
- Text on brass (`laiton`) is always white. Every new text/background pair goes in `contrast.test.ts` (AA 4.5:1; UI parts 3:1).
- Touch targets ≥ 48px (`min-h-tap`, `size-12`, or the `tap-target` utility for small chips). Visible focus (bleu-nuit outline).
- `prefers-reduced-motion`: every animation is cut globally. Only the pot loader animates without a user action.
- Error red is close to brand red: errors always come with an icon and a message.
- Type scale utilities: `text-display` / `text-h1` (with `font-title`), `text-h2`, `text-h3`, `text-body`, `text-small`, `text-caption`, `text-note`, `text-cook`, `text-qty`, `text-micro`.
- Radii: `rounded-tag` 8, `rounded-card` 16, `rounded-block` 24, `rounded-pill`.
- Icons: `public/icons/sprite.svg` (from the mockup). `<Icon name>` for line icons (`i-*`), `<Picto id>` for flat pictures (`c-*` categories, `g-*` ingredients, `ill-*`, `p-*`).
- Components are custom (no UI kit) in `src/components/ui/`, all shown on `/design-system`.

### Supabase

- Schema changes only through versioned migrations in `supabase/migrations/`.
- RLS on **every** table with explicit policies, plus a pgTAP test in `supabase/tests/database/`.
- Clients: `@/lib/supabase/client` (browser), `@/lib/supabase/server` (acts as the user), `@/lib/supabase/admin` (service role, server only, guarded by `server-only`).
- `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_CLIENT_SECRET`, `AI_TOKENS_ENCRYPTION_KEY`, `YOUTUBE_API_KEY` and users' ChatGPT tokens never reach the client.
- Default categories carry a `default_key` translated by the UI; custom categories carry a `name`.
- Social (phase 5): `activity` is written by triggers only (recipe published, adopted, cooked) and read only through `friends_feed()`; `recipe_cooks()` and the feed check `can_read_recipe()` so nobody sees a recipe they could not open. Shopping items are private (own rows only).
- « À la une » covers the whole community but only recipes whose author ticked « Proposer à la une » (`recipes.featured`, off by default, user decision); those recipes and their authors' first names become readable by any signed-in user. Monthly challenge themes live in `fr.ts` (`challenge.themes`), keyed by Paris month; joining one is an explicit opt-in on « Je l'ai faite ! » (photo visible to everyone). Badges are computed from `my_stats()`, thresholds in `src/lib/badges.ts`.
- « Frigo vide » works without AI: `fridge_recipes()` (notebook + friends' shared recipes) matched in `src/lib/fridge.ts`, used both by `/frigo` and by the MCP tool `popote_find_recipes_from_fridge`. Keep the OAuth consent text (`consent.can`) in sync with what MCP tools can read.
- pgTAP tests run in CI (`database` job). Never count rows globally, always filter on the test's own ids. Tests create users in `auth.users` then call `popote.create_profile_for()` (no trigger on the shared `auth.users`).

## Decisions

- **No Docker on the dev machine** (user decision, it slows the computer down). No local Supabase stack: develop against the remote project; migrations and pgTAP RLS tests run in CI (`database` job), where runners have Docker.

- **Auth e-mails**: shared Brevo SMTP and neutral templates of the VPS Supabase (kristof.works repo, `server/supabase/mail/`), link + 6-digit `{{ .Token }}`. `/auth/confirm` accepts `token_hash` and a PKCE `code`. Auth settings are shared with the user's other apps: change them only through infra.md. (SendGrid, used on the hosted project, ran out of credits in Oct. 2026.)
- **Profiles are created on the first visit** (`popote.ensure_profile()`, called by `getProfile` and by `/mcp` after token check), never by a trigger on `auth.users`, which is shared with darts and the cellar. The redirect URL `https://popote.kristof.works/**` is in the VPS `ADDITIONAL_REDIRECT_URLS`.
- **Remote DB tests without Docker**: `scripts/tap2do.py` wraps each pgTAP file in a DO block that always ends with an exception, so nothing is committed; run through `supabase db query --linked`. Tests must not assume an empty database (filter on the test's own ids).
- **Pending "add to notebook" action**: the claim URL `/r/{token}/ajouter` is carried as `?next=` through Supabase (inside the e-mail link, the code form, Google's redirect) and onboarding. No localStorage. `claim_share()` adds the entry with `received_from` and creates the friendship.
- **Public share page** reads with the service role (`getPublicShare`), exposing only that recipe, the sender's first name/avatar and first names along the genealogy. Never indexed.
- **OG images**: `next/og` cannot read WebP, so photos are converted to JPEG with `sharp` (direct dependency). Fonts are static TTFs in `src/assets/fonts`. Colours come from `OG_COLORS` in `src/lib/theme.ts` (checked against tokens).
- **Redirects use the request Host header** (`requestOrigin`), so a phone on the LAN or a deploy preview is never sent to `localhost`/`0.0.0.0`.
- **Supabase security advisor**: remaining warnings are intended — `claim_share`, `my_recipe_genealogy`, `recipe_reach`, `are_friends` are callable by signed-in users and check access themselves. No passwords are used, so leaked-password protection is irrelevant.
- **Add-recipe flow (phase 3a)**: `/ajouter` → `POST /api/ajouter/brouillon` → `RecipeDraft` (`src/lib/ai/schema.ts`, shared with the future MCP connector) → review with one-tap answers → `saveRecipe`. Providers implement `AiProvider` (`src/lib/ai/provider.ts`); `getAiProvider()` returns null until "Sign in with ChatGPT" access is granted (its OAuth docs are not public yet, so nothing is guessed). `fakeProvider` (AI_FAKE_PROVIDER=1, dev/e2e only) drives development and the Playwright journey. One retry on unusable output, then `invalid_output`.
- **Link import without AI**: schema.org/Recipe JSON-LD (`src/lib/recipes/jsonld.ts`); falls back to the AI only when one is connected. Pages are fetched by `fetchPage` (http/https, public IPs only at every redirect, 8 s, 2 MB, HTML only) against SSRF.
- **Favourites and "déjà fait"**: `notebook_entries.favorite_at` (personal heart, `setFavorite`); cook count and last date come from the user's own `cooks` rows (`src/lib/recipes/cooked.ts`), nothing new stored. Notebook filters « Favoris » and « Pas faite depuis longtemps » (cooked, last time ≥ 90 days ago, oldest first).
- **Video import (Instagram, TikTok, YouTube)**: `readVideoPost` (`src/lib/recipes/video-post.ts`) reads the text under the video, never the video. Instagram: public page `og:description`. TikTok: page rehydration JSON (`webapp.video-detail`, oEmbed no longer gives the caption); line breaks come back flattened into runs of spaces, restored before parsing. YouTube: **Data API v3** (`YOUTUBE_API_KEY` in `/opt/mcp-popote/app.env`), because reading YouTube pages from the VPS failed 4 times out of 6 (2026-12-22); without the key, `youtube_unavailable`. All three go through `recipeFromCaption` (`src/lib/recipes/caption.ts`, also handles flattened lists and inline numbered steps), then the AI when connected, else `video_no_recipe` / `video_unreadable`, or `photos_no_recipe` for an Instagram photo or carousel (`isInstagramPhotoPost`: the text inside pictures is read only from screenshots the user adds). A text with ingredients but no method is imported without steps (`problem: "partial"`), and the review screen asks the cook to write them before saving (user decision, 2026-12-28). Missing steps are filled without AI (user decision, 2026-12-28): `findSteps` (`source-site.ts`, `site-match.ts`) looks the recipe up on the author's own site (`RECIPE_SITES`, Jow for now, through its public sitemap): same ingredients → its steps are used, close → only proposed. Else `ScreenshotButton` reads screenshots on the device (`src/lib/ocr.ts`, Tesseract, files copied to `public/ocr` by `scripts/copy-ocr.mjs`); pictures are not uploaded. Instagram gives no video without an account: never use a user's session to get it. Android share sheet: manifest `share_target` → `/ajouter?url=…` imports right away (iPhone Safari has no share target).
- **Ingredient catalogue**: closed list of 44 keys (36 ingredients + 8 family generics) in `src/lib/recipes/ingredient-catalog.ts`, each with a `g-{key}` picto, family, aisle and tint. Manual entry and JSON-LD guess keys from names; the AI must pick from the list.
- **Anti-abuse**: `ai_rate_check()` (service role) allows 10 AI requests/min/user (20 link fetches).
- **Signed-in e2e** create throwaway users through the admin API when `.env.local` has real keys (`tests/e2e/helpers.ts`), and delete them; in CI they are skipped.
- **MCP connector (phase 3b)**: `/mcp` (mcp-handler 2 + @modelcontextprotocol/server 2), tools `popote_list_categories`, `popote_list_ingredient_keys`, `popote_create_recipe` (input = the shared draft schema). OAuth 2.1 is the **Supabase Auth OAuth server** (dynamic client registration, PKCE); `/mcp` only verifies the bearer token with `getClaims(token)` and calls Supabase as the user (RLS applies). Metadata at `/.well-known/oauth-protected-resource/mcp` (resource = `{origin}/mcp`). OAuth issuer `https://api.kristof.works` (metadata announces the Supabase origin); the consent page is the shared one at `https://kristof.works/oauth/consent`, so Popote's own `/oauth/consent` is unused on the VPS. Supabase clients pass `db: { schema: DB_SCHEMA }` (`src/lib/supabase/schema.ts`). Tool results link to `/recette/{id}?photo=1`, which invites to add the dish photo.
- **PWA (phase 4)**: hand-written `public/sw.js` instead of Serwist (Serwist's Turbopack mode serves the worker through a generated route with its own scope rules; our caching rules for personal pages are simpler to state by hand). Network-first for the notebook and recipe pages (kept offline, max 60), cache-first for build assets, icons and photos (max 80), RSC payloads network-only (Next falls back to a full navigation offline), auth/API/MCP never cached, caches cleared on sign-out. Offline fallback `/hors-ligne`. Registered in production only. Bump `VERSION` in `sw.js` to drop old caches.
- **Install**: Android/Chrome uses `beforeinstallprompt` with our own button; iPhone gets a two-step Safari guide; the banner (signed-in, not installed) stays away 14 days once closed (localStorage, optional). After adding a recipe from a share link, the install offer appears.
- **Web Push**: VAPID keys in env (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`); `push_subscriptions` per device. Sent with `after()`: friends when a recipe is created (app or MCP), the sender when someone adds their shared recipe. On iPhone, push works only in the installed app (iOS 16.4+): the UI says so instead of offering a dead button.
- **Hosting moved to Vercel** (2026-10-05): Netlify's free plan blocked deploys after its monthly credits ran out, and its functions ran in the US far from Supabase (EU). Vercel runs functions in Paris (`regions: ["cdg1"]`): ~0.1 s server responses instead of ~0.5 s. Headers (security, `sw.js` no-cache) live in `next.config.ts` so they work on any host. Pages still load data in one parallel round trip, layouts never block, `loading.tsx` skeletons show instantly, `staleTimes.dynamic = 30`. **Superseded on 2026-12-10**: moved to the VPS (same region as the database, one host for all the user's apps).
- **TypeScript 6.0, not 7.0**: typescript-eslint 8.x supports `<6.1`. Revisit when it supports TS 7.
- **ESLint 9.39**: ESLint 10 crashes `eslint-plugin-react` bundled with `eslint-config-next` 16.3.
- **Tailwind v4** chosen over CSS Modules (user decision), locked down to tokens.
- **Radius token names** are `--rayon-*` in `tokens.css` so Tailwind's `--radius-*` theme keys can point to them without a self-reference.
- The mockup still holds v3 names/values (`--cerise`, `--papier` #F6F2EC, Shantell Sans) overridden by v4: **the brief wins** (`--tomate`, `--fond` #F7F2EA, Bricolage Grotesque). Sprite illustrations were recoloured accordingly.
- Accessibility adjustments vs mockup: unchecked ingredient tick ring uses `encre-3` (3:1 non-text contrast) instead of `trait`; checked tiles don't fade text to 60% (would fail AA); text buttons, active tab use `tomate-dark`.
- Icon buttons are 48px (mockup: 44) to meet the 48px target rule.
- **AI is the user's own subscription, optional** (user decision, 2026-10-04): Popote pays for no AI call and stores no API key. ChatGPT: "Sign in with ChatGPT" button in-app (plan usage, OAuth), hidden until OpenAI grants access (waitlist; repo stays private for now). Claude: Anthropic forbids subscription use in third-party apps, so a Popote MCP connector added in the Claude app (also usable from ChatGPT). No personal API keys, no monthly quota; manual entry and JSON-LD link import work without AI. Brief §5 is the reference.
- `netlify.toml` and Vercel are leftovers; production is the VPS. Never set `AI_FAKE_PROVIDER` in production env (`/opt/mcp-popote/app.env`).

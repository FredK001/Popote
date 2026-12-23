<p align="center">
  <img src="docs/readme/banner.jpg" alt="Popote : ton carnet de recettes, partagé avec tes copains" width="100%">
</p>

<p align="center">
  <a href="https://popote.kristof.works"><b>popote.kristof.works</b></a>
</p>

<p align="center">
  <a href="https://github.com/FredK001/Popote/actions/workflows/ci.yml"><img src="https://github.com/FredK001/Popote/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/FredK001/Popote/actions/workflows/deploy-vps.yml"><img src="https://github.com/FredK001/Popote/actions/workflows/deploy-vps.yml/badge.svg" alt="Déploiement"></a>
  <img src="https://img.shields.io/badge/Next.js-16-2a1e19?logo=nextdotjs&logoColor=white" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React-19-2a1e19?logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-strict-2a1e19?logo=typescript&logoColor=white" alt="TypeScript strict">
  <img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-2a1e19?logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/PWA-installable%20%26%20hors%20ligne-c7381f" alt="PWA">
  <img src="https://img.shields.io/badge/accessibilit%C3%A9-WCAG%20AA-4c6b48" alt="WCAG AA">
</p>

---

**Popote** est un carnet de recettes social, pensé pour le téléphone. Chacun garde ses recettes dans son carnet : celle de la tarte de Mamie, les lasagnes des anniversaires, le houmous du vendredi soir. Tu envoies une recette à un copain par un simple lien, il l'ajoute à son carnet d'un geste, même s'il n'a pas encore de compte. Et la recette garde la trace de son voyage, de carnet en carnet.

Pas de pub, pas de fil infini, pas de recettes sponsorisées : juste tes recettes et celles de tes proches.

## En images

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/readme/carnet.jpg" alt="Le carnet : recettes ouvertes récemment, filtres Favoris et Pas faite depuis longtemps"><br><b>Ton carnet</b><br><sub>Classé par catégories, avec tes favoris et ce que tu n'as pas fait depuis longtemps.</sub></td>
    <td align="center" width="33%"><img src="docs/readme/recette.jpg" alt="Fiche recette : origine, nombre de fois faite, temps, difficulté, parts"><br><b>La fiche recette</b><br><sub>Origine, nombre de fois où tu l'as faite, parts ajustables en un toucher.</sub></td>
    <td align="center" width="33%"><img src="docs/readme/partage.jpg" alt="Page de partage ouverte sans compte : Julie t'envoie sa recette"><br><b>Partagée par un lien</b><br><sub>Ton copain l'ouvre sans compte et l'ajoute à son carnet en 10 secondes.</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/readme/ajouter.jpg" alt="Ajouter une recette : photo, voix, lien ou en vrac"><br><b>Ajouter une recette</b><br><sub>Une photo de fiche, un lien, une vidéo Instagram, TikTok ou YouTube, ou à la main.</sub></td>
    <td align="center"><img src="docs/readme/courses.jpg" alt="Liste de courses rangée par rayon"><br><b>La liste de courses</b><br><sub>Les ingrédients d'une recette, rangés par rayon.</sub></td>
    <td align="center"><img src="docs/readme/copains.jpg" alt="Fil des copains : Julie a fait une recette, Julie a publié une recette"><br><b>Tes copains</b><br><sub>Ce qu'ils publient et ce qu'ils cuisinent.</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/readme/une.jpg" alt="À la une : défi du mois Douceurs de fête"><br><b>À la une</b><br><sub>Le défi du mois et les recettes proposées par la communauté.</sub></td>
    <td align="center"><img src="docs/readme/profil.jpg" alt="Profil : badges et notifications"><br><b>Ton profil</b><br><sub>Des badges qui suivent ta cuisine, des notifications quand un copain publie.</sub></td>
    <td align="center" valign="middle">
      <br>
      <b>Installe-la</b><br>
      <sub>Sur Android, un bouton « Installer ».<br>Sur iPhone, Safari puis « Sur l'écran d'accueil ».<br>Ton carnet reste lisible hors ligne.</sub>
      <br><br>
      <a href="https://popote.kristof.works"><b>Ouvrir Popote →</b></a>
    </td>
  </tr>
</table>

## Ce que fait Popote

| | |
|---|---|
| **Le carnet** | Catégories (plats, entrées, desserts, apéro, brunch, et les tiennes), recherche, favoris, « Pas faite depuis longtemps », nombre de fois où tu as fait chaque recette. |
| **Le partage** | Un lien par recette. La page s'ouvre sans compte, et « Ajouter à mon carnet » suit la personne à travers l'inscription. Ajouter une recette reçue crée l'amitié. |
| **La généalogie** | Chaque recette sait d'où elle vient (« Origine : Mamie Odette, 1974 ») et par quels carnets elle est passée. |
| **L'import** | Liens de sites de recettes (lecture schema.org, sans IA), légendes de vidéos Instagram, TikTok et YouTube, partage direct depuis Android. |
| **En cuisine** | Mode cuisine pas à pas avec minuteurs, parts recalculées, ingrédients à cocher. |
| **Les courses** | Liste privée rangée par rayon, alimentée depuis une recette. |
| **Frigo vide** | Tu dis ce que tu as sous la main, Popote cherche dans ton carnet et dans celui de tes copains. |
| **Entre copains** | Fil d'activité, « Je l'ai faite ! » avec photo, défi du mois, recettes « À la une » (seulement celles que leur auteur propose). |
| **L'appli** | PWA installable, hors ligne pour le carnet et les recettes, notifications push. |

## Ton IA, si tu veux

Popote marche entièrement sans IA : saisie à la main, import de liens et de vidéos. Elle ne paie aucun appel d'IA et ne stocke aucune clé.

Si tu as un abonnement **Claude** ou **ChatGPT**, branche le **connecteur Popote** (serveur MCP sur `/mcp`, OAuth 2.1). Tu envoies à ton assistant la photo d'une fiche écrite à la main ou d'une page de livre, il la recopie proprement dans ton carnet. Il sait aussi répondre à « qu'est-ce que je cuisine avec ce qu'il y a dans mon frigo ? » en fouillant tes recettes et celles de tes copains.

## Sous le capot

| Couche | Choix |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript 6 strict |
| Style | Tailwind CSS 4 entièrement piloté par des jetons de design ; palette, ombres et rayons par défaut désactivés |
| Données | Supabase auto-hébergé : Postgres 17, Auth (lien magique, code à 6 chiffres, Google), Storage |
| Sécurité | Row Level Security sur chaque table, testée avec pgTAP ; imports protégés contre le SSRF ; limite d'appels par utilisateur |
| Connecteur IA | `mcp-handler` + SDK MCP, OAuth 2.1 du serveur Supabase (enregistrement dynamique, PKCE) |
| Hors ligne | Service worker écrit à la main : réseau d'abord pour le carnet, cache d'abord pour les photos |
| Notifications | Web Push (VAPID) |
| Hébergement | Image Docker (Next standalone) sur un VPS OVH derrière Caddy, déployée par GitHub Actions à chaque push sur `main` |

```mermaid
flowchart LR
  T["Téléphone<br/>PWA installée"] -->|HTTPS| C["Caddy"]
  A["Claude / ChatGPT"] -->|MCP + OAuth 2.1| C
  C --> N["Next.js<br/>conteneur Docker"]
  N -->|"RLS, en tant que l'utilisateur"| S[("Supabase<br/>schéma popote")]
  N -->|Web Push| T
  G["GitHub Actions"] -->|"image ghcr.io"| N
```

### Soigné jusque dans les détails

- **Design system verrouillé** : aucune couleur, aucun rayon, aucune ombre en dur dans les composants. Un test (`design-guard`) le vérifie à chaque commit. Composants faits maison, tous visibles sur `/design-system`.
- **Accessibilité** : chaque paire texte/fond est testée (contraste AA 4,5:1), cibles tactiles de 48 px minimum, focus toujours visible, animations coupées avec `prefers-reduced-motion`, parcours vérifiés avec axe.
- **Tests** : Vitest pour la logique, Playwright en 390 × 844 pour les parcours, pgTAP pour les règles d'accès de la base. Tout tourne dans la CI.

## Démarrer

```bash
nvm use                       # Node 22
npm install
cp .env.example .env.local    # puis remplis les clés
npm run dev                   # http://localhost:3000
```

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run lint` | ESLint |
| `npm run typecheck` | Types des routes Next + `tsc` |
| `npm test` | Tests unitaires (contraste, design guard, logique) |
| `npm run build && npm run e2e` | Parcours Playwright sur le build de production |

La base de données est un Supabase distant (pas de Docker en local) : les migrations vivent dans `supabase/migrations/`, les tests RLS dans `supabase/tests/database/`, et la CI les fait tourner.

## Dans le dépôt

```
src/app/            routes (carnet, recette, ajouter, courses, frigo, copains, /mcp…)
src/components/ui/  composants maison du design system
src/lib/            recettes, import, IA, PWA, clients Supabase
src/messages/fr.ts  tous les textes de l'interface
src/styles/         jetons de design
supabase/           migrations et tests pgTAP
tests/              Vitest et Playwright
design/             maquette de référence
```

Pour aller plus loin : le brief produit [`popote-prompt-claude-code.md`](popote-prompt-claude-code.md), les conventions et décisions [`CLAUDE.md`](CLAUDE.md), la maquette [`design/popote-v4-ingredients.html`](design/popote-v4-ingredients.html).

## Crédits

Les captures montrent un carnet de démonstration. Photos des plats sous licence CC0, via Wikimedia Commons : tarte aux pommes par Renhour48, lasagnes par Sitty1104, houmous par Benoît Prieur, pancakes par Brigitte Tohm, velouté par Cala.

<p align="center"><sub>Fait avec amour et beaucoup de beurre.</sub></p>

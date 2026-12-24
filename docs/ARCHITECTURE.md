# Architecture

DÉBRIEF est une application monopage en TypeScript, sans dépendance d'exécution, livrée en un seul fichier HTML.

## De `src/` à `dist/`

```
src/index.html ──┐
src/styles/*.css ├─ scripts/build.mjs ──► dist/debrief.html (≈ 230 Ko, autonome)
src/fonts/*.woff2┤     • <link rel="stylesheet"> → <style> (police → data:font/woff2)
src/ui/app.ts ───┘     • <script src> → modules assemblés par esbuild, non minifiés
```

- `npm run build -- --check` reconstruit en mémoire et compare octet par octet avec `dist/` ; la CI échoue au moindre écart.
- `scripts/lib.mjs` porte aussi les contrôles : ressources externes et données personnelles.

## Un seul chemin vers l'écran

```
transcription ─► texte.ts ─► anonymiser.ts ─► prompt.ts ─► modèle ─► verifier.ts ─► calcul.ts ─► ui/
                                                             réponse      │
                                                             non fiable   └─► rejets, signalés
```

La réponse d'un modèle n'atteint l'interface qu'à travers `verifier.ts`. Règles, saisie manuelle, journal et analyse rouverte passent par la même exigence : une preuve, c'est-à-dire un tour, un début et une fin dans la transcription.

## Modules

| Fichier | Rôle |
|---|---|
| `types.ts` | vocabulaire commun, dont le format nego/1 |
| `texte.ts` | lecture des transcriptions, rôles, recherche d'une citation |
| `nombres.ts` | nombres en chiffres et en toutes lettres |
| `anonymiser.ts` | un jeton par forme écrite, pour un retour exact |
| `prompt.ts`, `ollama.ts` | consigne, schéma imposé, appel local ; refuse au lieu de tronquer |
| `verifier.ts` | citations, auteurs, nombres, doublons, liens entre lignes |
| `unites.ts` | analyse dimensionnelle : le produit doit donner des euros |
| `calcul.ts` | positions, écarts, reprises, bilans, rythme, points du mandat |
| `autopsie.ts` | accord signé, énumération des accords permis, meilleur accord et sa solidité |
| `pistes.ts` | contreparties à demander : mandat d'abord, usages ensuite |
| `nego.ts`, `session.ts` | fichiers lus et écrits |
| `naif.ts` | repérage par expressions régulières : brouillon hors ligne et plancher du banc d'essai |
| `evaluer.ts`, `cas.ts` | comparaison à la référence |
| `ui/` | interface, sans framework ; `frise.ts` dessine l'escalier en SVG |

## Calcul d'un coût

1. La position précédente de la même partie sur le même enjeu, ou une position de départ citée ou saisie.
2. L'écart, positif quand la partie cède.
3. Les facteurs, cités dans la transcription ou saisis à la main.
4. Le contrôle des unités : `EUR/licence/mois × licence × mois = EUR`. S'il reste une unité, le coût n'existe pas et l'interface demande la donnée qui manque.

Une ligne ambiguë ne change ni les positions ni les totaux. Un retrait reprend d'abord la dernière concession faite sur le même enjeu. L'arrondi n'a lieu qu'à l'affichage et sur le montant final.

## Autopsie de l'accord

1. Le terme signé : saisi à la main, donné par un journal, sinon le dernier mot dit sur l'enjeu, sinon une donnée citée (« un contrat de 12 mois »). S'il en manque un, rien n'est comparé.
2. L'énumération : 60 000 accords au plus ; au-delà, le pas des intervalles s'élargit. Limites et contreparties du mandat s'appliquent.
3. Le tri : au moins 2 points de mieux pour moi, au-dessus de ma réserve, et pas moins pour l'autre.
4. La solidité : 200 variantes des priorités de l'autre, chacune multipliée ou divisée au hasard (écart type de 0,6 en logarithme, graine fixe). L'accord retenu maximise gain × part des variantes où il lui convient encore. Le facteur 0,6 est un choix de conception, pas une mesure.

## Corriger

Chaque correction copie le registre dans l'historique, le modifie, puis recalcule tout. Le registre est petit : aucun calcul incrémental n'est nécessaire.

## Tests

| Fichier | Vérifie |
|---|---|
| `reference.test.ts` | les 12 cas : citations de référence valides, totaux posés à part retrouvés |
| `controle.test.ts` | 302 falsifications rejetées, attribution, nombres, unités, formats, masquage |
| `nego.test.ts` | mandat PARETO, journal MANDAT avec et sans citations, chaîne complète des trois outils, export et relecture |
| `autopsie.test.ts` | accord signé, meilleur accord comparé à une seconde énumération, contreparties symboliques |
| `ollama.test.ts` | échange avec un faux serveur, erreurs |
| `build.test.mjs` | `dist/` à jour, autonome, complet, sans trace personnelle |
| `e2e/` | parcours réels sur le fichier construit, en 1440 × 900 et en 390 × 844 tactile |

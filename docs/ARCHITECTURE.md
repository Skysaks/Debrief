# Architecture

DÉBRIEF est une application monopage en TypeScript, sans dépendance d'exécution, livrée en un seul fichier HTML.

## De `src/` à `dist/`

```
src/index.html ──┐
src/styles/*.css ├─ scripts/build.mjs ──► dist/debrief.html (≈ 205 Ko, autonome)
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

## Corriger

Chaque correction copie le registre dans l'historique, le modifie, puis recalcule tout. Le registre est petit : aucun calcul incrémental n'est nécessaire.

## Tests

| Fichier | Vérifie |
|---|---|
| `reference.test.ts` | les 12 cas : citations de référence valides, totaux posés à part retrouvés |
| `controle.test.ts` | 302 falsifications rejetées, attribution, nombres, unités, formats, masquage |
| `nego.test.ts` | mandat PARETO, journal MANDAT avec et sans citations, export et relecture |
| `ollama.test.ts` | échange avec un faux serveur, erreurs |
| `build.test.mjs` | `dist/` à jour, autonome, complet, sans trace personnelle |
| `e2e/` | parcours réels sur le fichier construit, en 1440 × 900 et en 390 × 844 tactile |

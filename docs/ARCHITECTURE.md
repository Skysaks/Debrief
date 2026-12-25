# Architecture

DÉBRIEF est une application en TypeScript, sans dépendance d'exécution, livrée en deux fichiers HTML autonomes : l'analyse et le suivi.

## De `src/` à `dist/`

```
src/index.html ──┐
src/styles/*.css ├─ scripts/build.mjs ──► dist/debrief.html (≈ 250 Ko, autonome)
src/fonts/*.woff2┤     • <link rel="stylesheet"> → <style> (police → data:font/woff2)
src/ui/app.ts ───┘     • <script src> → modules assemblés par esbuild, non minifiés
```

Une seconde page, `src/suivi.html` et `src/ui/suivi.ts`, donne `dist/suivi.html` par le même chemin. Elle partage le calcul, pas l'interface.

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
| `formats.ts` | fils d'e-mails, WhatsApp, .docx, .eml ; tout finit en transcription ordinaire |
| `texte.ts` | lecture des transcriptions, rôles, recherche d'une citation |
| `nombres.ts` | nombres en chiffres et en toutes lettres |
| `anonymiser.ts` | un jeton par forme écrite, pour un retour exact |
| `prompt.ts`, `ollama.ts` | consigne, schéma imposé, appel local ; refuse au lieu de tronquer |
| `verifier.ts` | citations, auteurs, nombres, doublons, liens entre lignes |
| `unites.ts` | analyse dimensionnelle : le produit doit donner des euros |
| `calcul.ts` | positions, écarts, reprises, bilans, rythme, points du mandat |
| `autopsie.ts` | accord signé, énumération des accords permis, meilleur accord et sa solidité |
| `compte-rendu.ts` | message à l'autre partie ; son type ne contient ni coût ni analyse |
| `habitudes.ts`, `fiche.ts` | constats par règles, fiche de progression sans script |
| `ecoute.ts`, `grille.ts`, `reperes.ts` | part de parole et questions, critères proposés et notes retenues, sujets repérés |
| `reprise.ts` | contrôles d'une phrase rejouée, formulation possible |
| `suivi.ts` | résumé d'une analyse et cumul de plusieurs |
| `csv.ts` | tableaux pour Excel, cellules désamorcées |
| `pistes.ts` | contreparties à demander : mandat d'abord, usages ensuite |
| `nego.ts`, `session.ts` | fichiers lus et écrits |
| `reperage.ts` | repérage par règles : analyse immédiate hors ligne, et plancher du banc d'essai |
| `suite.ts` | enjeux de la négociation suivante |
| `passage.ts` | d'un outil à l'autre, sans fichier |
| `evaluer.ts`, `cas.ts` | comparaison à la référence |
| `ui/` | interface, sans framework ; `frise.ts` dessine l'escalier en SVG et l'écrit en tableau |
| `ui/affichage.ts`, `ui/ecran.js` | aide, définitions et réglages d'affichage ([détail](#affichage-et-accessibilité)) |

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

## Reconnaître un fil d'e-mails

Un message commence à un en-tête « De : », à « Le … a écrit : » ou à leurs équivalents anglais, y compris quand la messagerie a coupé la ligne en deux. Les chevrons, signatures et mentions légales sont retirés, puis l'ordre est inversé : le plus récent est en haut. Il faut au moins deux auteurs, sinon le texte est lu comme une transcription. Les cas du dépôt, qui sont des transcriptions, ne sont jamais pris pour un fil (testé).

Un .docx est une archive : seul `word/document.xml` est extrait, avec une taille maximale après décompression.

## Repérer sans IA

`reperage.ts` tient la position de chaque partie sur chaque enjeu. L'unité d'un nombre et les mots voisins disent de quel enjeu il s'agit. Ensuite :

- un chiffre qui bouge vers l'autre est une concession, un chiffre qui revient en arrière une reprise ;
- le chiffre de l'autre accompagné d'un refus (« 40 euros, non ») n'est pas une position ;
- « si vous…, je… » reste en attente jusqu'à la réponse : concession si l'autre accepte, offre sinon ;
- un chiffre rapporté (concurrent, an dernier) ne compte pas, et offrir ce qui était « déjà compris » non plus.

La sortie suit le même contrôle que celle d'un modèle.

## D'un outil à l'autre

PARETO, MANDAT et DÉBRIEF en ligne partagent le site `skysaks.github.io`, donc le même stockage. `passage.ts`, identique dans les trois dépôts, y dépose un contenu, change de page, et l'autre outil le lit puis l'efface. Un dépôt vaut cinq minutes et pour un seul destinataire. Rien ne passe par l'adresse de la page, qui se retrouve dans les historiques. Ailleurs, un fichier prend le relais.

## Installable

`scripts/site.mjs` ajoute à la version en ligne un manifeste, des icônes et un cache. Le réseau passe d'abord, donc la dernière version s'affiche toujours ; le cache ne sert que hors ligne. Le fichier de `dist/` n'a pas besoin de tout cela.

## Cumuler sans tromper

Un total n'additionne que des concessions chiffrées, et l'écran compte à côté celles qui ne le sont pas. Une habitude se compte en nombre de négociations, pas en nombre de lignes : une affaire bavarde ne pèse pas plus qu'une autre.

## Corriger

Chaque correction copie le registre dans l'historique, le modifie, puis recalcule tout. Le registre est petit : aucun calcul incrémental n'est nécessaire.

## Tests

| Fichier | Vérifie |
|---|---|
| `reference.test.ts` | les 18 cas : citations de référence valides, totaux posés à part retrouvés |
| `controle.test.ts` | 490 falsifications rejetées, attribution, nombres, unités, formats, masquage |
| `nego.test.ts` | mandat PARETO, journal MANDAT avec et sans citations, chaîne complète des trois outils, export et relecture |
| `autopsie.test.ts` | accord signé, meilleur accord comparé à une seconde énumération, contreparties symboliques |
| `travail.test.ts` | formats reçus, message sans fuite, habitudes, tableaux, suivi, traitement d'un dossier |
| `ollama.test.ts` | échange avec un faux serveur, erreurs |
| `build.test.mjs` | `dist/` à jour, autonome, complet, sans trace personnelle |
| `e2e/` | parcours réels sur le fichier construit, en 1440 × 900 et en 390 × 844 tactile |

## Deux langues

Le français est la langue des sources. `ui/langue.ts`, identique dans les quatre dépôts, traduit ce qui s'affiche à partir de `src/langues/en.json` : un observateur remplace les textes et les attributs lus par une synthèse vocale au moment où la page change. Le reste du code n'en sait rien.

- **Des clés à trous.** « {} cédés, dont {} sans rien en retour. » couvre tous les montants ; les trous sont traduits à leur tour, les nombres passent au format anglais.
- **Rien d'oublié.** `scripts/textes.mjs` relève chaque texte visible des sources. `npm run verify` échoue s'il manque une traduction, ou s'il y en a une de trop. Les tests ouvrent ensuite chaque écran en anglais et y cherchent du français.
- **Une adresse par langue.** `?lang=en` ou `?lang=fr` ; sinon le dernier choix, sinon la langue du navigateur.

Les trois exemples ont une version anglaise (`donnees/cas-en/`) ; `tests/anglais.test.ts` vérifie qu'elle donne le même registre et les mêmes montants. Les paroles citées portent leur langue et ne sont jamais traduites.

## Affichage et accessibilité

`ui/ecran.js`, `ui/affichage.ts`, `styles/20-affichage.css` et `tests/e2e/a11y.mjs` sont identiques dans PARETO, MANDAT, DÉBRIEF et RECETTE.

- **Tailles en `rem`.** Le réglage de la page et celui du navigateur agissent donc sur tout, dessins compris (`echelleTexte`).
- **Des classes à la place des requêtes de largeur.** Une `@media (max-width)` ignore la taille du texte : à 145 %, un écran de 1 280 px n'en vaut plus que 880. `ecran.js` pose sur `<html>` les classes `e340` à `e1180` en divisant la largeur par l'échelle du texte. Il s'exécute dans l'en-tête, après les styles, pour éviter un premier affichage faux.
- **`--bord` et `--trait` (ou `--filet`).** Le premier entoure ce qui se manipule et tient 3:1 sur le fond ; le second ne fait que séparer.
- **Le focus après un rendu.** Chaque commande recréée porte un identifiant stable, et `afficher` lui rend le focus.

Ce qui est vérifié, et ce qui ne l'est pas : [ACCESSIBILITE.md](ACCESSIBILITE.md).

# DÉBRIEF — l'autopsie d'une négociation

[![CI](https://github.com/Skysaks/Debrief/actions/workflows/ci.yml/badge.svg)](https://github.com/Skysaks/Debrief/actions/workflows/ci.yml)

> **EN** — A post-mortem for negotiations: a transcript goes in, a concession ledger comes out — who gave up what, when, in exchange for what, at what cost. AI spots, code checks every quote and does all the maths. Full English version: [README.en.md](README.en.md).

**Démonstration** : [skysaks.github.io/Debrief](https://skysaks.github.io/Debrief/) · fichier autonome : [`dist/debrief.html`](dist/debrief.html) (à télécharger et ouvrir, hors ligne, sans installation).

![DÉBRIEF sur ordinateur : 12 480 € cédés, dont 9 600 € sans contrepartie, et la frise en escalier](docs/captures/index-bureau.png)

> © 2026 Florian Iglesias — Tous droits réservés. Dépôt public à titre de portfolio uniquement : aucune licence n'est concédée. Voir [LICENSE](LICENSE).

## Le principe

Les outils d'analyse d'appels notent le vendeur. DÉBRIEF chiffre ce qui a été cédé sans contrepartie, et refuse d'afficher ce qu'il ne peut pas prouver.

- **L'IA repère, le code vérifie et calcule.** Chaque ligne doit porter une citation retrouvée mot pour mot dans la transcription, prononcée par la bonne partie. Sinon elle est rejetée et signalée.
- **Aucune estimation.** Une donnée manque ? La ligne affiche « non chiffrable » et dit laquelle.
- **Un meilleur accord existait-il ?** Avec un mandat [PARETO](https://github.com/Skysaks/Pareto), l'outil compare l'accord signé à tous ceux qui étaient permis.
- **Tout se corrige en un geste**, avec recalcul immédiat et annulation.

| Ordinateur | Téléphone |
|---|---|
| ![Le registre et la transcription côte à côte](docs/captures/registre.png) | <img src="docs/captures/index-mobile.png" alt="DÉBRIEF sur téléphone" width="260"> |

![L'accord signé vaut 23, sous la réserve de 30 ; un accord à 39 était possible](docs/captures/autopsie.png)

## Essayer

La démonstration contient trois négociations fictives. Les exemples, la saisie manuelle et tous les calculs fonctionnent hors ligne.

Pour l'extraction par un modèle local, avec [Ollama](https://ollama.com) :

```bash
ollama pull gemma4:12b     # 8 Go ; gemma4:e4b (6,6 Go) si le Mac sature
npm ci
npm run dev                # http://localhost:5173
```

La version en ligne ne peut pas joindre Ollama. Le mode « Copier / coller » y prépare le prompt masqué et accepte la réponse de n'importe quel assistant, sans clé API.

En ligne de commande : `npm run extraire -- appel.txt --modele gemma4:12b`

## Comment ça marche

| Étape | Qui | Fichier |
| --- | --- | --- |
| Lire la transcription (texte, WebVTT, SRT), attribuer les rôles | code | `src/texte.ts` |
| Masquer noms, e-mails, téléphones, comptes, adresses | code | `src/anonymiser.ts` |
| Repérer offres, concessions, contreparties, refus, engagements, retraits | modèle | `src/prompt.ts` |
| Contrôler citations, auteurs et nombres | code | `src/verifier.ts` |
| Vérifier que les unités se réduisent à des euros | code | `src/unites.ts` |
| Calculer coûts, reprises, part sans contrepartie, vitesse, taille | code | `src/calcul.ts` |
| Proposer une contrepartie qui aurait pu être demandée | règles | `src/pistes.ts` |
| Comparer l'accord signé aux accords permis par le mandat | code | `src/autopsie.ts` |

**Le contrôle des citations.** Seules les différences de saisie sont tolérées : forme des apostrophes, guillemets et tirets, nombre d'espaces. Casse, accents, ponctuation et mots doivent être identiques. Le texte affiché est découpé dans la transcription, jamais recopié depuis la réponse du modèle. Un nombre absent de la citation est effacé.

**Le coût d'une concession.** Écart avec la position précédente de la même partie, multiplié par des facteurs cités ou saisis : 3 € × 120 licences × 12 mois = 4 320 €. Si le produit ne donne pas des euros, il n'y a pas de montant.

**Un retour en arrière** reprend d'abord la dernière concession faite sur le même enjeu.

**La valeur d'une contrepartie.** Ce qui a été obtenu est compté dans la même unité que ce qui a été cédé : en points si un mandat le permet, sinon en euros. Sous un quart de la valeur cédée, la contrepartie est signalée comme symbolique.

**L'autopsie de l'accord.** Chaque terme signé est lu dans l'échange, avec sa citation, ou saisi. Le code énumère ensuite tous les accords que le mandat autorisait et garde ceux qui valaient mieux pour vous sans valoir moins pour l'autre. Comme les priorités de l'autre sont une estimation, chaque candidat est rejoué sur 200 variantes de ces priorités : l'outil retient celui dont le gain résiste le mieux, et affiche dans quelle part des variantes il lui convenait encore.

## Résultats

### Extraction

Douze transcriptions fictives, chacune avec un registre de référence. Huit servent au réglage, quatre sont restées à l'écart jusqu'au test final.

| Moteur | Lot | Précision, concessions | Rappel, concessions | Précision, toutes lignes | Rappel, toutes lignes | Citations rejetées | Coûts exacts |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Règles sans IA | réglage (8) | 86 % (12/14) | 63 % (12/19) | 89 % | 69 % | 0 % | 1 cas sur 8 |
| Règles sans IA | test (4) | 75 % (3/4) | 38 % (3/8) | 88 % | 54 % | 0 % | 1 cas sur 4 |
| `gemma4:12b` | les deux | **non mesuré** | | | | | |

**Aucun modèle de langage n'a encore été mesuré.** L'environnement de développement n'avait pas accès à Ollama. Les règles sans IA sont le plancher : un modèle qui ne les dépasse pas ne sert à rien. Leur 0 % de citations rejetées ne prouve rien, puisqu'elles recopient la transcription. Pour remplir la ligne manquante :

```bash
npm ci
npm run banc -- --modele gemma4:12b               # réglage, à répéter
npm run banc -- --modele gemma4:12b --lot test    # une seule fois, prompt figé
```

Le détail, erreur par erreur, est écrit dans `resultats/`. Une concession ambiguë prise pour ferme compte comme une erreur. Les lectures défendables, listées dans chaque cas avant tout essai (`toleres`), ne comptent ni pour ni contre.

### Contrôle et calcul

| Vérification | Résultat |
| --- | --- |
| Citations de référence falsifiées (mot altéré, supprimé, ajouté, nombre changé) | 302 rejetées sur 302 |
| Lignes attribuées à la mauvaise partie | toutes rejetées |
| Totaux des 12 cas, posés sans passer par le code | 12 retrouvés sur 12 |
| Meilleur accord, comparé à une énumération écrite à part | même liste d'accords permis, mêmes valeurs |
| Chaîne complète : mandat PARETO, négocié par MANDAT, relu ici | termes signés retrouvés |

`npm test` rejoue tout.

## Échecs constatés

Ceux des règles sans IA, sur les cas pièges :

- **Fausse concession** : « je vous offre le déplacement », déjà compris dans le prix, est compté comme un cadeau (cas 04), et les places de gala aussi (cas 09).
- **Concession implicite** : « On fera comme vous avez l'habitude » (05) et « Alors on fera pareil » (10) passent inaperçus.
- **Retour en arrière** : « Je ne peux pas maintenir 8 800, on repart sur 9 200 » est lu comme un refus (10).
- **Coûts** : presque toujours faux, car les règles ne relèvent ni quantités ni durées.

Un bug trouvé par les totaux de référence : la part restante après une reprise était arrondie avant multiplication, d'où 979,9998 € au lieu de 980 €. Corrigé.

## Limites

- **Des transcriptions fictives sont plus propres que de vrais appels.** Pas d'hésitations, de coupures, de paroles superposées ni d'erreurs de reconnaissance vocale. Attendez-vous à de moins bons résultats sur du réel.
- **Douze cas, c'est peu.** Sur le lot de test, une seule concession change le rappel de 12 points.
- **Même source pour les cas, le prompt et les règles.** Le lot de test est donc moins indépendant qu'il ne le paraît. Une relecture des registres par une seconde personne manque encore.
- **Une citation exacte ne prouve pas l'interprétation.** Le contrôle garantit que la phrase existe et qui l'a dite, pas qu'il s'agit d'une concession. D'où la correction manuelle.
- **Le coût n'est pas une perte de marge.** Il part de la position d'ouverture : ouvrir plus haut gonfle les montants cédés.
- **Les coûts se calculent un par un.** Si le volume change en cours de route, le total peut s'écarter du contrat final.
- **Le lien concession / contrepartie reste binaire dans les totaux.** Une contrepartie symbolique sort encore une concession du « sans contrepartie », mais elle est signalée dès que sa valeur est calculable.
- **« Un meilleur accord existait » ne veut pas dire « il aurait été accepté ».** Le calcul repose sur votre mandat et sur une estimation de l'autre. Sans estimation dans le mandat, l'outil n'annonce rien.
- **Les pistes sont des usages de négociation**, pas des prédictions.
- **Longueur** : environ 26 000 caractères en local, soit une demi-heure d'échange. Au-delà, l'outil refuse plutôt que de tronquer.
- **Euros uniquement.**
- **Tests automatiques sur Chromium** (bureau et mobile émulé) ; Safari et Firefox ne sont pas couverts par la CI.

## Données et RGPD

- Aucun vrai appel dans ce dépôt ni dans la démo. `.gitignore` écarte les fichiers de transcription.
- La page n'enregistre rien. Sa politique de sécurité n'autorise qu'une adresse : l'Ollama de la machine.
- Le masquage est une **pseudonymisation**. Le contenu d'une négociation peut suffire à reconnaître une affaire : le texte masqué reste une donnée personnelle.
- Il repose sur des règles : un nom en début de phrase peut lui échapper. L'interface liste les mots douteux avant l'envoi.
- En mode « Copier / coller », la transcription masquée part chez l'assistant que vous choisissez.
- **Avant d'analyser un vrai appel**, informez les participants de l'enregistrement, de la transcription, de l'analyse, de leur but et de leur durée de conservation, et permettez-leur de s'y opposer. En entreprise, les représentants du personnel sont consultés avant. Voir la [CNIL](https://www.cnil.fr/fr/lecoute-et-lenregistrement-des-appels-sur-le-lieu-de-travail). Ce rappel n'est pas un avis juridique.

## Format nego/1

DÉBRIEF lit et écrit le format commun à MANDAT (agent de négociation) et PARETO (concepteur d'offres), sans clé ajoutée.

- Un **mandat PARETO** ajoute un coût en points d'utilité, les dépassements de limites, les contreparties que le mandat exigeait et l'autopsie de l'accord.
- Un **journal MANDAT** devient un registre. Depuis la version 1.1, MANDAT y joint ses propres messages. Dans un journal plus ancien, collez aussi la transcription : le code y retrouve les phrases, sinon ces lignes sont rejetées.

La lecture retenue, point par point, et ce que le format ne transporte pas : [docs/FORMAT.md](docs/FORMAT.md).

## Hypothèses retenues

- Une proposition « si vous…, je… » acceptée est une concession ; refusée, elle reste une offre.
- Accepter un chiffre moins bon que sa dernière position est une concession.
- Les trois moments les plus coûteux incluent les concessions échangées.
- Un mois vaut un douzième d'année, un jour 1/365.

## Construire et tester

Node 22.18 ou plus (voir `.nvmrc`). Aucune dépendance d'exécution ; TypeScript, esbuild et Playwright ne servent qu'au développement.

```bash
npm ci
npm run dev        # http://localhost:5173, reconstruit à chaque modification de src/
npm run build      # src/ → dist/debrief.html (fichier unique, police embarquée)
npm run verify     # aucune ressource externe, budget de taille, aucune donnée personnelle
npm test           # typage, citations, calcul, format, parcours bureau et mobile
npm run banc       # banc d'essai ; --modele et --lot en option
npm run captures   # régénère docs/captures/
```

La CI rejoue tout à chaque push, banc d'essai excepté : `dist/` doit correspondre exactement aux sources, sinon elle échoue.

## Structure du dépôt

```
src/
  index.html            gabarit : en-tête, coquille de l'interface, feuilles et point d'entrée
  *.ts                  lecture, masquage, contrôle, unités, calcul, pistes, nego/1
  ui/                   interface, sans framework
  styles/ fonts/        feuilles de style, police Inter (woff2, sous-ensemble latin)
dist/debrief.html       fichier construit, autonome
donnees/cas/            12 transcriptions fictives et leur registre de référence
donnees/nego/           un mandat et un journal fictifs
resultats/              mesures du banc d'essai
scripts/                build, vérification, serveur, captures, site GitHub Pages, banc d'essai
tests/                  citations, calcul, format, intégrité du build, parcours de bout en bout
docs/                   architecture, format, captures, licence de la police
```

Détail des modules et du calcul : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Licence

© 2026 Florian Iglesias — Tous droits réservés / All rights reserved ([LICENSE](LICENSE)). La police Inter reste sous SIL Open Font License 1.1 ([docs/licences/](docs/licences/)). Signalement des failles : [SECURITY.md](SECURITY.md). Contributions : [CONTRIBUTING.md](CONTRIBUTING.md).

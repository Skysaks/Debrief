# DÉBRIEF — ce que vous avez cédé, quand, et contre quoi

[![CI](https://github.com/Skysaks/Debrief/actions/workflows/ci.yml/badge.svg)](https://github.com/Skysaks/Debrief/actions/workflows/ci.yml)

> **EN** — A post-mortem for negotiations: a transcript, an email thread or a chat goes in; a concession ledger comes out, with a proven quote on every line, a recap to send and a coaching sheet. AI spots, code checks and does all the maths. Interface in English too. Full English version: [README.en.md](README.en.md).

| | |
|---|---|
| **[Analyser un échange](https://skysaks.github.io/Debrief/)** | Fichier autonome : [`dist/debrief.html`](dist/debrief.html), à télécharger et ouvrir hors ligne |
| **[Suivre plusieurs négociations](https://skysaks.github.io/Debrief/suivi.html)** | Ce qui revient d'une affaire à l'autre. Fichier : [`dist/suivi.html`](dist/suivi.html) |

**[Guide d'utilisation](docs/GUIDE.md)** · [Méthode, résultats et échecs](docs/METHODE.md) · [Accessibilité](docs/ACCESSIBILITE.md) · [Journal des modifications](CHANGELOG.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/captures/index-bureau.png">
  <img src="docs/captures/demo.webp" alt="Film de DÉBRIEF : 12 480 € cédés dont 9 600 € sans rien en retour, la frise, le registre et ses citations, le message à envoyer" width="100%">
</picture>

<!-- suite -->
Quatre outils qui se suivent, et marchent chacun seuls :

| Préparer | Négocier | Analyser | Recetter |
|:--:|:--:|:--:|:--:|
| [PARETO](https://github.com/Skysaks/Pareto)<br>trois offres qui se valent pour vous | [MANDAT](https://github.com/Skysaks/Mandat)<br>sans dépasser ce qui a été autorisé | **DÉBRIEF**<br>ce qui a été cédé, preuves citées | [RECETTE](https://github.com/Skysaks/Recette)<br>l'agent IA avant de lui confier l'échange |
<!-- /suite -->

> © 2026 Florian Iglesias — Tous droits réservés. Dépôt public à titre de portfolio uniquement : aucune licence n'est concédée. Voir [LICENSE](LICENSE).

## À quoi ça sert

Après une négociation, on se souvient du prix signé. On oublie la formation offerte au onzième échange, et les deux remises accordées de suite. DÉBRIEF les retrouve, les chiffre et cite la phrase.

| Vous voulez | Vous obtenez |
|---|---|
| **Comprendre une négociation** | Chaque concession, son coût, sa contrepartie ou son absence, et sa citation |
| **Écrire le compte rendu** | Un message prêt à envoyer : ce qui est convenu, ce qui reste à confirmer, les prochaines étapes |
| **Préparer la suivante** | Ce que vous aviez demandé devient l'objectif, ce que vous avez signé devient la limite |
| **Progresser, ou faire progresser quelqu'un** | Une grille de relecture remplie avec les faits, que vous corrigez ; une fiche à imprimer |
| **Trouver une meilleure réponse** | Les moments les plus coûteux à rejouer : vous réécrivez votre phrase, la page la vérifie |
| **Voir vos habitudes** | Plusieurs négociations côte à côte : ce que vous cédez, sur quoi, et le critère le plus souvent à travailler |
| **Savoir si un meilleur accord existait** | La comparaison de l'accord signé avec tous ceux que votre mandat [PARETO](https://github.com/Skysaks/Pareto) permettait |

**Ce qu'il accepte** : transcription Teams ou Google Meet (.docx, .vtt), fil d'e-mails collé ou .eml, discussion WhatsApp exportée, .srt, texte simple, journal [MANDAT](https://github.com/Skysaks/Mandat).

| Le message à envoyer | Le suivi |
|---|---|
| ![Message de récapitulation, sans aucun coût](docs/captures/message.png) | ![Huit négociations fictives côte à côte](docs/captures/suivi-bureau.png) |

| La grille de relecture | Rejouer un moment |
|---|---|
| ![Part de parole, questions, et huit critères avec leurs faits](docs/captures/methode.png) | ![La phrase réécrite, et ses cinq contrôles](docs/captures/rejouer.png) |

## Commencer en trois minutes

1. **Ouvrez [DÉBRIEF](https://skysaks.github.io/Debrief/)** et parcourez les trois exemples fictifs.
2. **Collez votre échange**, ou déposez le fichier. Vérifiez qui vend et qui achète.
3. **« Voir l'analyse »** : immédiat, sans IA, et rien ne sort de la page.
4. **Relisez le registre.** Dites contre quoi chaque concession a été faite, « Modifier » pour le reste. Tout se recalcule, tout s'annule.
5. **Envoyez le message, gardez l'analyse**, et préparez la négociation suivante : vos enjeux partent dans [PARETO](https://github.com/Skysaks/Pareto) en un clic.

Pour un échange long ou embrouillé, un modèle fait le repérage à la place des règles, au choix : « Sur mon ordinateur » avec Ollama, ou « Dans mon assistant », par copier-coller, noms masqués. Le contrôle est le même.

Pas à pas, avec les pièges : [docs/GUIDE.md](docs/GUIDE.md).

**Avec un modèle local** ([Ollama](https://ollama.com)), depuis ce dépôt :

```bash
ollama pull gemma4:12b     # 8 Go ; gemma4:e4b (6,6 Go) si le Mac sature
npm ci && npm run dev      # http://localhost:5173
```

**Un dossier entier d'un coup** : une analyse, un registre Excel et un message par échange, plus un tableau de suivi.

```bash
npm run lot -- appels/ --modele gemma4:12b
npm run lot -- appels/ --sans-ia           # par règles, immédiat, à relire
```

## Pourquoi on peut s'y fier, et jusqu'où

- **L'IA repère, le code vérifie et calcule.** Chaque ligne porte une citation retrouvée mot pour mot dans l'échange, prononcée par la bonne partie. Sinon elle est rejetée et signalée.
- **Aucune estimation.** Une donnée manque ? La ligne affiche « non chiffrable » et dit laquelle.
- **490 citations falsifiées sur 490 sont rejetées**, et les totaux des dix-huit cas, posés à la main, sont retrouvés.
- **Sans IA, les règles ont retrouvé 15 concessions sur 18** sur six échanges fictifs mis à l'écart, sans en inventer aucune. La version précédente en trouvait 9. Ces échanges sont plus propres qu'un vrai appel : relisez toujours.
- **Aucun modèle de langage n'a encore été mesuré.** L'environnement de développement n'avait pas accès à Ollama. Pour mesurer : `npm run banc -- --modele gemma4:12b`.

![L'accord signé vaut 23, sous la réserve de 30 ; un accord à 39 était possible](docs/captures/autopsie.png)

Calcul, tableaux et échecs constatés : [docs/METHODE.md](docs/METHODE.md).

## Pour tout le monde

Bouton **Aa** : texte jusqu'à 145 %, espacement, contraste renforcé, clair ou sombre, sans animation. Tout se fait au clavier, et la frise existe aussi en tableau. La CI contrôle chaque écran avec axe-core, jusqu'à 320 px de large.

Aucun lecteur d'écran réel n'a encore été essayé, donc aucune conformité n'est déclarée. Détail : [docs/ACCESSIBILITE.md](docs/ACCESSIBILITE.md).

## Limites

- **Des échanges fictifs sont plus propres que de vrais appels.** Pas d'hésitations, de coupures ni d'erreurs de reconnaissance vocale. Attendez-vous à de moins bons résultats sur du réel. Les fils d'e-mails et discussions ont été testés sur des exemples écrits pour ces tests.
- **Une citation exacte ne prouve pas l'interprétation.** Le contrôle garantit que la phrase existe et qui l'a dite, pas qu'il s'agit d'une concession. D'où la correction manuelle.
- **Le coût n'est pas une perte de marge.** Il part de la position d'ouverture : ouvrir plus haut gonfle les montants cédés. Comparez-vous à vous-même, pas à un collègue qui ouvre autrement.
- **« Un meilleur accord existait » ne veut pas dire « il aurait été accepté ».** Le calcul repose sur votre mandat et sur une estimation de l'autre. Sans estimation, l'outil n'annonce rien.
- **Les pistes, les habitudes et la grille sont des usages de négociation**, pas des prédictions. La grille propose, la personne décide.
- **La phrase rejouée est contrôlée par des règles**, sur sa forme seulement. Une bonne phrase peut en rater une.
- **La part de parole compte les mots**, pas les secondes ni les silences.
- **Le message peut oublier un terme** que l'analyse n'a pas relevé. Relisez-le avant de l'envoyer.
- **Longueur** : environ 26 000 caractères avec un modèle local, soit une demi-heure d'échange. Au-delà, l'outil refuse plutôt que de tronquer.
- **Sans IA, l'outil ne lit que le français.** L'interface existe en anglais, et l'outil prévient quand un échange semble être en anglais.
- **Euros uniquement.**
- **Tests automatiques sur Chromium** (bureau et mobile émulé) ; Safari et Firefox ne sont pas couverts par la CI.

## Données personnelles

- **La page n'enregistre rien.** Sa politique de sécurité n'autorise qu'une adresse : l'Ollama de la machine. Fermer la page efface tout. Seule exception, demandée par vous : passer à PARETO, ou venir du copilote, dépose l'échange dans ce navigateur, le temps d'ouvrir l'autre page, qui l'efface aussitôt. Les fichiers que vous enregistrez contiennent l'échange complet : rangez-les comme tel.
- **Le masquage est une pseudonymisation.** Le contenu d'une négociation peut suffire à reconnaître une affaire. Un nom peut lui échapper : l'interface liste les mots douteux avant l'envoi. En mode « Dans mon assistant », le texte masqué part chez l'assistant que vous choisissez.
- **Avant d'analyser un vrai appel**, informez les participants de l'enregistrement, de la transcription, de l'analyse, de leur but et de leur durée de conservation, et permettez-leur de s'y opposer. Voir la [CNIL](https://www.cnil.fr/fr/lecoute-et-lenregistrement-des-appels-sur-le-lieu-de-travail).
- **Suivre un salarié** ajoute des obligations : information préalable, consultation des représentants du personnel, finalité et durée définies. La fiche décrit un échange, pas une personne. Elle n'est pas faite pour fonder une évaluation ou une sanction.

Aucun vrai échange ne figure dans ce dépôt ni dans la démonstration. Ces rappels ne sont pas un avis juridique. Signalement des failles : [SECURITY.md](SECURITY.md).

## Développement

Node 22.18 ou plus (voir `.nvmrc`). Aucune dépendance d'exécution ; TypeScript, esbuild et Playwright ne servent qu'au développement.

```bash
npm ci
npm run dev        # http://localhost:5173, reconstruit à chaque modification de src/
npm run build      # src/ → dist/debrief.html et dist/suivi.html, autonomes
npm run verify     # aucune ressource externe, budget de taille, aucune donnée personnelle
npm test           # typage, citations, calcul, formats, message, suivi, parcours et accessibilité, bureau et mobile
npm run extraire -- appel.docx   # un échange, registre en Markdown
npm run lot -- appels/           # un dossier entier
npm run banc       # banc d'essai ; --modele et --lot en option
npm run captures   # régénère docs/captures/
```

La CI rejoue tout à chaque push, banc d'essai excepté : `dist/` doit correspondre exactement aux sources, sinon elle échoue.

```
src/
  *.ts                  lecture, masquage, contrôle, unités, calcul, message, fiche, suivi, nego/1
  ui/                   interface de l'analyse et du suivi, sans framework
dist/                   debrief.html et suivi.html, autonomes
donnees/                18 échanges fictifs et leur registre de référence, un mandat et un journal
resultats/              mesures du banc d'essai
scripts/                build, vérification, lot, extraction, banc d'essai, captures
tests/                  citations, calcul, formats, message, intégrité, parcours de bout en bout
docs/                   guide, méthode, architecture, format, accessibilité
```

Architecture : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Format commun aux trois outils : [docs/FORMAT.md](docs/FORMAT.md). Contributions : [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

© 2026 Florian Iglesias — Tous droits réservés / All rights reserved ([LICENSE](LICENSE)). La police Inter reste sous SIL Open Font License 1.1 ([docs/licences/](docs/licences/)).

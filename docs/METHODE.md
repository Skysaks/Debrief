# Méthode, résultats et échecs

Ce que fait le code, ce que fait le modèle, et ce qui a été mesuré. Version anglaise : [METHOD.en.md](METHOD.en.md).

## Comment ça marche

| Étape | Qui | Fichier |
| --- | --- | --- |
| Reconnaître un fil d'e-mails, une discussion WhatsApp, un .docx ou un .eml | code | `src/formats.ts` |
| Lire la transcription (texte, WebVTT, SRT), attribuer les rôles | code | `src/texte.ts` |
| Masquer noms, e-mails, téléphones, comptes, adresses | code | `src/anonymiser.ts` |
| Repérer offres, concessions, contreparties, refus, engagements, retraits | modèle | `src/prompt.ts` |
| Contrôler citations, auteurs et nombres | code | `src/verifier.ts` |
| Vérifier que les unités se réduisent à des euros | code | `src/unites.ts` |
| Calculer coûts, reprises, part sans contrepartie, vitesse, taille | code | `src/calcul.ts` |
| Proposer une contrepartie qui aurait pu être demandée | règles | `src/pistes.ts` |
| Comparer l'accord signé aux accords permis par le mandat | code | `src/autopsie.ts` |
| Rédiger le message à l'autre partie, relever les habitudes, cumuler plusieurs analyses | code | `src/compte-rendu.ts`, `src/habitudes.ts`, `src/suivi.ts` |

**Le contrôle des citations.** Seules les différences de saisie sont tolérées : forme des apostrophes, guillemets et tirets, nombre d'espaces. Casse, accents, ponctuation et mots doivent être identiques. Le texte affiché est découpé dans la transcription, jamais recopié depuis la réponse du modèle. Un nombre absent de la citation est effacé.

**Le coût d'une concession.** Écart avec la position précédente de la même partie, multiplié par des facteurs cités ou saisis : 3 € × 120 licences × 12 mois = 4 320 €. Si le produit ne donne pas des euros, il n'y a pas de montant.

**Un retour en arrière** reprend d'abord la dernière concession faite sur le même enjeu.

**La valeur d'une contrepartie.** Ce qui a été obtenu est compté dans la même unité que ce qui a été cédé : en points si un mandat le permet, sinon en euros. Sous un quart de la valeur cédée, la contrepartie est signalée comme symbolique.

**L'autopsie de l'accord.** Chaque terme signé est lu dans l'échange, avec sa citation, ou saisi. Le code énumère ensuite tous les accords que le mandat autorisait et garde ceux qui valaient mieux pour vous sans valoir moins pour l'autre. Comme les priorités de l'autre sont une estimation, chaque candidat est rejoué sur 200 variantes de ces priorités : l'outil retient celui dont le gain résiste le mieux, et affiche dans quelle part des variantes il lui convenait encore.

## Les habitudes relevées

La fiche de progression et le suivi s'appuient sur des règles lisibles, comptées dans le registre :

| Constat | Règle |
|---|---|
| Cède sans rien demander | au moins une concession ferme sans contrepartie liée |
| Cède tôt | première concession dans le premier quart de l'échange |
| Cède plusieurs fois de suite | au moins deux concessions sans mouvement de l'autre entre elles |
| Fait des gestes qui ne diminuent pas | concessions croissantes sur un même enjeu, ou au moins trois de même taille |
| Accepte une contrepartie symbolique | elle vaut moins du quart de ce qui a été cédé |
| Laisse des promesses floues | au moins une concession marquée ambiguë |

Les seuils sont des choix tirés des usages de la négociation, pas des mesures. Aucun ne prédit un résultat.

## Parole, grille et phrase rejouée

**Parole.** On compte les mots de chaque côté ; un interlocuteur « à ignorer » n'entre pas dans le total. Les répliques de suite d'un même côté s'additionnent pour la plus longue prise de parole. Une question se reconnaît au point d'interrogation, ou à l'attaque de la phrase quand la transcription n'en met pas.

**Grille.** Chaque proposition vient d'une règle :

| Critère | Réussi | En partie | À travailler |
|---|---|---|---|
| Questionner avant de céder | 2 questions ou plus avant la première concession | 1 | 0 |
| Laisser parler l'autre | 57 % des mots au plus | 65 % au plus | au-delà |
| Annoncer une position claire | une offre au registre | | |
| Échanger ce qui est cédé | tout | la moitié au moins | moins de la moitié |
| Céder de moins en moins | gestes en baisse sur chaque enjeu | constants ou irréguliers | en hausse |
| Attendre une réponse entre deux gestes | jamais deux de suite | deux de suite | trois ou plus |
| Parler en termes fermes | aucune promesse à demi-mot | pas plus que de concessions fermes | davantage |
| Conclure par une suite précise | une suite repérée dans les dernières répliques | | aucune |

Quand la situation ne s'est pas présentée, rien n'est proposé. La note de la personne l'emporte toujours, dans la fiche comme dans le suivi.

**D'où vient le repère de 57 %.** [Gong](https://www.gong.io/resources/labs/talk-to-listen-conversion-ratio/) a publié en 2025 une part de parole moyenne du vendeur de 57 % dans les ventes gagnées et de 62 % dans les ventes perdues, en temps et non en mots. C'est la mesure d'un éditeur sur les appels de ses clients, et l'écart est mince. Son chiffre antérieur, 43 %, circule encore beaucoup. Aucun des deux ne porte sur des négociations de prix.

**Phrase rejouée.** Cinq contrôles de forme : une condition est exprimée ; elle précède le chiffre ; le geste est plus petit que celui d'origine ; aucun mot d'une liste d'excuses ; 45 mots au plus. Le sens de la phrase n'est pas compris, et la réaction de l'autre n'est pas prédite.

## Le message à l'autre partie

Un terme est annoncé comme **convenu** si les deux parties ont dit la même valeur, s'il a été ferme et échangé contre autre chose, ou si vous l'avez confirmé à la main dans l'autopsie. Tout le reste est **à confirmer**. Le module ne reçoit ni coût, ni analyse : un test vérifie, sur les dix-huit cas et dans les deux langues, que chaque nombre du message vient d'un terme ou d'une citation.

## Résultats

### Extraction

Dix-huit transcriptions fictives, chacune avec un registre de référence. Douze ont servi à régler les règles, dont quatre avaient jugé les précédentes. Six forment le lot témoin : écrites et enregistrées avant la réécriture des règles, passées une seule fois, et plus rien n'a été changé ensuite.

| Moteur | Lot | Précision, concessions | Rappel, concessions | Précision, toutes lignes | Rappel, toutes lignes | Citations rejetées | Coûts exacts |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Règles 1.3** | **témoin (6)** | **100 % (15/15)** | **83 % (15/18)** | 96 % | 86 % | 0 % | 4 cas sur 6 |
| Règles 1.0 à 1.2 | témoin (6) | 90 % (9/10) | 50 % (9/18) | 88 % | 42 % | 0 % | 0 cas sur 6 |
| Règles 1.3 | réglage (12) | 100 % (27/27) | 100 % (27/27) | 96 % | 96 % | 0 % | 11 cas sur 12 |
| `gemma4:12b` | tous | **non mesuré** | | | | | |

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
| Citations de référence falsifiées (mot altéré, supprimé, ajouté, nombre changé) | 490 rejetées sur 490 |
| Lignes attribuées à la mauvaise partie | toutes rejetées |
| Totaux des 18 cas, posés sans passer par le code | 18 retrouvés sur 18 |
| Meilleur accord, comparé à une énumération écrite à part | même liste d'accords permis, mêmes valeurs |
| Chaîne complète : mandat PARETO, négocié par MANDAT, relu ici | termes signés retrouvés |

`npm test` rejoue tout.

## Échecs constatés

Seul le lot témoin dit quelque chose : 100 % sur le réglage montre surtout que les règles ont appris ces douze cas. Sur le témoin, elles ont manqué :

- **Un enjeu qu'elles ne connaissent pas** : les jours de télétravail (cas 16), la franchise d'assurance (17). Ces lignes sont à ajouter à la main.
- **Un accord sous condition dans la même phrase** : « 44 000 euros, vendu, si vous commencez le 1er février » est lu comme une offre (16).

Et sur le réglage, « on en fait toujours 4 », sans unité, reste invisible (05).

Les six cas témoins viennent de la même main que les règles, et les règles étaient déjà esquissées quand ils ont été écrits. Un vrai appel, avec ses hésitations et ses phrases coupées, donnera moins bien.

Un bug trouvé par les totaux de référence : la part restante après une reprise était arrondie avant multiplication, d'où 979,9998 € au lieu de 980 €. Corrigé.

## Hypothèses retenues

- Une proposition « si vous…, je… » acceptée est une concession ; refusée, elle reste une offre.
- Accepter un chiffre moins bon que sa dernière position est une concession.
- Les trois moments les plus coûteux incluent les concessions échangées.
- Un mois vaut un douzième d'année, un jour 1/365.

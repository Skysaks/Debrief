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

## Le message à l'autre partie

Un terme est annoncé comme **convenu** si les deux parties ont dit la même valeur, s'il a été ferme et échangé contre autre chose, ou si vous l'avez confirmé à la main dans l'autopsie. Tout le reste est **à confirmer**. Le module ne reçoit ni coût, ni analyse : un test vérifie, sur les douze cas et dans les deux langues, que chaque nombre du message vient d'un terme ou d'une citation.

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

## Hypothèses retenues

- Une proposition « si vous…, je… » acceptée est une concession ; refusée, elle reste une offre.
- Accepter un chiffre moins bon que sa dernière position est une concession.
- Les trois moments les plus coûteux incluent les concessions échangées.
- Un mois vaut un douzième d'année, un jour 1/365.

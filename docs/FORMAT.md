# Format nego/1

DÉBRIEF lit et écrit le format commun à MANDAT et PARETO, sans clé ajoutée. Le format laisse des points ouverts. Voici la lecture retenue, la même que celle des deux autres outils.

| Point | Lecture |
|---|---|
| `si` et `alors` | par enjeu, une valeur exacte ou `{ "min", "max" }`, bornes incluses. Si je cède tout `si`, j'exige tout `alors` |
| `contreparties` | elles s'imposent à la partie dont la position a la source `declare` |
| `utilites` | hors des points donnés, la valeur de l'extrémité la plus proche. Une option absente n'est pas autorisée |
| `positions` de source `estime` | utilisées pour un coût en points, affiché comme une estimation |
| `devise` | euros seulement ; tout autre fichier est refusé avec un message |

## Lire un mandat PARETO

- Les enjeux extraits de la transcription sont rattachés à ceux du mandat par identifiant, par libellé, ou par famille s'il n'y a qu'une correspondance possible.
- PARETO écrit ses séries d'offres dans `coups` sans citation. Un fichier dont aucun coup n'est cité est donc lu comme un mandat, pas comme un échange.
- « Prix par licence » en « €/mois » oublie la licence dans l'unité. DÉBRIEF la rétablit, pour réclamer le nombre de licences au lieu de sous-estimer le coût.

## Lire un journal MANDAT

- Un coup à plusieurs termes donne une ligne par enjeu qui a bougé. Le sens (céder ou demander) est lu enjeu par enjeu.
- Une `acceptation` sans termes vaut adoption de la dernière position adverse : c'est une concession si elle coûte quelque chose.
- Un `retrait` sans termes est une rupture, pas une reprise : il devient un refus.
- Une `acceptation` avec termes donne l'accord signé, même s'il ne reprend la dernière position de personne : l'autre a pu choisir une des options d'une proposition multiple.
- **Jusqu'à la version 1.0, MANDAT laissait `citation` vide pour ses propres coups.** Avec la transcription, DÉBRIEF cherche le premier message suivant de cette partie qui énonce toutes les valeurs du coup. Sans elle, ces lignes sont rejetées et signalées : aucune ligne ne s'affiche sans citation.

## Écrire

- `engagement` devient `acceptation`, `contrepartie` devient `concession`.
- Sans mandat, `positions` reste vide : poids et utilités ne se lisent pas dans une conversation.
- Les échanges observés s'ajoutent à `contreparties`.

## Ce que le format ne transporte pas

1. Les quantités qui servent au chiffrage (120 licences, 12 mois).
2. Le lien, coup par coup, entre une concession et sa contrepartie.
3. Le caractère ambigu d'une ligne : les lignes ambiguës ne sont pas exportées.

« Enregistrer l'analyse » produit un fichier propre à DÉBRIEF (`debrief/1`) qui garde tout, avec le nom et, depuis la 1.2, la date facultative (`AAAA-MM-JJ`). Chaque citation y est revérifiée à l'ouverture.

Exemples fictifs : [`donnees/nego/`](../donnees/nego).

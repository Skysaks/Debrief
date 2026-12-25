# Guide d'utilisation

English version: [GUIDE.en.md](GUIDE.en.md). L'outil existe en français et en anglais : bouton **EN** en haut, ou dans **Aa** sur téléphone.

- [1. Récupérer l'échange](#1-récupérer-léchange)
- [2. Lancer l'analyse](#2-lancer-lanalyse)
- [3. Relire et corriger](#3-relire-et-corriger)
- [4. Envoyer le compte rendu](#4-envoyer-le-compte-rendu)
- [5. Relire la méthode](#5-relire-la-méthode)
- [6. En tirer quelque chose](#6-en-tirer-quelque-chose)
- [7. Préparer la suivante, suivre l'ensemble](#7-préparer-la-suivante-suivre-lensemble)
- [8. Comparer avec ce qui était possible](#8-comparer-avec-ce-qui-était-possible)
- [Traiter un dossier entier](#traiter-un-dossier-entier)
- [Avant d'analyser un vrai échange](#avant-danalyser-un-vrai-échange)
- [Questions fréquentes](#questions-fréquentes)

## 1. Récupérer l'échange

| Source | Comment | Reconnu |
|---|---|---|
| **E-mails** | Copiez le dernier message avec tout l'historique cité en dessous, ou enregistrez-le en `.eml` | Les messages sont séparés et remis dans l'ordre. Signatures et citations répétées sont retirées |
| **Teams** | Récapitulatif de la réunion, transcription, télécharger en `.docx` ou `.vtt` | Noms et répliques |
| **Google Meet** | Le document de transcription, téléchargé en `.docx` | Noms et répliques |
| **WhatsApp** | Discussion, exporter, sans les médias | Auteurs et messages sur plusieurs lignes ; les messages système sont écartés |
| **Autre transcription** | `.srt`, `.vtt`, ou du texte « Nom : réplique » | Noms et répliques |
| **Rien d'écrit** | Notez de mémoire, une ligne par échange, juste après l'appel | « Moi : 42 euros. », « Client : trop cher. » |

Un e-mail en HTML seul ne contient pas de texte lisible : copiez-collez le fil depuis votre messagerie.

Après une longue discussion, gardez la partie où l'on négocie. Le modèle local refuse au-delà d'une demi-heure d'échange environ.

## 2. Lancer l'analyse

![L'accueil : coller un échange ou voir un exemple](captures/accueil.png)

Collez ou déposez l'échange. La page annonce ce qu'elle a reconnu et le nombre de messages. Vérifiez **qui vend et qui achète** : tout le calcul en dépend.

Trois méthodes, dans cet ordre :

- **Sans IA.** « Voir l'analyse » : des règles suivent la position de chacun, enjeu par enjeu. Immédiat, et rien ne sort. Elles connaissent prix, remise, acompte, délais, durée, garantie, volume et services offerts ; un enjeu plus rare est à ajouter à la main. C'est le bon départ dans presque tous les cas.
- **« Sur mon ordinateur ».** Dans « Faire lire l'échange par une IA » : un modèle Ollama, pour un échange long ou embrouillé. Rien ne sort. Il faut lancer l'outil depuis le dépôt (`npm run dev`) : la version en ligne n'a pas le droit de joindre votre machine.
- **« Dans mon assistant ».** La page masque noms, e-mails, téléphones et comptes. Relisez la liste des mots masqués et des mots douteux. Copiez la consigne, collez-la dans votre assistant, rapportez sa réponse. Elle est contrôlée comme celle d'Ollama.

## 3. Relire et corriger

![Le registre et l'échange côte à côte](captures/registre.png)

Onglet **Registre**. Chaque ligne se lit d'abord : qui, quoi, combien, et la phrase citée. « En échange » se règle directement ; « Modifier » ouvre le reste ; « Voir dans l'échange » montre la réplique.

Commencez par les lignes les plus chères. Pour chacune :

1. **Est-ce bien une concession ?** Offrir ce qui était déjà compris n'en est pas une.
2. **Contre quoi ?** Reliez-la à ce que l'autre a accordé en échange, s'il y a lieu.
3. **Le montant est-il juste ?** Si une donnée manque (nombre de licences, durée), la ligne la réclame.

Il manque une ligne ? Sélectionnez la phrase dans l'échange, « Ajouter ce passage ». Les lignes écartées restent visibles, avec la raison. Tout s'annule.

## 4. Envoyer le compte rendu

![Le message à envoyer](captures/message.png)

Onglet **Message**. Le message distingue ce qui est **convenu** et ce qui reste **à confirmer**, puis rappelle les engagements avec les mots de chacun. Il ne contient aucun coût, aucune analyse.

Le code reste prudent : un terme que seule une partie a énoncé est « à confirmer ». Avec un mandat chargé, confirmez les termes signés dans l'autopsie, et ils passent en « convenu ».

Modifiez-le librement, copiez-le ou ouvrez-le dans votre messagerie. En anglais, les noms des enjeux et les citations restent dans la langue de l'échange.

Envoyez-le le jour même. Une divergence se règle mieux à chaud.

## 5. Relire la méthode

![La grille de relecture](captures/methode.png)

Onglet **Méthode**, après avoir corrigé le registre : la grille s'appuie dessus.

- **Qui a parlé** : la part des mots, les questions, celles qui ont précédé la première concession.
- **La grille** : huit gestes. Pour chacun, une proposition, le fait qui la justifie et les tours concernés. Vous n'êtes pas d'accord ? Changez la note, commentez. Toucher la note choisie la retire.
- **Vos critères** : « citer une référence », « valider le décideur »… Ils restent proposés pour les analyses suivantes tant que la page est ouverte, et voyagent dans le fichier enregistré.
- **Les sujets** : où l'on a parlé de concurrence, de budget, de décideur. Ajoutez les mots de votre métier ; une étoile accepte la suite du mot, `résili*`.

### Rejouer un moment

![Un moment rejoué](captures/rejouer.png)

Sous chaque moment coûteux de l'onglet **Résultat**, « Rejouer ce moment » rappelle ce que l'autre venait de dire. Écrivez votre réponse d'aujourd'hui. La page vérifie cinq choses : une condition, avant le chiffre ; un geste plus petit ; aucun mot qui s'excuse ; une ou deux phrases. « Voir une formulation possible » en donne une, à adapter.

Votre phrase est gardée dans le fichier d'analyse et imprimée sur la fiche. Pour vous entraîner sur toute une négociation, le [simulateur de MANDAT](https://skysaks.github.io/Mandat/entrainement.html) joue l'autre partie.

## 6. En tirer quelque chose

Onglet **Suite**. **« Fiche de progression »** produit une page à imprimer : ce qui a marché, ce qui peut changer avec les phrases en cause, les trois moments les plus coûteux avec vos phrases réécrites, la grille, et une ligne vide : *une seule chose à changer la prochaine fois*.

Pour un point à deux, laissez la personne lire la fiche d'abord et choisir elle-même cette ligne. Commencez par ce qui a marché. Comparez une personne à elle-même, jamais à une autre : les montants dépendent de la position d'ouverture.

Les règles exactes de chaque constat sont dans [METHODE.md](METHODE.md#les-habitudes-relevées).

## 7. Préparer la suivante, suivre l'ensemble

**« Préparer la prochaine négociation »** ouvre PARETO avec vos enjeux déjà remplis : votre première demande devient l'objectif, ce que vous avez signé devient la limite. Corrigez les deux, puis réglez l'importance de chaque enjeu : elle ne se lit pas dans un échange, elle part à 5 sur 10. Hors ligne, un fichier CSV remplace le passage direct.


![Le suivi](captures/suivi-bureau.png)

Donnez un nom et une date à chaque analyse, puis « Enregistrer l'analyse ». Ouvrez ensuite ces fichiers ensemble dans la page de suivi :

- **Négociation par négociation** : ce qui a été cédé, avec et sans contrepartie.
- **Ce qui revient** : dans combien d'affaires chaque habitude apparaît.
- **Sur quoi on cède** : prix, services offerts, délais…
- **La méthode, critère par critère** : en haut, ce qui est le plus souvent à travailler. Un seul critère à la fois suffit.

Filtrez par personne, changez de côté, exportez pour Excel, imprimez. La page n'enregistre rien : gardez les fichiers.

Moins de cinq négociations ne disent rien d'une habitude.

## 8. Comparer avec ce qui était possible

Préparez la négociation dans [PARETO](https://github.com/Skysaks/Pareto), exportez-la, puis « Ajouter un mandat PARETO », onglet Suite. DÉBRIEF compare l'accord signé à tous ceux que ce mandat permettait, et en retient un meilleur pour vous sans perte estimée pour l'autre, s'il existe.

Vous négociez avec le copilote de [MANDAT](https://github.com/Skysaks/Mandat) ? « Analyser dans DÉBRIEF » apporte l'échange et le mandat ensemble : la comparaison s'affiche aussitôt.

## Traiter un dossier entier

```bash
npm run lot -- appels/ --modele gemma4:12b --vendeur "Camille Roux"
```

Pour chaque fichier, dans `appels/analyses/` : l'analyse (`.debrief.json`), le registre pour Excel (`.registre.csv`) et le message (`.message.txt`). Plus `suivi.csv`, une ligne par négociation.

| Option | Effet |
|---|---|
| `--sans-ia` | repérage par règles, sans modèle |
| `--vendeur "Nom"` | qui vend, répétable ; sinon le rôle est deviné |
| `--cote acheteur` | côté résumé dans `suivi.csv` |
| `--sortie dossier/` | autre destination |
| `--refaire` | recommence les analyses déjà faites |

Une date au début du nom, comme `2026-11-03 Orvane.docx`, devient la date de la négociation. Un fichier illisible est signalé et n'arrête pas les autres. Une analyse déjà faite n'est jamais écrasée : ouvrez-la dans DÉBRIEF, corrigez-la, enregistrez-la sous le même nom, relancez.

## Avant d'analyser un vrai échange

- [ ] Les participants savent que l'échange est enregistré, transcrit et analysé, pourquoi, et combien de temps vous le gardez.
- [ ] Ils peuvent s'y opposer.
- [ ] En entreprise : l'information a été donnée avant, et les représentants du personnel consultés s'il y en a.
- [ ] Vous savez où seront rangés les fichiers, et quand vous les supprimerez.
- [ ] En mode « Dans mon assistant », vous avez le droit d'envoyer ce contenu à l'assistant choisi.

Rappel de travail, pas un avis juridique. La [CNIL](https://www.cnil.fr/fr/lecoute-et-lenregistrement-des-appels-sur-le-lieu-de-travail) détaille le cas des appels au travail.

## Installer sur son téléphone

Ouvrez [DÉBRIEF](https://skysaks.github.io/Debrief/), puis « Sur l'écran d'accueil » dans le menu de partage (iPhone) ou « Installer » (Android, Chrome). L'outil s'ouvre ensuite comme une application, même sans réseau.

## Questions fréquentes

**Comment retrouver une phrase ?** Cmd ou Ctrl + K, puis quelques mots, dans le désordre et sans accents. Entrée mène à la réplique.

**Les montants me semblent énormes.** Le coût part de votre ouverture. Si vous ouvrez à 50 en visant 40, dix points « cédés » étaient prévus. Regardez plutôt la part sans contrepartie.

**« Non chiffrable », que faire ?** La ligne dit quelle donnée manque : saisissez-la. Certaines concessions n'ont pas de prix évident, et l'outil préfère ne rien dire.

**Une ligne a été rejetée alors que la phrase existe.** Un mot, un accent ou un nombre diffère. Ajoutez-la à la main depuis l'échange.

**Le modèle est lent ou répond de travers.** Essayez une partie plus courte de l'échange, ou `gemma4:e4b`. Aucun modèle n'a encore été mesuré sur ce banc d'essai : vérifiez tout.

**Puis-je l'utiliser côté acheteur ?** Oui, dans l'analyse comme dans le suivi.

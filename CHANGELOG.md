# Journal des modifications

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Versions datées.

## [1.6.0] — 2026-12-25

### Ajouté

- **Interface complète en anglais** : écrans, messages, aide, fichiers produits et format des nombres. Elle suit la langue du navigateur ; bouton **FR / EN** en haut, ou dans **Aa** sur téléphone.
- Les trois exemples existent en anglais, avec le même registre et les mêmes montants.
- Nombres anglais reconnus dans les citations : « 2,400 », « twenty five ».
- Un avertissement quand un échange semble être en anglais : le repérage sans IA ne lit que le français.
- [Guide d'utilisation en anglais](docs/GUIDE.en.md), captures et démonstration filmée dans les deux langues.
- Dans **Aa**, « Les quatre outils » : un lien vers chacun.
- Formulaires de signalement et de suggestion, en français et en anglais.

### Corrigé

- Dans le message en anglais, unités et montants s'écrivent en anglais.

## [1.5.0] — 2026-12-25

### Ajouté

- Onglet **[Méthode](docs/GUIDE.md#5-relire-la-méthode)** : part de parole, questions posées, questions avant la première concession, plus longue prise de parole.
- **Grille de relecture** : huit critères proposés avec les faits et les tours, tous modifiables, commentaires, et vos propres critères. Elle figure sur la fiche de progression et dans le fichier d'analyse.
- **Sujets abordés** : concurrence, budget, décideur, urgence, contrat, doutes, et les mots que vous suivez.
- **Rejouer ce moment** : écrivez ce que vous diriez aujourd'hui, la page vérifie la condition, son ordre, la taille du geste, les mots qui affaiblissent et la longueur.
- Suivi : la méthode critère par critère sur l'ensemble des négociations, et dans le tableau Excel.
- **Chercher** une action ou une phrase de l'échange : Cmd ou Ctrl + K, ou depuis le bouton Aa sur téléphone.

## [1.4.0] — 2026-12-24

### Ajouté

- Bouton **Aa** : taille et espacement du texte, contraste renforcé, couleurs, animations, étapes d'utilisation et définitions des mots du métier. Réglages communs à PARETO, MANDAT et DÉBRIEF en ligne.
- Accueil : on colle l'échange directement dans la page.
- La frise en tableau, avec un lien vers chaque ligne du registre.
- Demande de confirmation avant de fermer une analyse non enregistrée.
- Contrôles d'accessibilité dans la CI (axe-core, 320 px, texte à 145 %, contraste renforcé, clavier seul) et [état des lieux](docs/ACCESSIBILITE.md).

### Modifié

- L'analyse tient en quatre onglets : résultat, registre, message, suite. Le verdict reste visible pendant la correction.
- Une ligne du registre se lit comme une phrase ; « Modifier » ouvre ses réglages. « En échange » reste réglable directement.
- Sur téléphone, registre et transcription s'affichent l'un ou l'autre.
- L'IA et ses avertissements n'apparaissent que si on la demande.
- Concessions échangées hachurées sur la frise et dans le suivi : la couleur ne porte plus seule l'information.

### Corrigé

- Couleurs imposées par le système : les passages cités de la transcription étaient invisibles.

## [1.3.0] — 2026-12-24

### Ajouté

- « Voir l'analyse » : repérage immédiat, sans IA, désormais proposé en premier.
- Repérage par règles réécrit : positions suivies enjeu par enjeu, propositions conditionnelles, reprises, services offerts et leur prix. Sur six cas mis à l'écart : 15 concessions sur 18, contre 9 avec les règles précédentes.
- « Préparer la prochaine négociation » : les enjeux passent dans PARETO, objectifs et limites remplis.
- Réception directe depuis le copilote de MANDAT, échange et mandat ensemble.
- Version en ligne installable sur téléphone et utilisable hors ligne.
- Six cas de référence de plus.

## [1.2.0] — 2026-12-24

### Ajouté

- Fils d'e-mails, discussions WhatsApp, fichiers .docx (Teams, Google Meet) et .eml, reconnus sans réglage.
- Message de récapitulation à envoyer à l'autre partie, en français ou en anglais, sans aucun coût ni commentaire.
- Fiche de progression à imprimer : habitudes relevées par des règles lisibles, citations, moments les plus coûteux.
- Page de suivi : plusieurs analyses côte à côte, ce qui revient, sur quoi l'on cède, par personne et par côté.
- Registre et suivi pour Excel.
- `npm run lot` : un dossier entier, avec reprise.
- Nom et date enregistrés avec l'analyse. Les fichiers antérieurs s'ouvrent toujours.
- Guide d'utilisation, et méthode séparée du README.

## [1.1.0] — 2026-12-24

### Ajouté

- Autopsie de l'accord signé, avec un mandat PARETO : valeur face à la réserve, écarts au mandat, et meilleur accord qui existait sans perte estimée pour l'autre, avec sa solidité.
- Valeur des contreparties, en points ou en euros ; contreparties symboliques signalées.
- Termes signés lus dans l'échange avec leur citation, corrigeables, enregistrés avec l'analyse et repris dans le compte rendu.
- Mandat fictif pour l'exemple « Licences », et test de la chaîne PARETO, MANDAT, DÉBRIEF.

### Corrigé

- Journal MANDAT : quand l'autre choisit une option d'une proposition multiple, ce sont ses termes qui font l'accord.

## [1.0.0] — 2026-12-23

### Ajouté

- Lecture des transcriptions (texte, WebVTT, SRT) et attribution des rôles, corrigeable d'un geste.
- Extraction par Ollama en local, ou par copier / coller dans l'assistant de son choix, après masquage.
- Contrôle mot pour mot des citations, de leur auteur et des nombres ; lignes rejetées signalées.
- Calcul des coûts avec contrôle des unités, reprises, part sans contrepartie, vitesse et taille des concessions.
- Frise en escalier, registre corrigeable avec annulation, trois moments les plus coûteux et pistes.
- Lecture d'un mandat PARETO et d'un journal MANDAT, export au format nego/1.
- Douze transcriptions fictives avec registre de référence, dont quatre mises à l'écart, et banc d'essai.
- Tests unitaires, parcours bureau et mobile, CI et publication GitHub Pages.

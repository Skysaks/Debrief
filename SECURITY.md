# Sécurité / Security policy

## Signaler une faille

Merci de **ne pas ouvrir d'issue publique** pour un problème de sécurité.

Signale-le en privé sur GitHub : **Security → Report a vulnerability** sur ce dépôt. Indique ce qui est
touché, comment le reproduire et l'impact attendu. Accusé de réception sous 7 jours ; merci de laisser un
délai raisonnable pour corriger avant toute divulgation.

*Please report vulnerabilities privately through GitHub's "Report a vulnerability" button, never in a
public issue.*

## Périmètre

Dans le périmètre : une ligne affichée sans citation vérifiée, un élément masqué qui part quand même vers un
modèle, l'import d'un fichier hostile (transcription, .docx, .eml, analyse, nego/1), un coût ou une analyse qui apparaîtrait dans le
message à l'autre partie, une réponse de modèle qui injecte du
code, les deux pages construites.
Limites connues et documentées, hors périmètre : un nom que les règles de masquage ne reconnaissent pas (la page
liste les mots douteux avant l'envoi), et ce que l'utilisateur colle lui-même dans un assistant en ligne. Hors
périmètre aussi : Ollama, la plateforme d'hébergement et les failles de dépendances déjà suivies en amont.

## Ce qui est déjà en place

- **Politique de sécurité (CSP) dans le fichier lui-même** : la page ne charge rien et ne peut joindre qu'une adresse,
  l'Ollama de la machine (`127.0.0.1:11434`).
- **Aucune requête réseau à l'ouverture**, police comprise. Le build et la CI échouent si une ressource externe
  réapparaît.
- **Rien n'est enregistré** : ni cookie, ni stockage local. Fermer la page efface la transcription.
- **Noms, e-mails, téléphones, comptes et adresses masqués avant tout envoi**, et accord explicite exigé.
- **Un .docx ou un .eml n'est lu que pour son texte** : taille limitée après décompression, aucune image ni macro ouverte. Les
  tableaux exportés désamorcent les formules.
- **La réponse du modèle est une donnée, jamais une instruction** : types, rôles, nombres et citations sont contrôlés, et le
  texte affiché est découpé dans la transcription. Toute valeur est échappée avant affichage.
- **Aucun vrai appel dans le dépôt** : `.gitignore` écarte transcriptions, analyses et exports.
- **Aucun secret dans le code** ; `npm run verify` cherche jetons et adresses à chaque push.
- **Aucune dépendance d'exécution** ; quatre dépendances de développement à version exacte, contrôlées par
  `npm audit` en CI. Actions GitHub épinglées par empreinte SHA, jeton de CI en lecture seule.

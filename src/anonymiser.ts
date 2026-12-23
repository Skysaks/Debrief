import { sansAccent } from "./texte.ts";
import type { Transcription } from "./types.ts";

/**
 * Masquage avant tout envoi à un modèle. Au sens du RGPD c'est une pseudonymisation, pas une anonymisation :
 * la table de correspondance reste dans la page et permet de revenir en arrière.
 * Chaque forme écrite reçoit son propre jeton, ce qui rend le retour exact et garde les citations vérifiables.
 */

export interface Masque { jeton: string; original: string; genre: Genre }
type Genre = "PERSONNE" | "NOM" | "EMAIL" | "TEL" | "LIEN" | "COMPTE" | "ADRESSE";

export interface Anonymisation {
  transcription: Transcription;
  masques: Masque[];
  /** Mots à majuscule en début de phrase, laissés en clair faute de certitude. */
  douteux: string[];
}

const MOTIFS: [Genre, RegExp][] = [
  ["EMAIL", /[\p{L}\d._%+-]+@[\p{L}\d.-]+\.\p{L}{2,}/gu],
  ["LIEN", /(?:https?:\/\/|www\.)[^\s,;]+/giu],
  ["COMPTE", /\b[A-Z]{2}\d{2}(?: ?[A-Z\d]{4}){3,7}(?: ?[A-Z\d]{1,3})?\b/g],
  ["COMPTE", /\b\d{3}[ .]?\d{3}[ .]?\d{3}[ .]?\d{5}\b/g],
  ["TEL", /(?<!\d)(?:\+33[ .-]?|0)[1-9](?:[ .-]?\d{2}){4}(?!\d)/g],
  ["ADRESSE", /\b\d{1,4}(?: (?:bis|ter))?,? (?:rue|avenue|boulevard|place|chemin|allée|impasse|quai|route)(?: (?:de|du|des|la|le|les|d'|l'))* ?\p{Lu}[\p{L}'’-]*(?: \p{Lu}[\p{L}'’-]*)*/gu],
];

const CIVILITE = /(?<![\p{L}])(?:Monsieur|Madame|Mademoiselle|Maître|Docteur|Mme|Mlle|Me|Dr|M\.)\s+(\p{Lu}[\p{L}'’-]+(?:\s+\p{Lu}[\p{L}'’-]+)*)/gu;
const MOT_MAJ = /(?<![\p{L}\d])\p{Lu}[\p{L}\d'’-]+(?:\s+\p{Lu}[\p{L}\d'’-]+)*/gu;

/** Mots à majuscule qui ne désignent personne. */
const COMMUNS = new Set(("monsieur madame mademoiselle maitre docteur intervenant speaker vendeur vendeuse acheteur acheteuse client cliente "
  + "commercial commerciale france europe ok tva ht ttc rgpd crm ceo dg daf rh sav excel powerpoint internet noel paques").split(" "));

const DEBUT_COURANT = new Set(("je tu il elle on nous vous ils elles ce ca c'est cela le la les un une des du de d'accord et ou mais donc or ni car si non oui bon bien "
  + "alors merci bonjour bonsoir parfait super tres trop moi toi lui eux mon ma mes ton ta tes son sa ses notre nos votre vos leur leurs quel quelle quels quelles qui que quoi "
  + "comment combien pourquoi quand ou est-ce qu'est-ce en au aux avec sans pour par sur sous dans chez entre vers il-y-a y a peut-etre pas plus moins rien tout toute tous toutes "
  + "allez ecoutez attendez disons entendu enfin ensuite apres avant deja encore meme voila normalement honnetement justement effectivement evidemment lundi mardi mercredi jeudi "
  + "vendredi samedi dimanche janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre deux trois quatre cinq six sept huit neuf dix cote autour regler "
  + "envoyez envoyez-nous envoyez-moi faites faites-moi laissez laissez-moi donnez rappelez rappelez-moi avez-vous pouvez-vous pourriez-vous c n'est j'ai l'an tant partir").split(" "));

const echapper = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function anonymiser(t: Transcription, options: { ajouts?: string[]; gardes?: string[] } = {}): Anonymisation {
  const trouves = new Map<string, Genre>();
  const gardes = new Set((options.gardes ?? []).map(sansAccent));
  const noter = (s: string, g: Genre) => {
    const v = s.trim();
    if (v.length > 1 && !trouves.has(v) && !gardes.has(sansAccent(v))) trouves.set(v, g);
  };
  const minuscules = new Set(t.tours.flatMap((x) => x.texte.match(/(?<![\p{L}'’-])\p{Ll}[\p{L}'’-]+/gu) ?? []).map(sansAccent));
  const douteux = new Set<string>();

  for (const nom of t.interlocuteurs) {
    noter(nom, "PERSONNE");
    for (const m of nom.split(/\s+/)) if (/^\p{Lu}\p{L}{2,}/u.test(m) && !COMMUNS.has(sansAccent(m))) noter(m, "PERSONNE");
  }
  for (const a of options.ajouts ?? []) noter(a, "NOM");
  for (const { texte } of t.tours) {
    for (const [genre, re] of MOTIFS) for (const m of texte.matchAll(re)) noter(m[0], genre);
    for (const m of texte.matchAll(CIVILITE)) noter(m[1]!, "PERSONNE");
    for (const m of texte.matchAll(MOT_MAJ)) {
      const avant = texte.slice(0, m.index).trimEnd();
      const debutPhrase = avant === "" || /[.!?…:«"]$/.test(avant);
      const mots = m[0].split(/\s+/);
      if (debutPhrase) {
        // « Bonjour Julien » : le premier mot est ordinaire, la suite est un nom.
        const premier = sansAccent(mots[0]!.replace(/’/g, "'"));
        const banal = DEBUT_COURANT.has(premier) || COMMUNS.has(premier) || minuscules.has(premier) || /^(c|d|j|l|m|n|s|t|qu)'/.test(premier);
        if (!banal) douteux.add(mots[0]!);
        if (mots.length > 1 && !COMMUNS.has(sansAccent(mots[1]!))) noter(mots.slice(1).join(" "), "NOM");
      } else if (!COMMUNS.has(sansAccent(m[0]))) noter(m[0], "NOM");
    }
  }

  // Les formes longues d'abord : « Camille Roux » avant « Camille ».
  const formes = [...trouves].sort((a, b) => b[0].length - a[0].length);
  const compteurs = new Map<Genre, number>();
  const masques: Masque[] = formes.map(([original, genre]) => {
    const n = (compteurs.get(genre) ?? 0) + 1;
    compteurs.set(genre, n);
    return { original, genre, jeton: `[${genre}_${n}]` };
  });
  const table = new Map(masques.map((m) => [m.original, m.jeton]));
  const tous = formes.length ? new RegExp(`(?<![\\p{L}\\d])(?:${formes.map(([f]) => echapper(f)).join("|")})(?![\\p{L}\\d])`, "gu") : null;
  const masquer = (s: string) => (tous ? s.replace(tous, (m) => table.get(m) ?? m) : s);

  return {
    masques,
    douteux: [...douteux].filter((d) => !table.has(d) && !gardes.has(sansAccent(d))),
    transcription: {
      tours: t.tours.map((x) => ({ ...x, qui: masquer(x.qui), texte: masquer(x.texte) })),
      interlocuteurs: t.interlocuteurs.map(masquer),
    },
  };
}

/** Remet les originaux dans la réponse du modèle, avant le contrôle des citations. */
export function demasquer<T>(v: T, masques: Masque[]): T {
  if (typeof v === "string") return masques.reduce<string>((s, m) => s.replaceAll(m.jeton, m.original), v) as T;
  if (Array.isArray(v)) return v.map((x) => demasquer(x, masques)) as T;
  if (typeof v === "object" && v !== null) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, demasquer(x, masques)])) as T;
  return v;
}

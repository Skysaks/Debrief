import type { Analyse } from "./calcul.ts";
import type { Ecoute } from "./ecoute.ts";
import type { Role, Transcription } from "./types.ts";
import { nombre } from "./unites.ts";

/**
 * La grille d'évaluation : huit gestes de méthode. L'outil propose une appréciation et montre sur quoi il s'appuie ;
 * la personne qui relit garde le dernier mot. Une appréciation porte sur un échange, jamais sur quelqu'un.
 */
export type Note = 0 | 1 | 2;
export const NOTES: Record<Note, string> = { 2: "Réussi", 1: "En partie", 0: "À travailler" };
export type CodeCritere = "questions" | "ecoute" | "position" | "contrepartie" | "rythme" | "attente" | "clarte" | "suite";
export interface Critere { id: string; nom: string; /** Proposition de l'outil. null : rien à juger, ou critère personnel. */ auto: Note | null; constat: string; tours: number[]; perso: boolean }
/** Ce que la personne a changé. Une entrée sans note garde la proposition de l'outil. */
export interface Appreciation { note?: Note | null; mot?: string }
export type Appreciations = Record<string, Appreciation>;

export const NOMS: Record<CodeCritere, string> = {
  questions: "Questionner avant de céder", ecoute: "Laisser parler l'autre", position: "Annoncer une position claire", contrepartie: "Échanger ce qui est cédé",
  rythme: "Céder de moins en moins", attente: "Attendre une réponse entre deux gestes", clarte: "Parler en termes fermes", suite: "Conclure par une suite précise",
};
/** Repères de travail : la part mesurée par Gong dans les ventes gagnées (57 %, 2025), puis une marge. Voir docs/METHODE.md. */
export const PAROLE = { bien: 0.57, trop: 0.65 };
const SUITE = /je vous envoie|vous recevrez|je vous rappelle|on se rappelle|on se revoit|rendez-vous|r[ée]capitul|je (?:le |la )?signe|signature|bon de commande|lundi|mardi|mercredi|jeudi|vendredi|demain|semaine prochaine|I(?:'|’)?ll send|follow up|call you|sign/i;

export function criteres(a: Analyse, e: Ecoute, role: Role, t: Transcription, perso: string[] = []): Critere[] {
  const b = a.bilans[role], r = a.rythmes[role], n = b.concessions, siens = a.lignes.filter((c) => c.ligne.partie === role);
  const c = (id: CodeCritere, auto: Note | null, constat: string, tours: number[] = []): Critere => ({ id, nom: NOMS[id], auto, constat, tours: [...new Set(tours)].slice(0, 4), perso: false });
  const avant = e.questions.filter((q) => r.premierTour === null || q.tour < r.premierTour), offre = siens.find((x) => x.ligne.type === "offre");
  const cedees = siens.filter((x) => x.compte), series = r.series, pire = series.some((s) => s.tendance === "en hausse") ? 0 : series.some((s) => s.tendance !== "en baisse") ? 1 : 2;
  const fin = t.tours.slice(-Math.max(3, Math.ceil(t.tours.length / 5))).filter((x) => SUITE.test(x.texte));
  const s = (k: number) => (k > 1 ? "s" : "");
  return [
    c("questions", e.avant > 1 ? 2 : e.avant ? 1 : 0, `${e.avant || "Aucune"} question${s(e.avant)} ${n ? "avant la première concession" : "dans l'échange"}.`, avant.map((q) => q.tour)),
    c("ecoute", e.part === null ? null : e.part <= PAROLE.bien ? 2 : e.part <= PAROLE.trop ? 1 : 0, e.part === null ? "Aucune parole attribuée." : `${Math.round(100 * e.part)}\u00a0% des mots.`, e.longue ? [e.longue.tour] : []),
    c("position", offre ? 2 : null, offre ? "Position annoncée avec ses chiffres." : "Aucune offre au registre : à juger soi-même.", offre ? [offre.ligne.preuve.tour] : []),
    c("contrepartie", n ? (b.libres === 0 ? 2 : b.libres <= n / 2 ? 1 : 0) : null, n ? `${b.libres} concession${s(b.libres)} sur ${n} sans rien en retour.` : "Aucune concession.", cedees.filter((x) => x.libre).map((x) => x.ligne.preuve.tour)),
    c("rythme", series.length ? pire : null, series.length ? series.map((x) => `${x.enjeu.libelle} : ${x.tailles.map(nombre).join(", puis ")}`).join(". ") + "." : "Moins de deux gestes sur un même enjeu.", series.length ? cedees.filter((x) => series.some((q) => q.enjeu === x.enjeu)).map((x) => x.ligne.preuve.tour) : []),
    c("attente", n > 1 ? (r.suite <= 1 ? 2 : r.suite === 2 ? 1 : 0) : null, n > 1 ? (r.suite > 1 ? `${r.suite} concessions de suite sans que l'autre bouge.` : "Chaque geste a suivi un mouvement de l'autre.") : "Moins de deux concessions."),
    c("clarte", n + b.ambigues ? (b.ambigues === 0 ? 2 : b.ambigues <= n ? 1 : 0) : null, b.ambigues ? `${b.ambigues} promesse${s(b.ambigues)} à demi-mot.` : n ? "Aucune promesse à demi-mot." : "Rien n'a été promis.", siens.filter((x) => x.ligne.type === "concession" && !x.ligne.ferme).map((x) => x.ligne.preuve.tour)),
    c("suite", fin.length ? 2 : 0, fin.length ? "Une suite est annoncée en fin d'échange." : "Aucune suite repérée dans les dernières répliques.", fin.map((x) => x.n)),
    ...perso.map((nom): Critere => ({ id: `perso:${nom}`, nom, auto: null, constat: "Votre critère.", tours: [], perso: true })),
  ];
}
/** La note retenue : celle de la personne si elle a tranché, sinon la proposition. */
export const retenue = (c: Critere, a: Appreciations): Note | null => { const n = a[c.id]?.note; return n === undefined ? c.auto : n; };

export interface Compte { reussis: number; partiels: number; atravailler: number; notes: number }
export function compte(l: Critere[], a: Appreciations): Compte {
  const n = l.map((c) => retenue(c, a)), k = (v: Note) => n.filter((x) => x === v).length;
  return { reussis: k(2), partiels: k(1), atravailler: k(0), notes: k(0) + k(1) + k(2) };
}

/** Ce qui vient d'un fichier : on ne garde que les formes connues. */
export function lireAppreciations(v: unknown): Appreciations {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v).slice(0, 60).flatMap(([k, x]): [string, Appreciation][] => {
    if (k === "__proto__" || typeof x !== "object" || x === null) return [];
    const { note, mot } = x as Appreciation, ok = note === null || note === 0 || note === 1 || note === 2;
    return ok || typeof mot === "string" ? [[k.slice(0, 100), { ...(ok ? { note } : {}), ...(typeof mot === "string" && mot ? { mot: mot.slice(0, 500) } : {}) }]] : [];
  }));
}
export const lireNoms = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim().slice(0, 60)))].slice(0, 12) : []);

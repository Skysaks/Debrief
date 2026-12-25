import type { Analyse } from "./calcul.ts";
import { ROLES, type Role, type Roles, type Transcription } from "./types.ts";

/**
 * Qui parle, combien, et qui questionne. Compté en mots : une transcription ne dit pas toujours combien de temps dure une phrase.
 * Le tour qui porte chaque constat est toujours donné.
 */
export interface Question { tour: number; texte: string; /** Appelle autre chose que oui ou non. */ ouverte: boolean }
export interface Ecoute {
  mots: Record<Role, number>;
  /** Part des mots de chaque côté, de 0 à 1. Nul si personne ne parle. */
  part: number | null;
  /** Plus longue prise de parole, répliques de suite comprises. */
  longue: { tour: number; mots: number; secondes: number | null } | null;
  questions: Question[];
  /** Questions posées avant sa première concession ; toutes, s'il n'a rien cédé. */
  avant: number;
}

const compter = (s: string) => s.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
const DEBUT = /^(?:(?:et|mais|donc|alors|bon|ok|d'accord|and|so|but)[ ,]+)*(?:est-ce|qu['’]est|combien|pourquoi|quels?|quelles?|what|how|why|which|could you|can you|do you|would you|are you|is it)/i;
const OUVERTE = /(?:^|[^\p{L}])(?:comment|pourquoi|qu['’]est-ce|quels?|quelles?|quoi|combien|what|how|why|which)(?![\p{L}])/iu;

/** Phrases qui interrogent. Une transcription automatique oublie souvent le point d'interrogation : l'attaque de phrase compte alors. */
export function questionsDe(texte: string): { texte: string; ouverte: boolean }[] {
  return (texte.match(/[^.!?…]+[.!?…]*/gu) ?? []).map((s) => s.trim()).filter((s) => compter(s) > 1 && (/\?/.test(s) || DEBUT.test(s))).map((s) => ({ texte: s, ouverte: OUVERTE.test(s) }));
}

export function ecouter(t: Transcription, roles: Roles, role: Role, a: Analyse): Ecoute {
  const mots: Record<Role, number> = { vendeur: 0, acheteur: 0 }, questions: Question[] = [];
  let longue: Ecoute["longue"] = null, debutTour = 0, cumul = 0;
  const fermer = (fin: number | null) => {
    if (cumul > (longue?.mots ?? 0)) { const debut = t.tours[debutTour - 1]!.temps; longue = { tour: debutTour, mots: cumul, secondes: debut !== null && fin !== null && fin > debut ? fin - debut : null }; }
    cumul = 0;
  };
  for (const x of t.tours) {
    const r = roles[x.qui];
    if (!r) continue;
    const n = compter(x.texte);
    mots[r] += n;
    if (r !== role) { fermer(x.temps); continue; }
    if (!cumul) debutTour = x.n;
    cumul += n;
    for (const q of questionsDe(x.texte)) questions.push({ tour: x.n, ...q });
  }
  fermer(null);
  const premier = a.rythmes[role].premierTour, total = ROLES.reduce((s, r) => s + mots[r], 0);
  return { mots, part: total ? mots[role] / total : null, longue, questions, avant: questions.filter((q) => premier === null || q.tour < premier).length };
}

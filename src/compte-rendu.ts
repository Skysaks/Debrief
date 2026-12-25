import { valeurLisible, type Analyse } from "./calcul.ts";
import type { Enjeu, Preuve, Role, Transcription, Valeur } from "./types.ts";
import { uniteLisible } from "./unites.ts";

/**
 * Le message de récapitulation envoyé à l'autre partie après l'échange. Il ne contient que ce qui s'est dit :
 * ni coût, ni concession, ni jugement. Ces notions n'entrent pas dans le type, elles ne peuvent donc pas en sortir.
 */
export interface Point { libelle: string; valeur: string; preuve: Preuve | null; /** null si les deux parties ont dit la même chose. */ dernierMot: Role | null }
export interface Engagement { qui: string; texte: string; tour: number }
export interface CompteRendu { convenus: Point[]; aConfirmer: Point[]; engagements: Engagement[] }
export type Langue = "fr" | "en";

/** Unités courantes. Une unité inconnue reste telle qu'elle a été dite. */
const UNITES: Record<string, string> = { mois: "month", jour: "day", jours: "day", semaine: "week", semaines: "week", an: "year", ans: "year", heure: "hour", heures: "hour", licence: "licence", palette: "pallet", personne: "person", personnes: "people", série: "round" };
const dire = (v: Valeur, e: Enjeu | null, langue: Langue) => {
  if (langue === "fr" || typeof v !== "number") return valeurLisible(v, e);
  const n = v.toLocaleString("en-GB", { maximumFractionDigits: 2 }), u = uniteLisible(e?.unite ?? "").split("/").map((m) => UNITES[m] ?? m).join("/");
  if (u.startsWith("€")) return `€${n}${u.slice(1)}`;
  return u === "%" ? `${n}%` : `${n} ${u}${v !== 1 && /^(?:month|day|week|year|hour|licence|pallet|round)$/.test(u) ? "s" : ""}`.trim();
};

export function resumerAccord(a: Analyse, t: Transcription, signes: Record<string, Valeur> = {}, langue: Langue = "fr"): CompteRendu {
  const enjeux = [...new Set(a.lignes.map((l) => l.enjeu).filter((e): e is Enjeu => e !== null))];
  const convenus: Point[] = [], aConfirmer: Point[] = [];
  for (const e of enjeux) {
    if (signes[e.id] !== undefined && signes[e.id] !== null) { convenus.push({ libelle: e.libelle, valeur: dire(signes[e.id]!, e, langue), preuve: null, dernierMot: null }); continue; }
    const lignes = a.lignes.filter((l) => l.enjeu === e && l.apres !== null && l.ligne.type !== "refus");
    const der = lignes.at(-1);
    if (!der) continue;
    const autre = lignes.findLast((l) => l.ligne.partie !== der.ligne.partie);
    const point = { libelle: e.libelle, valeur: dire(der.apres, e, langue), preuve: der.ligne.preuve };
    // Convenu : même valeur des deux côtés, ou ou échange ferme, dans un sens ou dans l'autre. Le reste se confirme par écrit.
    const echange = a.lignes.some((l) => l.compte && l.obtenu.includes(der.ligne));
    if (der.ligne.ferme && ((autre?.ligne.ferme && autre.apres === der.apres) || echange || (der.compte && der.obtenu.length > 0))) convenus.push({ ...point, dernierMot: null });
    else aConfirmer.push({ ...point, dernierMot: der.ligne.partie });
  }
  const engagements = a.lignes.filter((l) => l.ligne.type === "engagement").map((l) => ({ qui: t.tours[l.ligne.preuve.tour - 1]!.qui, texte: l.ligne.preuve.texte, tour: l.ligne.preuve.tour }));
  return { convenus, aConfirmer, engagements };
}

const MOTS = {
  fr: { bonjour: "Bonjour,", intro: "Merci pour notre échange. Voici ce que j'en retiens, pour que nous partions sur la même base.", ok: "Ce dont nous avons convenu :", voir: "Ce qu'il nous reste à confirmer :", suite: "Les prochaines étapes :", fin: "Si un point ne correspond pas à votre compréhension, dites-le-moi.", rien: "Aucun terme n'a été arrêté pour l'instant.", bye: "Cordialement,", s: " :" },
  en: { bonjour: "Hello,", intro: "Thank you for the conversation. Here is what I took away, so that we start from the same page.", ok: "What we agreed:", voir: "What we still need to confirm:", suite: "Next steps:", fin: "If anything here differs from your understanding, please let me know.", rien: "No terms have been settled yet.", bye: "Kind regards,", s: ":" },
};

export function ecrireCompteRendu(c: CompteRendu, langue: Langue = "fr"): string {
  const m = MOTS[langue];
  const liste = (l: Point[]) => l.map((p) => `- ${p.libelle}${m.s} ${p.valeur}`).join("\n");
  return [
    m.bonjour, m.intro,
    c.convenus.length ? `${m.ok}\n${liste(c.convenus)}` : "",
    c.aConfirmer.length ? `${m.voir}\n${liste(c.aConfirmer)}` : "",
    !c.convenus.length && !c.aConfirmer.length ? m.rien : "",
    c.engagements.length ? `${m.suite}\n${c.engagements.map((e) => `- ${e.qui}${m.s} ${langue === "en" ? `“${e.texte}”` : `«\u00a0${e.texte}\u00a0»`}`).join("\n")}` : "",
    m.fin, m.bye,
  ].filter(Boolean).join("\n\n") + "\n";
}


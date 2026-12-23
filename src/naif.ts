import type { Role, Roles, Transcription, TypeLigne } from "./types.ts";

/**
 * Repérage par règles, sans IA. Deux usages : un brouillon hors ligne, et un plancher de comparaison pour le banc
 * d'essai (un modèle qui ne fait pas mieux que ces expressions régulières ne sert à rien).
 * La sortie passe par le même contrôle que celle d'un modèle.
 */

const PRIX = /(\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:,(\d+))?\s*(?:€|euros?)(?:\s+(?:par|la|le)\s+(\p{L}+))?/iu;
const RETRAIT = /\b(je reviens|on revient|je remonte|on repart|je ne peux plus)\b/i;
/** `\b` ignore les lettres accentuées : ces bornes les comptent. */
const mots = (motif: string) => new RegExp(`(?<!\\p{L})(?:${motif})(?!\\p{L})`, "iu");
const CADEAU = mots("offre|offert|offerte|cadeau|à ma charge|je vous l[ae]s? donne|gratuit");
const REFUS = /^(non\b|je ne peux pas|impossible)|,? ce ne sera pas possible|je ne (fais|peux) pas/i;
const ENGAGEMENT = /\bje (vous |le |la |les )*(envoie|adresse|signe|confirme|rappelle|retourne|bloque|vire|fais parvenir)\b|je m'y engage/i;
const ACCORD = mots("d'accord|ça me va|ça nous va|pas de problème|c'est faisable|entendu|c'est bon pour");
const FLOU = mots("devrait|pourrais|pourrait|en principe|éventuellement|à voir|on verra|a priori");
const CONDITION = /(^|[^\p{L}])si vous\b/iu;

const phrases = (s: string) => s.match(/[^.!?]+[.!?]?/g)?.map((p) => p.trim()).filter(Boolean) ?? [];

interface Brouillon {
  id: string; tour: number; partie: Role; citation: string; ferme: boolean; implicite: boolean; contre: string[];
  type: TypeLigne; enjeu: string | null; mode: "vaut" | "aucune"; valeur: number | string | null; unite: string;
}
const VIDE = { enjeu: null, mode: "aucune", valeur: null, unite: "" } as const;

export function reperer(t: Transcription, roles: Roles): { enjeux: unknown[]; lignes: unknown[] } {
  const lignes: Brouillon[] = [];
  const dernier: Partial<Record<Role, number>> = {};
  let unite = "EUR";
  let enAttente: Brouillon | null = null;

  for (const tour of t.tours) {
    const partie = roles[tour.qui];
    if (!partie) continue;
    for (const p of phrases(tour.texte)) {
      if (p.endsWith("?")) continue;
      const base: Omit<Brouillon, "type" | keyof typeof VIDE> = { id: `R${lignes.length + 1}`, tour: tour.n, partie, citation: p, ferme: !FLOU.test(p), implicite: false, contre: [] as string[] };
      const m = PRIX.exec(p);
      const n = m ? Number(m[1]!.replace(/\D/g, "") + (m[2] ? `.${m[2]}` : "")) : null;

      if (enAttente && enAttente.partie !== partie && ACCORD.test(p)) {
        enAttente.contre = [base.id];
        lignes.push({ ...base, type: "contrepartie", ...VIDE });
        enAttente = null;
        continue;
      }
      if (REFUS.test(p)) lignes.push({ ...base, type: "refus", ...VIDE });
      else if (n !== null) {
        const avant: number | undefined = dernier[partie];
        if (avant === undefined && m![3]) unite = `EUR/${m![3].toLowerCase()}`;
        // Un montant sans rapport avec le prix en cours est un autre enjeu : on ne sait pas le nommer, on passe.
        if (avant !== undefined && (n < avant * 0.6 || n > avant * 1.4)) continue;
        const cede = avant !== undefined && (partie === "vendeur" ? n < avant : n > avant);
        const type: TypeLigne | null = avant === undefined ? "offre" : cede ? "concession" : RETRAIT.test(p) ? "retrait" : null;
        dernier[partie] = n;
        if (!type) continue;
        const l: Brouillon = { ...base, type, enjeu: "prix", mode: "vaut", valeur: n, unite };
        lignes.push(l);
        if (type === "concession" && CONDITION.test(p)) enAttente = l;
      } else if (CADEAU.test(p)) {
        lignes.push({ ...base, type: "concession", enjeu: `geste_${lignes.length + 1}`, mode: "vaut", valeur: "accordé", unite: "" });
      } else if (ENGAGEMENT.test(p)) lignes.push({ ...base, type: "engagement", ...VIDE });
    }
  }
  const gestes = lignes.filter((l) => l.enjeu?.startsWith("geste_"));
  return {
    enjeux: [
      { id: "prix", libelle: "Prix", famille: "prix", type: "nombre", unite, hausse_favorise: "vendeur", depart: null, facteurs: [] },
      ...gestes.map((l, i) => ({ id: l.enjeu, libelle: `Geste ${i + 1}, à nommer`, famille: "service", type: "choix", unite: "", hausse_favorise: null, depart: null, facteurs: [] })),
    ],
    lignes,
  };
}

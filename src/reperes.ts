import { ROLES, type Role, type Roles, type Transcription } from "./types.ts";

/** Les sujets qui changent une négociation, repérés par des mots. Un repère dit où regarder ; il ne dit pas ce que la phrase veut dire. */
export interface Repere { nom: string; /** Tours où le sujet apparaît, par côté. */ tours: Record<Role, number[]>; perso: boolean }

const SUJETS: [string, string[]][] = [
  ["Concurrence", ["concurrent*", "concurrence", "autre fournisseur", "autre prestataire", "autre devis", "autre offre", "autres offres", "mieux disant", "moins cher ailleurs", "ailleurs", "competitor*", "another supplier", "other offer*"]],
  ["Budget", ["budget*", "enveloppe", "trop cher", "au-dessus de ce qu", "pas les moyens", "tresorerie", "expensive", "afford"]],
  ["Décideur", ["mon directeur", "ma directrice", "la direction", "mon patron", "mon associe", "comite", "ma hierarchie", "en interne", "faire valider", "validation", "my manager", "my boss", "the board", "approval"]],
  ["Urgence", ["urgent*", "urgence", "avant la fin", "d'ici", "au plus vite", "des que possible", "date limite", "dernier delai", "aujourd'hui", "ce soir", "deadline", "asap", "by the end of"]],
  ["Contrat", ["contrat*", "clause*", "juridique", "avocat*", "resiliation", "resilier", "penalite*", "litige*", "conditions generales", "legal", "termination", "penalty"]],
  ["Risque ou doute", ["inquiet*", "risque*", "crainte*", "peur", "pas convaincu*", "j'hesite", "un doute", "mauvaise experience", "worried", "concern*", "risk*"]],
];
const plat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’]/g, "'").toLowerCase();
/** « contrat* » accepte la suite du mot ; sans étoile, le mot doit être entier. */
const motif = (m: string) => { const p = plat(m.trim()), etoile = p.endsWith("*"); return `${(etoile ? p.slice(0, -1) : p).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}${etoile ? "" : "(?![\\p{L}\\p{N}])"}`; };

export function reperes(t: Transcription, roles: Roles, perso: string[] = []): Repere[] {
  const l = [...SUJETS.map(([nom, mots]) => ({ nom, mots, perso: false })), ...perso.map((m) => ({ nom: m, mots: [m], perso: true }))];
  return l.map(({ nom, mots, perso: p }) => {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${mots.map(motif).join("|")})`, "u"), tours: Record<Role, number[]> = { vendeur: [], acheteur: [] };
    for (const x of t.tours) { const r = roles[x.qui]; if (r && re.test(plat(x.texte))) tours[r].push(x.n); }
    return { nom, tours, perso: p };
  }).filter((r) => r.perso || ROLES.some((x) => r.tours[x].length));
}

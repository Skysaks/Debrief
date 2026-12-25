import { actives, analyser } from "./calcul.ts";
import { autopsier } from "./autopsie.ts";
import { tableau } from "./csv.ts";
import { ecouter } from "./ecoute.ts";
import { criteres, retenue, type Note } from "./grille.ts";
import { habitudes, TITRES, type CodeHabitude } from "./habitudes.ts";
import { notesDe, type Session } from "./session.ts";
import type { Famille, Role } from "./types.ts";

/** Plusieurs négociations côte à côte. Un total n'additionne que ce qui est chiffrable, et dit toujours ce qu'il laisse de côté. */
export interface Resume {
  cle: string;
  titre: string;
  /** AAAA-MM-JJ, ou vide. */
  date: string;
  qui: string[];
  concessions: number;
  libres: number;
  total: number | null;
  sans: number | null;
  nonChiffrables: number;
  premierePosition: number | null;
  habitudes: CodeHabitude[];
  familles: { famille: Famille; net: number | null; libre: boolean }[];
  /** Accord signé et meilleur accord possible, si un mandat du même côté est joint. */
  accord: { signe: number; possible: number | null; reserve: number } | null;
  /** Part des mots de ce côté, de 0 à 1. */
  parole: number | null;
  /** La grille, avec les notes retenues par la personne qui a relu. */
  grille: { id: string; nom: string; note: Note | null }[];
}

export function resumer(s: Session, role: Role, cle: string): Resume {
  const a = analyser(s.registre, s.transcription, s.mandat), b = a.bilans[role], x = autopsier(a, s.mandat, s.accord, s.registre.accord), ec = ecouter(s.transcription, s.roles, role, a), notes = notesDe(s.relecture, role);
  return {
    cle, titre: s.titre, date: s.date ?? "", qui: Object.keys(s.roles).filter((n) => s.roles[n] === role),
    concessions: b.concessions, libres: b.libres, total: b.total, sans: b.sansContrepartie, nonChiffrables: b.nonChiffrables,
    premierePosition: a.rythmes[role].premierePosition, habitudes: [...new Set(habitudes(a, role, s.transcription).map((h) => h.code))],
    familles: actives(a.lignes, role).map((c) => ({ famille: c.enjeu?.famille ?? "autre", net: c.net, libre: c.libre })),
    accord: x && x.partie === role && x.moi !== null ? { signe: x.moi, possible: x.mieux?.moi ?? null, reserve: x.reserve } : null,
    parole: ec.part, grille: criteres(a, ec, role, s.transcription, s.relecture?.criteres).map((c) => ({ id: c.id, nom: c.nom, note: retenue(c, notes) })),
  };
}

export interface Bilan {
  nb: number;
  concessions: number;
  libres: number;
  total: number;
  sans: number;
  /** Négociations où tout ce qui a été cédé est chiffré. */
  completes: number;
  nonChiffrables: number;
  /** Constats, du plus fréquent au moins fréquent, avec le nombre de négociations concernées. */
  frequents: { code: CodeHabitude; nb: number }[];
  familles: { famille: Famille; nb: number; libres: number; net: number }[];
  /** Par critère de la grille : du plus souvent à travailler au plus souvent réussi. Les échanges sans note n'y comptent pas. */
  methode: { nom: string; reussis: number; partiels: number; atravailler: number; notes: number }[];
}

export function cumuler(l: Resume[]): Bilan {
  const somme = (f: (r: Resume) => number) => l.reduce((s, r) => s + f(r), 0);
  const codes = new Map<CodeHabitude, number>(), fam = new Map<Famille, { nb: number; libres: number; net: number }>();
  for (const r of l) {
    for (const h of r.habitudes) codes.set(h, (codes.get(h) ?? 0) + 1);
    for (const f of r.familles) { const x = fam.get(f.famille) ?? { nb: 0, libres: 0, net: 0 }; x.nb++; if (f.libre) x.libres++; x.net += f.net ?? 0; fam.set(f.famille, x); }
  }
  const met = new Map<string, Bilan["methode"][number]>();
  for (const r of l) for (const g of r.grille) {
    if (g.note === null) continue;
    const m = met.get(g.id) ?? { nom: g.nom, reussis: 0, partiels: 0, atravailler: 0, notes: 0 };
    m.notes++;
    if (g.note === 2) m.reussis++; else if (g.note === 1) m.partiels++; else m.atravailler++;
    met.set(g.id, m);
  }
  const niveau = (m: Bilan["methode"][number]) => (2 * m.reussis + m.partiels) / (2 * m.notes);
  return {
    methode: [...met.values()].sort((a, b) => niveau(a) - niveau(b) || b.notes - a.notes),
    nb: l.length, concessions: somme((r) => r.concessions), libres: somme((r) => r.libres), total: somme((r) => r.total ?? 0), sans: somme((r) => r.sans ?? 0),
    completes: l.filter((r) => r.nonChiffrables === 0).length, nonChiffrables: somme((r) => r.nonChiffrables),
    frequents: [...codes].filter(([c]) => c !== "echange" && c !== "aucune").map(([code, nb]) => ({ code, nb })).sort((a, b) => b.nb - a.nb),
    familles: [...fam].map(([famille, x]) => ({ famille, ...x })).sort((a, b) => b.net - a.net || b.nb - a.nb),
  };
}

export const suiviCsv = (l: Resume[]): string => tableau([
  ["Négociation", "Date", "Qui", "Concessions", "Sans contrepartie", "Cédé (€)", "Dont sans contrepartie (€)", "Non chiffrables", "Première concession (% de l'échange)", "Accord signé (sur 100)", "Meilleur accord possible", "Réserve", "Constats", "Part des mots (%)", "À travailler", "Réussi"],
  ...l.map((r) => [r.titre, r.date, r.qui.join(", "), r.concessions, r.libres, r.total, r.sans, r.nonChiffrables, r.premierePosition === null ? null : Math.round(100 * r.premierePosition),
    r.accord && Math.round(r.accord.signe), r.accord?.possible ? Math.round(r.accord.possible) : null, r.accord && r.accord.reserve, r.habitudes.map((h) => TITRES[h]).join(", "), r.parole === null ? null : Math.round(100 * r.parole), ...[0, 2].map((n) => r.grille.filter((g) => g.note === n).map((g) => g.nom).join(", "))]),
]);

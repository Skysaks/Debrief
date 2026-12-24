import { actives, analyser } from "./calcul.ts";
import { autopsier } from "./autopsie.ts";
import { tableau } from "./csv.ts";
import { habitudes, TITRES, type CodeHabitude } from "./habitudes.ts";
import type { Session } from "./session.ts";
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
}

export function resumer(s: Session, role: Role, cle: string): Resume {
  const a = analyser(s.registre, s.transcription, s.mandat), b = a.bilans[role], x = autopsier(a, s.mandat, s.accord, s.registre.accord);
  return {
    cle, titre: s.titre, date: s.date ?? "", qui: Object.keys(s.roles).filter((n) => s.roles[n] === role),
    concessions: b.concessions, libres: b.libres, total: b.total, sans: b.sansContrepartie, nonChiffrables: b.nonChiffrables,
    premierePosition: a.rythmes[role].premierePosition, habitudes: [...new Set(habitudes(a, role, s.transcription).map((h) => h.code))],
    familles: actives(a.lignes, role).map((c) => ({ famille: c.enjeu?.famille ?? "autre", net: c.net, libre: c.libre })),
    accord: x && x.partie === role && x.moi !== null ? { signe: x.moi, possible: x.mieux?.moi ?? null, reserve: x.reserve } : null,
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
}

export function cumuler(l: Resume[]): Bilan {
  const somme = (f: (r: Resume) => number) => l.reduce((s, r) => s + f(r), 0);
  const codes = new Map<CodeHabitude, number>(), fam = new Map<Famille, { nb: number; libres: number; net: number }>();
  for (const r of l) {
    for (const h of r.habitudes) codes.set(h, (codes.get(h) ?? 0) + 1);
    for (const f of r.familles) { const x = fam.get(f.famille) ?? { nb: 0, libres: 0, net: 0 }; x.nb++; if (f.libre) x.libres++; x.net += f.net ?? 0; fam.set(f.famille, x); }
  }
  return {
    nb: l.length, concessions: somme((r) => r.concessions), libres: somme((r) => r.libres), total: somme((r) => r.total ?? 0), sans: somme((r) => r.sans ?? 0),
    completes: l.filter((r) => r.nonChiffrables === 0).length, nonChiffrables: somme((r) => r.nonChiffrables),
    frequents: [...codes].filter(([c]) => c !== "echange" && c !== "aucune").map(([code, nb]) => ({ code, nb })).sort((a, b) => b.nb - a.nb),
    familles: [...fam].map(([famille, x]) => ({ famille, ...x })).sort((a, b) => b.net - a.net || b.nb - a.nb),
  };
}

export const suiviCsv = (l: Resume[]): string => tableau([
  ["Négociation", "Date", "Qui", "Concessions", "Sans contrepartie", "Cédé (€)", "Dont sans contrepartie (€)", "Non chiffrables", "Première concession (% de l'échange)", "Accord signé (sur 100)", "Meilleur accord possible", "Réserve", "Constats"],
  ...l.map((r) => [r.titre, r.date, r.qui.join(", "), r.concessions, r.libres, r.total, r.sans, r.nonChiffrables, r.premierePosition === null ? null : Math.round(100 * r.premierePosition),
    r.accord && Math.round(r.accord.signe), r.accord?.possible ? Math.round(r.accord.possible) : null, r.accord && r.accord.reserve, r.habitudes.map((h) => TITRES[h]).join(", ")]),
]);

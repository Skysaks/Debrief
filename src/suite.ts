import type { Analyse } from "./calcul.ts";
import { tableau } from "./csv.ts";
import type { Role } from "./types.ts";

/**
 * La négociation suivante part de celle-ci : ce que j'avais demandé devient l'objectif, ce que j'ai signé devient la limite.
 * C'est un point de départ à corriger. L'importance de chaque enjeu ne se lit pas dans un échange : elle reste à 5 sur 10.
 */
export function enjeuxSuivants(a: Analyse, role: Role): (string | number | null)[][] {
  const res: (string | number | null)[][] = [];
  for (const e of new Set(a.lignes.map((l) => l.enjeu))) {
    if (!e) continue;
    const l = a.lignes.filter((x) => x.enjeu === e && x.apres !== null && x.ligne.type !== "refus" && x.ligne.ferme);
    const miennes = l.filter((x) => x.ligne.partie === role), siennes = l.filter((x) => x.ligne.partie !== role);
    if (e.type === "nombre") {
      const vise = miennes[0]?.apres ?? siennes.at(-1)?.apres, signe = l.at(-1)?.apres;
      if (typeof vise !== "number" || typeof signe !== "number" || vise === signe) continue;
      res.push([e.libelle, e.unite.replace(/\bEUR\b/g, "€"), vise, signe, 5, null, null]);
    } else {
      const depart = e.depart ?? "non", fin = l.at(-1)?.apres;
      if (typeof fin !== "string" || fin === depart) continue;
      const jaiCede = l.at(-1)!.ligne.partie === role;
      res.push([e.libelle, null, null, null, 5, null, (jaiCede ? [depart, fin] : [fin, depart]).join(" | ")]);
    }
  }
  return res;
}
export const tableauSuivant = (a: Analyse, role: Role): string => tableau([["Enjeu", "Unité", "Je vise", "J'accepte jusqu'à", "Importance (0 à 10)", "Arrondi", "Options"], ...enjeuxSuivants(a, role)]);

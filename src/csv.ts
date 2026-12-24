import { valeurLisible, type Analyse } from "./calcul.ts";
import type { Transcription } from "./types.ts";

/** Pour Excel en français : point-virgule, virgule décimale, BOM. Une cellule qui commencerait par une formule est désamorcée. */
export const cellule = (v: string | number | null): string => {
  if (v === null) return "";
  const s = typeof v === "number" ? String(Math.round(v * 100) / 100).replace(".", ",") : /^[=+\-@\t]/.test(v) ? `'${v}` : v;
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const tableau = (lignes: (string | number | null)[][]): string => `\uFEFF${lignes.map((l) => l.map(cellule).join(";")).join("\r\n")}\r\n`;

export const registreCsv = (a: Analyse, t: Transcription): string => tableau([
  ["Tour", "Qui", "Partie", "Mouvement", "Ferme", "Enjeu", "Avant", "Après", "Coût (€)", "Reste cédé (€)", "Points du mandat", "Contrepartie", "Citation"],
  ...a.lignes.map((c) => [
    c.ligne.preuve.tour, t.tours[c.ligne.preuve.tour - 1]?.qui ?? "", c.ligne.partie, c.ligne.type, c.ligne.ferme ? "oui" : "non", c.enjeu?.libelle ?? "",
    c.avant === null ? null : typeof c.avant === "number" ? c.avant : valeurLisible(c.avant, c.enjeu), c.apres === null ? null : typeof c.apres === "number" ? c.apres : valeurLisible(c.apres, c.enjeu),
    c.ligne.type === "concession" || c.ligne.type === "retrait" ? c.cout : null, c.compte ? c.net : null, c.points,
    c.ligne.type !== "concession" ? "" : c.obtenu.length ? c.obtenu.map((o) => `tour ${o.preuve.tour}`).join(", ") : "aucune", c.ligne.preuve.texte,
  ]),
]);

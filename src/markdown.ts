import { analyser, valeurLisible } from "./calcul.ts";
import { proposerPiste, RESERVE } from "./pistes.ts";
import { ROLES, type Nego, type Registre, type Transcription } from "./types.ts";
import { euros } from "./unites.ts";

const cellule = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

/** Registre lisible, à coller dans une note ou un compte rendu. */
export function enMarkdown(reg: Registre, t: Transcription, mandat: Nego | null = null): string {
  const a = analyser(reg, t, mandat);
  const out = ["# Registre des concessions", ""];
  for (const r of ROLES) {
    const b = a.bilans[r];
    const total = b.total === null ? "non chiffrable" : euros(b.total);
    out.push(`- **Côté ${r}** : ${b.concessions} concession(s), ${total}, dont ${b.sansContrepartie === null ? "non chiffrable" : euros(b.sansContrepartie)} sans contrepartie (${b.libres} sur ${b.concessions}).${b.nonChiffrables ? ` ${b.nonChiffrables} non chiffrable(s).` : ""}`);
  }
  out.push("", "| Tour | Partie | Mouvement | Enjeu | De → à | Coût | Contre | Citation |", "| ---: | --- | --- | --- | --- | ---: | --- | --- |");
  for (const c of a.lignes) {
    const l = c.ligne;
    const cout = l.type === "concession" || l.type === "retrait" ? (c.cout === null ? "non chiffrable" : euros(c.cout)) : "";
    const contre = l.type !== "concession" ? "" : c.obtenu.map((x) => `tour ${x.preuve.tour}`).join(", ") || "rien";
    out.push(`| ${l.preuve.tour} | ${l.partie} | ${l.type}${l.ferme ? "" : " (ambigu)"} | ${cellule(c.enjeu?.libelle ?? "")} | ${c.apres === null ? "" : cellule(`${valeurLisible(c.avant, c.enjeu)} → ${valeurLisible(c.apres, c.enjeu)}`)} | ${cout} | ${contre} | ${cellule(l.preuve.texte)} |`);
  }
  for (const r of ROLES) {
    if (!a.moments[r].length) continue;
    const dites = new Set<string>();
    out.push("", `## Moments les plus coûteux, côté ${r}`, "");
    for (const c of a.moments[r]) out.push(`- Tour ${c.ligne.preuve.tour}, ${euros(c.net!)} (${c.enjeu!.libelle}) : « ${c.ligne.preuve.texte} ». ${proposerPiste(c, a, mandat, dites).texte}`);
    out.push("", RESERVE);
  }
  if (reg.rejets.length) out.push("", "## Lignes rejetées", "", ...reg.rejets.map((r) => `- ${r.objet} : « ${r.citation} ». ${r.motif}`));
  return out.join("\n") + "\n";
}

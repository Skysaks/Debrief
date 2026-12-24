import type { Analyse, LigneCalculee } from "./calcul.ts";
import { actives, SEUIL_SYMBOLIQUE } from "./calcul.ts";
import type { Role, Transcription } from "./types.ts";
import { euros, nombre } from "./unites.ts";

/**
 * Des constats comptés dans le registre, chacun avec sa règle et ses tours. Ce sont des repères de travail tirés des usages
 * de la négociation : ni une note, ni un jugement sur la personne.
 */
export type CodeHabitude = "sans_contrepartie" | "tot" | "affilee" | "taille" | "symbolique" | "flou" | "echange" | "aucune";
export interface Habitude { code: CodeHabitude; bon: boolean; constat: string; essayer: string; tours: number[] }

/** Première concession avant le quart de l'échange : le plus souvent, on ne sait pas encore ce que l'autre veut. */
export const TOT = 0.25;

export const TITRES: Record<CodeHabitude, string> = {
  sans_contrepartie: "Cède sans rien demander", tot: "Cède tôt", affilee: "Cède plusieurs fois de suite", taille: "Fait des gestes qui ne diminuent pas",
  symbolique: "Accepte une contrepartie symbolique", flou: "Laisse des promesses floues", echange: "Échange ce qui est cédé", aucune: "N'a rien cédé",
};

export function habitudes(a: Analyse, role: Role, t: Transcription): Habitude[] {
  const l = actives(a.lignes, role), r = a.rythmes[role], b = a.bilans[role];
  const tours = (x: LigneCalculee[]) => [...new Set(x.map((c) => c.ligne.preuve.tour))];
  const res: Habitude[] = [];
  const dire = (code: CodeHabitude, bon: boolean, constat: string, essayer: string, x: LigneCalculee[] = []) => res.push({ code, bon, constat, essayer, tours: tours(x) });
  const flous = a.lignes.filter((c) => c.ligne.partie === role && c.ligne.type === "concession" && !c.ligne.ferme);
  if (!l.length && !flous.length) return [{ code: "aucune", bon: true, constat: "Aucune concession au registre.", essayer: "Vérifier que rien n'a été cédé à demi-mot.", tours: [] }];

  const libres = l.filter((c) => c.libre);
  if (libres.length) dire("sans_contrepartie", false, `${libres.length} concession${libres.length > 1 ? "s" : ""} sur ${l.length} sans rien demander${b.sansContrepartie ? `, soit ${euros(b.sansContrepartie)}` : ""}.`, "Avant d'annoncer un geste, finir la phrase « si vous… ». Le silence qui suit appartient à l'autre.", libres);
  if (r.premierePosition !== null && r.premierePosition <= TOT && r.premierTour) dire("tot", false, `Premier geste au tour ${r.premierTour} sur ${t.tours.length}.`, "Poser deux questions avant le premier chiffre qui bouge : qu'est-ce qui compte le plus, et qui d'autre décide.", l.filter((c) => c.ligne.preuve.tour === r.premierTour));
  if (r.suite > 1) dire("affilee", false, `${r.suite} concessions de suite sans que l'autre bouge.`, "Après un geste, attendre une réponse avant le suivant.", l);
  for (const s of r.series) if (s.tendance === "en hausse" || (s.tendance === "constantes" && s.tailles.length > 2)) {
    dire("taille", false, `Sur ${s.enjeu.libelle.toLowerCase()}, des gestes de ${s.tailles.map(nombre).join(", puis ")}.`, "Des gestes de plus en plus petits annoncent la limite. Des gestes égaux annoncent qu'il en reste.", l.filter((c) => c.enjeu === s.enjeu));
  }
  const symboles = l.filter((c) => c.rendement !== null && c.rendement < SEUIL_SYMBOLIQUE);
  if (symboles.length) dire("symbolique", false, `${symboles.length} contrepartie${symboles.length > 1 ? "s" : ""} qui vau${symboles.length > 1 ? "lent" : "t"} moins du quart de ce qui a été cédé.`, "Chiffrer la contrepartie avant de dire oui.", symboles);
  if (flous.length) dire("flou", false, `${flous.length} promesse${flous.length > 1 ? "s" : ""} à demi-mot.`, "Reformuler tout de suite en un terme précis, ou dire clairement que ce n'est pas acquis.", flous);
  const bons = l.filter((c) => !c.libre && !symboles.includes(c));
  if (bons.length) dire("echange", true, `${bons.length} concession${bons.length > 1 ? "s" : ""} sur ${l.length} échangée${bons.length > 1 ? "s" : ""} contre quelque chose.`, "À reproduire : c'est le bon réflexe.", bons);
  return res;
}

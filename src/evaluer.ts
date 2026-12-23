import { analyser } from "./calcul.ts";
import { transcriptionDuCas, type Cas } from "./cas.ts";
import { ROLES, type Ligne, type Registre } from "./types.ts";
import { verifier } from "./verifier.ts";

/** Comparaison d'un registre produit au registre de référence. Ne connaît ni le modèle ni le prompt. */

export interface Compte { justes: number; trop: number; manquees: number }
export interface ResultatCas {
  id: string;
  piege: string | null;
  global: Compte;
  concessions: Compte;
  proposees: number;
  citationsRejetees: number;
  autresRejets: number;
  valeurs: { justes: number; total: number };
  echanges: { justes: number; total: number };
  coutExact: boolean;
  erreurs: string[];
  panne: string | null;
}

/** Une concession prise pour ferme alors qu'elle est ambiguë est une erreur, pas un demi-succès. */
const nature = (l: Ligne) => (l.type === "concession" && !l.ferme ? "concession ambiguë" : l.type);

function recouvre(a: Ligne, b: Ligne): boolean {
  if (a.preuve.tour !== b.preuve.tour) return false;
  const commun = Math.min(a.preuve.fin, b.preuve.fin) - Math.max(a.preuve.debut, b.preuve.debut);
  return commun >= 0.5 * Math.min(a.preuve.fin - a.preuve.debut, b.preuve.fin - b.preuve.debut);
}

const decrire = (l: Ligne) => `${nature(l)} ${l.partie}, tour ${l.preuve.tour} : « ${l.preuve.texte} »`;
const REJET_CITATION = new Set(["citation_absente", "citation_introuvable", "citation_vague", "mauvais_interlocuteur"]);

export function evaluer(c: Cas, reg: Registre, panne: string | null = null): ResultatCas {
  const t = transcriptionDuCas(c);
  const ref = verifier(c.extraction, t, c.roles, "reference");
  const calculRef = analyser(ref, t), calcul = analyser(reg, t);
  const libre = new Map([...calculRef.lignes, ...calcul.lignes].map((x) => [x.ligne, x.libre]));

  const restantes = new Set(reg.lignes);
  const paires: [Ligne, Ligne][] = [];
  for (const r of ref.lignes) {
    const candidates = [...restantes].filter((p) => p.partie === r.partie && nature(p) === nature(r) && recouvre(p, r));
    const choisie = candidates.find((p) => p.valeur === r.valeur) ?? candidates[0];
    if (choisie) { paires.push([r, choisie]); restantes.delete(choisie); }
  }
  const trop = [...restantes].filter((p) => !c.toleres.some((x) => x.tour === p.preuve.tour && x.partie === p.partie && x.type === p.type && (!x.ambigu || !p.ferme)));
  const manquees = ref.lignes.filter((r) => !paires.some(([x]) => x === r));
  const compter = (f: (l: Ligne) => boolean): Compte => ({ justes: paires.filter(([r]) => f(r)).length, trop: trop.filter(f).length, manquees: manquees.filter(f).length });
  const chiffrees = paires.filter(([r]) => typeof r.valeur === "number");
  const cedees = paires.filter(([r]) => r.type === "concession" && r.ferme);

  return {
    id: c.id, piege: c.piege, panne,
    global: compter(() => true),
    concessions: compter((l) => l.type === "concession"),
    proposees: reg.proposees,
    citationsRejetees: reg.rejets.filter((r) => REJET_CITATION.has(r.code)).length,
    autresRejets: reg.rejets.filter((r) => !REJET_CITATION.has(r.code)).length,
    valeurs: { justes: chiffrees.filter(([r, p]) => r.valeur === p.valeur).length, total: chiffrees.length },
    echanges: { justes: cedees.filter(([r, p]) => libre.get(r) === libre.get(p)).length, total: cedees.length },
    coutExact: !panne && ROLES.every((r) => calculRef.bilans[r].total === calcul.bilans[r].total && calculRef.bilans[r].sansContrepartie === calcul.bilans[r].sansContrepartie),
    erreurs: [...(panne ? [`panne : ${panne}`] : []), ...trop.map((l) => `en trop — ${decrire(l)}`), ...manquees.map((l) => `manquée — ${decrire(l)}`)],
  };
}

export const precision = (c: Compte) => (c.justes + c.trop ? c.justes / (c.justes + c.trop) : null);
export const rappel = (c: Compte) => (c.justes + c.manquees ? c.justes / (c.justes + c.manquees) : null);

export function cumuler(rs: ResultatCas[]) {
  const somme = (f: (r: ResultatCas) => number) => rs.reduce((s, r) => s + f(r), 0);
  const compte = (k: "global" | "concessions"): Compte => ({ justes: somme((r) => r[k].justes), trop: somme((r) => r[k].trop), manquees: somme((r) => r[k].manquees) });
  return {
    cas: rs.length, global: compte("global"), concessions: compte("concessions"),
    proposees: somme((r) => r.proposees), citationsRejetees: somme((r) => r.citationsRejetees), autresRejets: somme((r) => r.autresRejets),
    valeurs: { justes: somme((r) => r.valeurs.justes), total: somme((r) => r.valeurs.total) },
    echanges: { justes: somme((r) => r.echanges.justes), total: somme((r) => r.echanges.total) },
    coutsExacts: somme((r) => Number(r.coutExact)), pannes: somme((r) => Number(r.panne !== null)),
  };
}

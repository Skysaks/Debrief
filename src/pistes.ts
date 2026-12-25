import { positionDe, satisfait, titulaire, utilite, type Analyse, type LigneCalculee } from "./calcul.ts";
import { lireNombre } from "./nombres.ts";
import { nombre, uniteLisible } from "./unites.ts";
import type { Conditions, Famille, Nego } from "./types.ts";

/**
 * Une contrepartie qui aurait pu être demandée. C'est une piste choisie par des règles lisibles, pas une prédiction :
 * rien ne dit que l'autre partie aurait accepté.
 */

export interface Piste { texte: string; source: "mandat" | "usage"; /** Ce qu'on demande, à placer dans une phrase : « un volume minimum garanti ». */ quoi: string }

const USAGES_VENDEUR: Partial<Record<Famille, [Famille, string][]>> = {
  prix: [["duree", "une durée d'engagement plus longue"], ["volume", "un volume minimum garanti"], ["paiement", "un règlement plus rapide"], ["visibilite", "l'autorisation de citer ce client en référence"]],
  remise: [["volume", "un volume minimum garanti"], ["duree", "une durée d'engagement plus longue"], ["paiement", "un règlement à la commande"]],
  service: [["delai", "une date de signature ferme"], ["visibilite", "un témoignage ou une étude de cas"], ["duree", "une durée d'engagement plus longue"]],
  paiement: [["paiement", "un acompte à la commande"], ["volume", "un volume minimum garanti"]],
  garantie: [["service", "un contrat d'entretien payant"], ["delai", "une date de signature ferme"]],
  delai: [["paiement", "un acompte à la commande"], ["prix", "un supplément pour délai court"]],
  duree: [["paiement", "un règlement d'avance"], ["volume", "un volume minimum garanti"]],
  volume: [["prix", "un prix unitaire réévalué"], ["duree", "une durée d'engagement plus longue"]],
  exclusivite: [["volume", "un volume minimum garanti"], ["duree", "une durée limitée de l'exclusivité"]],
};
const PAR_DEFAUT_VENDEUR: [Famille, string][] = [["delai", "une date de signature ferme"], ["paiement", "un acompte à la commande"]];
const USAGES_ACHETEUR: [Famille, string][] = [
  ["service", "un service inclus (livraison, formation, installation)"], ["paiement", "un délai de règlement plus long"],
  ["garantie", "une garantie étendue"], ["delai", "un délai de livraison ferme"],
];

const conditions = (t: Conditions, m: Nego) =>
  Object.entries(t).map(([id, c]) => {
    const e = m.enjeux.find((x) => x.id === id);
    const v = (n: number) => `${nombre(n)}${e?.unite ? `\u00a0${uniteLisible(e.unite, n)}` : ""}`;
    const n = typeof c === "object" ? null : lireNombre(c);
    const lu = typeof c !== "object" ? (n === null ? String(c) : v(n))
      : [c.min != null ? `au moins ${v(c.min)}` : "", c.max != null ? `au plus ${v(c.max)}` : ""].filter(Boolean).join(", ");
    return `« ${e?.libelle ?? id} : ${lu} »`;
  }).join(" et ");

export function proposerPiste(c: LigneCalculee, a: Analyse, mandat: Nego | null, dejaDites: Set<string>): Piste {
  const { partie } = c.ligne;
  const id = c.enjeu?.id ?? "";

  // 1. Ce que le mandat exigeait en échange. La règle ne vaut que pour la partie qui le détient.
  const prevue = titulaire(mandat) === partie ? mandat?.contreparties.find((x) => id in x.si && satisfait(x.si[id]!, c.apres)) : undefined;
  if (mandat && prevue) {
    const obtenue = Object.entries(prevue.alors).every(([k, v]) => c.obtenu.some((o) => o.enjeu === k && satisfait(v, a.lignes.find((x) => x.ligne === o)?.apres ?? null)));
    return { source: "mandat", quoi: conditions(prevue.alors, mandat).replace(/[«»]\s?|\s?»/g, "").trim(), texte: obtenue ? `Contrepartie exigée par le mandat, et obtenue : ${conditions(prevue.alors, mandat)}.` : `À ce niveau, le mandat exigeait en échange ${conditions(prevue.alors, mandat)}.` };
  }
  const position = positionDe(mandat, partie);
  if (mandat && position?.source === "declare") {
    // À défaut, l'enjeu du mandat qui pesait le plus et sur lequel rien n'a été obtenu.
    const obtenus = new Set(a.lignes.filter((l) => l.ligne.partie !== partie && l.compte).map((l) => l.enjeu?.id));
    const lourd = Object.entries(position.poids).filter(([e]) => e !== id && !obtenus.has(e)
      && (position.utilites[e]?.some(([, u]) => u !== utilite(position.utilites[e]!, position.utilites[e]![0]![0])) ?? false))
      .sort((x, y) => y[1] - x[1])[0];
    const e = mandat.enjeux.find((x) => x.id === lourd?.[0]);
    if (e) return { source: "mandat", quoi: `un geste de votre part sur «\u00a0${e.libelle.toLowerCase()}\u00a0»`, texte: `Demander un mouvement sur « ${e.libelle} », l'enjeu qui pesait le plus dans le mandat parmi ceux où rien n'a été obtenu.` };
  }

  // 2. Un sujet déjà sur la table, où l'autre partie n'a pas encore bougé.
  const bouges = new Set(a.lignes.filter((l) => l.ligne.partie !== partie && (l.compte || l.ligne.type === "contrepartie")).map((l) => l.enjeu?.famille));
  const usages = partie === "vendeur" ? USAGES_VENDEUR[c.enjeu?.famille ?? "autre"] ?? PAR_DEFAUT_VENDEUR : USAGES_ACHETEUR;
  const enPlus = c.obtenu.length > 0;
  const choix = usages.find(([f, u]) => !bouges.has(f) && !dejaDites.has(u)) ?? usages.find(([, u]) => !dejaDites.has(u)) ?? usages[0]!;
  dejaDites.add(choix[1]);
  return { source: "usage", quoi: choix[1], texte: `${enPlus ? "En plus de ce qui a été obtenu, demander" : "Demander"} ${choix[1]}.` };
}

export const RESERVE = "Piste de travail : rien ne dit que l'autre partie aurait accepté.";

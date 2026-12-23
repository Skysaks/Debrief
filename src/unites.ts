import { sansAccent } from "./texte.ts";
import type { Enjeu, Facteur } from "./types.ts";

/**
 * Contrôle dimensionnel. Un coût n'est affiché que si le produit « écart × facteurs » se réduit à des euros.
 * 3 €/licence/mois × 120 licences × 12 mois = €. Sans le nombre de mois, le résultat n'est pas un montant :
 * la fonction dit ce qui manque au lieu d'estimer.
 */

interface Dimension { echelle: number; exposants: Map<string, number> }

const TEMPS: Record<string, number> = { an: 12, annee: 12, trimestre: 3, mois: 1, semaine: 84 / 365, jour: 12 / 365 };

function atome(brut: string): { nom: string; echelle: number } {
  const u = sansAccent(brut).replace(/\s*(ht|ttc|hors taxes?)$/, "").trim();
  if (/^(eur|euros?|€)$/.test(u)) return { nom: "EUR", echelle: 1 };
  if (/^(k€|keur|k euros?|milliers? d'euros)$/.test(u)) return { nom: "EUR", echelle: 1000 };
  if (/^(%|pour ?cents?|points?)$/.test(u)) return { nom: "", echelle: 0.01 };
  const singulier = u === "mois" ? u : u.replace(/s$/, "");
  const duree = TEMPS[singulier];
  return duree ? { nom: "mois", echelle: duree } : { nom: singulier, echelle: 1 };
}

export function dimension(unite: string): Dimension {
  const exposants = new Map<string, number>();
  let echelle = 1;
  const morceaux = unite.replace(/\s+(et\s+)?par\s+/gi, "/").split("/").map((m) => m.trim());
  morceaux.forEach((m, i) => {
    if (!m) return;
    const a = atome(m);
    echelle *= i === 0 ? a.echelle : 1 / a.echelle;
    if (a.nom) exposants.set(a.nom, (exposants.get(a.nom) ?? 0) + (i === 0 ? 1 : -1));
  });
  return { echelle, exposants };
}

const normaliser = (e: Map<string, number>) => new Map([...e].filter(([, n]) => n !== 0));

export interface Manque { question: string; libelle: string; unite: string }
export type Chiffrage = { ok: true; parUnite: number } | { ok: false; manques: Manque[] };

const PLURIEL = (u: string) => (/[sx]$/.test(u) ? u : u + "s");

/** Combien vaut, en euros, une unité d'écart sur cet enjeu ? */
export function chiffrer(enjeu: Enjeu): Chiffrage {
  const unite = enjeu.type === "choix" ? "" : enjeu.unite;
  let { echelle, exposants } = dimension(unite);
  let valeur = 1;
  for (const f of enjeu.facteurs) {
    const d = dimension(f.unite);
    echelle *= d.echelle;
    valeur *= f.valeur;
    for (const [nom, n] of d.exposants) exposants.set(nom, (exposants.get(nom) ?? 0) + n);
  }
  exposants = normaliser(exposants);
  if (exposants.size === 1 && exposants.get("EUR") === 1) return { ok: true, parUnite: valeur * echelle };

  const manques: Manque[] = [];
  const euros = exposants.get("EUR") ?? 0;
  for (const [nom, n] of exposants) {
    if (nom === "EUR") continue;
    if (n < 0) manques.push({ question: `Nombre de ${nom === "mois" ? "mois" : PLURIEL(nom)}`, libelle: PLURIEL(nom), unite: nom });
    else if (enjeu.famille === "paiement" && nom === "mois") {
      if (euros <= 0) manques.push({ question: "Montant concerné (€)", libelle: "montant concerné", unite: "EUR" });
      manques.push({ question: "Coût de l'argent (% par an)", libelle: "coût de l'argent", unite: "%/an" });
    } else if (euros <= 0) {
      const u = enjeu.unite.split("/")[0]!.trim();
      manques.push({ question: `Valeur en € par ${u}`, libelle: `valeur par ${u}`, unite: `EUR/${u}` });
    }
  }
  if (manques.length === 0 && euros <= 0) {
    manques.push(enjeu.type === "choix"
      ? { question: "Valeur (€)", libelle: "valeur", unite: "EUR" }
      : { question: "Montant de base (€)", libelle: "montant de base", unite: "EUR" });
  }
  return { ok: false, manques };
}

const NOMBRE = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
export const nombre = (n: number) => NOMBRE.format(n).replace(/\u202f/g, "\u00a0");
export const euros = (n: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: Number.isInteger(Math.round(n * 100) / 100) ? 0 : 2 }).format(n).replace(/\u202f/g, "\u00a0")}\u00a0€`;

/** « EUR/licence/mois » → « €/licence/mois » ; « jour » → « jours » au pluriel. */
export function uniteLisible(unite: string, n = 1): string {
  if (!unite) return "";
  const [tete, ...reste] = unite.split("/").map((m) => m.trim());
  const t = /^(eur|euros?|€)$/i.test(tete!) ? "€" : Math.abs(n) >= 2 && !/^%/.test(tete!) ? PLURIEL(tete!) : tete!;
  return [t, ...reste].join("/");
}

export const facteurLisible = (f: Facteur) => {
  const u = uniteLisible(f.unite, f.valeur);
  return `${nombre(f.valeur)}\u00a0${u}`;
};

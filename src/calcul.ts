import { chiffrer, dimension, euros, facteurLisible, nombre, uniteLisible, type Manque } from "./unites.ts";
import {
  ROLES, type Condition, type Enjeu, type Ligne, type Nego, type NegoPosition, type Registre, type Role, type Transcription, type Valeur,
} from "./types.ts";

/**
 * Tous les montants naissent ici. Le coût d'une concession est l'écart avec la position précédente
 * de la même partie, multiplié par les facteurs prouvés ou saisis. Ce n'est pas une perte de marge.
 */

export interface LigneCalculee {
  ligne: Ligne;
  enjeu: Enjeu | null;
  avant: Valeur;
  apres: Valeur;
  /** Écart en unités de l'enjeu, positif quand la partie cède. */
  ecart: number | null;
  /** Coût brut en euros ; négatif pour un retrait. */
  cout: number | null;
  /** Coût restant après reprise éventuelle. */
  net: number | null;
  /** Part encore cédée après reprise, de 0 à 1. */
  reste: number;
  points: number | null;
  detail: string;
  raison: string;
  manques: Manque[];
  /** Entre dans les totaux. */
  compte: boolean;
  libre: boolean;
  obtenu: Ligne[];
  /** Ce que valent, pour celui qui a cédé, les contreparties obtenues. null : non chiffrable. */
  recu: { euros: number | null; points: number | null };
  /** Valeur reçue pour 1 cédé, en points si un mandat le permet, sinon en euros. */
  rendement: number | null;
  alertes: string[];
}

export interface Bilan {
  /** null : des concessions existent mais aucune n'est chiffrable. */
  total: number | null;
  sansContrepartie: number | null;
  part: number | null;
  concessions: number;
  libres: number;
  nonChiffrables: number;
  ambigues: number;
  points: number | null;
}

export interface Serie { enjeu: Enjeu; tailles: number[]; tendance: "en baisse" | "en hausse" | "constantes" | "irrégulières" }

export interface Rythme {
  premierTour: number | null;
  /** Position de la première concession dans l'échange, de 0 à 1. */
  premierePosition: number | null;
  toursEntre: number | null;
  secondesEntre: number | null;
  /** Plus longue suite de concessions sans que l'autre partie bouge. */
  suite: number;
  series: Serie[];
}

export interface Analyse {
  lignes: LigneCalculee[];
  bilans: Record<Role, Bilan>;
  rythmes: Record<Role, Rythme>;
  moments: Record<Role, LigneCalculee[]>;
}

/** Sous ce rendement, une contrepartie est symbolique : elle ne paie pas la concession. */
export const SEUIL_SYMBOLIQUE = 0.25;

const arrondi = (n: number) => Math.round(n * 1e6) / 1e6;
const cle = (p: Role, e: string) => `${p}|${e}`;

export function utilite(points: [number | string, number][], v: Valeur): number | null {
  if (typeof v === "string") return points.find(([x]) => String(x) === v)?.[1] ?? null;
  if (v === null) return null;
  const p = points.map(([x, u]) => [Number(x), u] as const).filter(([x]) => Number.isFinite(x)).sort((a, b) => a[0] - b[0]);
  if (p.length === 0) return null;
  if (v <= p[0]![0]) return p[0]![1];
  for (let i = 1; i < p.length; i++) {
    const [x0, u0] = p[i - 1]!, [x1, u1] = p[i]!;
    if (v <= x1) return u0 + ((v - x0) / (x1 - x0)) * (u1 - u0);
  }
  return p.at(-1)![1];
}

/** La partie qui a fixé ses propres priorités, et à qui les règles d'échange s'imposent. */
export const titulaire = (n: Nego | null | undefined): Role | null =>
  n?.parties.find((p) => n.positions[p.id]?.source === "declare")?.role ?? null;

export const satisfait = (c: Condition, v: Valeur): boolean =>
  typeof c !== "object" ? String(c) === String(v)
    : typeof v === "number" && (c.min == null || v >= c.min) && (c.max == null || v <= c.max);

export const positionDe = (mandat: Nego | null | undefined, role: Role): NegoPosition | null =>
  mandat?.positions[mandat.parties.find((p) => p.role === role)?.id ?? ""] ?? null;

/** « 2 ans » sur un enjeu exprimé en mois devient 24. Unités incompatibles : null. */
function convertir(v: number, de: string, vers: string): number | null {
  if (!de || !vers || de === vers) return v;
  const a = dimension(de), b = dimension(vers);
  const memes = a.exposants.size === b.exposants.size && [...a.exposants].every(([k, n]) => b.exposants.get(k) === n);
  // Une unité simplement plus vague (« 39 € » pour « 39 €/licence/mois ») est acceptée telle quelle.
  if (!memes) return [...a.exposants].every(([k, n]) => b.exposants.get(k) === n) ? (v * a.echelle) / (a.exposants.size === 1 && a.exposants.has("EUR") ? 1 : b.echelle) : null;
  return arrondi((v * a.echelle) / b.echelle);
}

function sensDe(e: Enjeu, p: Role): 1 | -1 | 0 {
  return e.hausseFavorise === null ? 0 : e.hausseFavorise === p ? -1 : 1;
}

export function analyser(reg: Registre, t: Transcription, mandat?: Nego | null): Analyse {
  const parId = new Map(reg.enjeux.map((e) => [e.id, e]));
  const position = new Map<string, Valeur>();
  for (const e of reg.enjeux) {
    if (e.depart === null) continue;
    for (const p of ROLES) if (e.type === "choix" || sensDe(e, p) >= 0) position.set(cle(p, e.id), e.depart);
  }
  const lignes = reg.lignes.map((l) => calculerLigne(l, l.enjeu ? parId.get(l.enjeu) ?? null : null, position, mandat));

  // Un retrait reprend d'abord la dernière concession faite sur le même enjeu.
  lignes.forEach((r, i) => {
    if (r.ligne.type !== "retrait" || !r.ligne.ferme || r.ecart === null || r.ecart >= 0) return;
    let aReprendre = -r.ecart;
    for (let j = i - 1; j >= 0 && aReprendre > 1e-9; j--) {
      const c = lignes[j]!;
      if (!c.compte || !c.ecart || c.ligne.partie !== r.ligne.partie || c.ligne.enjeu !== r.ligne.enjeu) continue;
      const pris = Math.min(aReprendre, c.ecart * c.reste);
      c.reste = (c.ecart * c.reste - pris) / c.ecart; // sans arrondi : il se propagerait aux montants
      aReprendre -= pris;
    }
    if (aReprendre > 1e-6) r.alertes.push("Revient au-delà de la position de départ : à vérifier.");
  });

  for (const c of lignes) {
    c.net = c.cout === null ? null : arrondi(c.cout * c.reste);
    if (c.points !== null) c.points = arrondi(c.points * c.reste);
    const liees = c.ligne.contre.map((id) => reg.lignes.find((x) => x.id === id)).filter((x): x is Ligne => !!x);
    c.obtenu = liees.filter((x) => x.ferme);
    if (liees.length > c.obtenu.length) c.alertes.push("La contrepartie n'est pas ferme : elle n'est pas comptée.");
    c.libre = c.compte && c.obtenu.length === 0;
  }

  // Une même contrepartie peut payer plusieurs concessions : sa valeur est partagée entre elles.
  for (const c of lignes) if (c.compte && c.obtenu.length) valoriser(c, lignes, mandat);

  const parRole = <T>(f: (r: Role) => T) => Object.fromEntries(ROLES.map((r) => [r, f(r)])) as Record<Role, T>;
  return {
    lignes,
    bilans: parRole((r) => bilan(lignes, r)),
    rythmes: parRole((r) => rythme(lignes, r, t)),
    moments: parRole((r) => actives(lignes, r).filter((c) => (c.net ?? 0) > 0).sort((a, b) => b.net! - a.net! || a.ligne.preuve.tour - b.ligne.preuve.tour).slice(0, 3)),
  };
}

function valoriser(c: LigneCalculee, lignes: LigneCalculee[], mandat?: Nego | null): void {
  const p = positionDe(mandat, c.ligne.partie);
  const parts = c.obtenu.map((o) => {
    const l = lignes.find((x) => x.ligne === o)!;
    const nb = lignes.filter((x) => x.compte && x.ligne.partie === c.ligne.partie && x.ligne.contre.includes(o.id)).length || 1;
    const courbe = l.enjeu && p?.utilites[l.enjeu.id];
    const u0 = courbe ? utilite(courbe, l.avant) : null, u1 = courbe ? utilite(courbe, l.apres) : null;
    return { euros: l.cout === null ? null : l.cout / nb, points: u0 === null || u1 === null ? null : ((p!.poids[l.enjeu!.id] ?? 0) * (u1 - u0)) / nb };
  });
  const somme = (k: "euros" | "points") => (parts.some((x) => x[k] === null) ? null : arrondi(parts.reduce((s, x) => s + x[k]!, 0)));
  c.recu = { euros: somme("euros"), points: somme("points") };
  if (c.recu.points !== null && c.points !== null && c.points > 0) c.rendement = c.recu.points / c.points;
  else if (c.recu.euros !== null && c.net !== null && c.net > 0) c.rendement = c.recu.euros / c.net;
  if (c.rendement !== null && c.rendement < SEUIL_SYMBOLIQUE) c.alertes.push(`Contrepartie symbolique : elle vaut ${Math.max(0, Math.round(c.rendement * 100))}\u00a0% de ce qui a été cédé.`);
}

function calculerLigne(l: Ligne, e: Enjeu | null, position: Map<string, Valeur>, mandat?: Nego | null): LigneCalculee {
  const c: LigneCalculee = {
    ligne: l, enjeu: e, avant: null, apres: null, ecart: null, cout: null, net: null, reste: 1, points: null,
    detail: "", raison: "", manques: [], compte: false, libre: false, obtenu: [], recu: { euros: null, points: null }, rendement: null, alertes: [...l.alertes],
  };
  const mouvement = l.type === "concession" || l.type === "retrait" || l.type === "contrepartie";
  if (!e) {
    if (mouvement) { c.raison = "enjeu non identifié"; c.compte = l.type === "concession" && l.ferme; }
    return c;
  }
  const k = cle(l.partie, e.id);
  c.avant = l.avantSaisi ?? position.get(k) ?? null;
  const sens = sensDe(e, l.partie);
  c.apres = arrivee(l, e, c.avant, sens);

  if (!mouvement) {
    if (l.ferme && c.apres !== null) {
      if (c.avant === null) position.set(k, c.apres);
      else if (typeof c.avant === "number" && typeof c.apres === "number" && sens !== 0) {
        const cede = (c.apres - c.avant) * sens;
        const conditionnel = l.type === "offre" && /(^|[^\p{L}])si([^\p{L}]|$)/iu.test(l.preuve.texte);
        if (cede > 1e-9 && !conditionnel) c.alertes.push("Cette ligne cède du terrain par rapport à la position précédente : est-ce une concession ?");
        if (l.type === "engagement") position.set(k, c.apres);
      }
    }
    return c;
  }

  if (e.type === "choix") {
    const deja = c.avant !== null && c.apres !== null && c.avant === c.apres;
    c.ecart = deja ? 0 : l.type === "retrait" ? -1 : 1;
  } else if (c.apres === null) {
    c.raison = l.valeur === null ? "aucune valeur dans la citation" : "unité incompatible avec l'enjeu";
  } else if (c.avant === null) {
    c.raison = "position de départ inconnue";
    c.manques = [{ question: `Position de départ (${uniteLisible(e.unite, 2) || "valeur"})`, libelle: "départ", unite: "" }];
  } else {
    const d = (c.apres as number) - (c.avant as number);
    c.ecart = arrondi(sens === 0 ? (l.type === "retrait" ? -Math.abs(d) : Math.abs(d)) : d * sens);
  }

  if (c.ecart === 0) c.alertes.push("Rien ne bouge par rapport à la position précédente : fausse concession ?");
  else if (c.ecart !== null && l.type === "retrait" && c.ecart > 0) c.alertes.push("Ce retrait cède du terrain au lieu d'en reprendre.");
  else if (c.ecart !== null && l.type !== "retrait" && c.ecart < 0) c.alertes.push("Ce mouvement avantage celui qui est censé céder.");

  const coherent = c.ecart === null || (l.type === "retrait" ? c.ecart < 0 : c.ecart > 0);
  c.compte = l.type === "concession" && l.ferme && coherent;
  if (l.ferme && c.apres !== null) position.set(k, l.type === "retrait" && e.type === "choix" ? e.depart : c.apres);

  if (c.ecart !== null) {
    const ch = chiffrer(e);
    if (ch.ok) {
      c.cout = arrondi(c.ecart * ch.parUnite);
      const tete = e.type === "choix" ? [] : [`${nombre(Math.abs(c.ecart))}\u00a0${uniteLisible(e.unite.split("/")[0]!, c.ecart)}`];
      c.detail = [...tete, ...e.facteurs.map((f) => facteurLisible({ ...f, unite: f.unite.split("/")[0]! + (f.unite.startsWith("%/") ? f.unite.slice(1) : "") }))].join(" × ");
    } else {
      c.manques = ch.manques;
      c.raison = ch.manques.length ? `il manque : ${ch.manques.map((m) => m.libelle).join(", ")}` : "unités incohérentes";
    }
  }
  chiffrerMandat(c, positionDe(mandat, l.partie));
  return c;
}

function arrivee(l: Ligne, e: Enjeu, avant: Valeur, sens: number): Valeur {
  if (e.type === "choix") return typeof l.valeur === "string" ? l.valeur : l.valeur === null ? null : String(l.valeur);
  if (typeof l.valeur !== "number") return null;
  if (l.mode === "vaut") return convertir(l.valeur, l.unite, e.unite);
  if (typeof avant !== "number") return null;
  const brut = l.mode === "varie_pct" ? (avant * l.valeur) / 100 : convertir(l.valeur, l.unite, e.unite);
  if (brut === null) return null;
  // « Je baisse de 2 000 » : le sens vient du type de ligne, pas du signe donné par le modèle.
  const signe = sens === 0 ? Math.sign(brut) : l.type === "retrait" ? -sens : sens;
  return arrondi(avant + signe * Math.abs(brut));
}

function chiffrerMandat(c: LigneCalculee, p: NegoPosition | null): void {
  if (!p || !c.enjeu) return;
  const id = c.enjeu.id;
  const courbe = p.utilites[id];
  const u0 = courbe && utilite(courbe, c.avant), u1 = courbe && utilite(courbe, c.apres);
  if (typeof u0 === "number" && typeof u1 === "number") c.points = arrondi((p.poids[id] ?? 0) * (u0 - u1));
  if (c.ligne.type !== "refus" && courbe?.length && typeof c.apres === "string" && u1 === null) c.alertes.push("Option absente du mandat : elle n'y est pas autorisée.");
  const lim = p.limites[id];
  if (lim && typeof c.apres === "number" && ((lim.min !== null && c.apres < lim.min) || (lim.max !== null && c.apres > lim.max))) {
    c.alertes.push("Au-delà de la limite fixée dans le mandat.");
  }
}

/** Concessions fermes qui n'ont pas été entièrement reprises. */
export const actives = (l: LigneCalculee[], r: Role) => l.filter((c) => c.compte && c.ligne.partie === r && c.reste > 0);

function bilan(lignes: LigneCalculee[], r: Role): Bilan {
  const a = actives(lignes, r);
  const chiffrees = a.filter((c) => c.net !== null);
  const somme = (l: LigneCalculee[]) => arrondi(l.reduce((s, c) => s + c.net!, 0));
  const aucune = a.length > 0 && chiffrees.length === 0;
  const total = aucune ? null : somme(chiffrees);
  const sans = aucune ? null : somme(chiffrees.filter((c) => c.libre));
  const pts = a.filter((c) => c.points !== null);
  return {
    total, sansContrepartie: sans, part: total ? sans! / total : null,
    concessions: a.length, libres: a.filter((c) => c.libre).length, nonChiffrables: a.length - chiffrees.length,
    ambigues: lignes.filter((c) => c.ligne.partie === r && c.ligne.type === "concession" && !c.ligne.ferme).length,
    points: pts.length ? arrondi(pts.reduce((s, c) => s + c.points!, 0)) : null,
  };
}

function tendance(t: number[]): Serie["tendance"] {
  const d = t.slice(1).map((x, i) => Math.sign(arrondi(x - t[i]!)));
  if (d.every((x) => x === 0)) return "constantes";
  if (d.every((x) => x <= 0)) return "en baisse";
  if (d.every((x) => x >= 0)) return "en hausse";
  return "irrégulières";
}

function rythme(lignes: LigneCalculee[], r: Role, t: Transcription): Rythme {
  const faites = lignes.filter((c) => c.compte && c.ligne.partie === r);
  const tours = [...new Set(faites.map((c) => c.ligne.preuve.tour))];
  const temps = tours.map((n) => t.tours[n - 1]?.temps ?? null);
  const moyenne = (v: (number | null)[]) =>
    v.length < 2 || v.some((x) => x === null) ? null : (v.at(-1)! - v[0]!) / (v.length - 1);

  let suite = 0, max = 0;
  for (const c of lignes) {
    if (c.compte && c.ligne.partie === r) max = Math.max(max, ++suite);
    else if (c.ligne.partie !== r && c.ligne.ferme && (c.compte || c.ligne.type === "contrepartie")) suite = 0;
  }
  const series: Serie[] = [];
  for (const e of new Set(faites.map((c) => c.enjeu))) {
    if (!e || e.type === "choix") continue;
    const tailles = faites.filter((c) => c.enjeu === e && c.ecart !== null).map((c) => c.ecart!);
    if (tailles.length > 1) series.push({ enjeu: e, tailles, tendance: tendance(tailles) });
  }
  return {
    premierTour: tours[0] ?? null,
    premierePosition: tours[0] ? tours[0] / t.tours.length : null,
    toursEntre: moyenne(tours), secondesEntre: moyenne(temps), suite: max, series,
  };
}

export const valeurLisible = (v: Valeur, e: Enjeu | null): string =>
  v === null ? "?" : typeof v === "string" ? v : e?.unite === "EUR" ? euros(v) : `${nombre(v)}\u00a0${uniteLisible(e?.unite ?? "", v)}`.trim();

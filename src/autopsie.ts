import { positionDe, satisfait, titulaire, utilite, type Analyse } from "./calcul.ts";
import { dimension } from "./unites.ts";
import type { Nego, NegoPosition, Preuve, Role, Valeur } from "./types.ts";

/**
 * L'accord signé, comparé à tous ceux que le mandat permettait. Rien ici ne vient d'un modèle :
 * les termes sont lus dans le registre ou saisis, et les accords possibles sont énumérés un par un.
 */

export interface Terme {
  enjeu: string;
  libelle: string;
  type: "nombre" | "choix";
  unite: string;
  domaine: (number | string)[];
  valeur: Valeur;
  /** accord : les deux parties y sont. avancé : une seule l'a dit. cité : donnée du contrat. saisi : à la main. inconnu : jamais évoqué. */
  origine: "accord" | "avance" | "cite" | "saisi" | "inconnu";
  preuve: Preuve | null;
}
export type Termes = Record<string, number | string>;
export interface Alternative {
  termes: Termes;
  changements: { libelle: string; unite: string; de: Valeur; a: number | string; pourMoi: number; pourLui: number }[];
  moi: number;
  lui: number;
  /** Part des variantes de ses priorités pour lesquelles cet accord lui convient au moins autant. */
  tenue: number;
}
export interface Autopsie {
  partie: Role;
  termes: Terme[];
  manquants: string[];
  /** Valeur de l'accord signé pour moi ; null tant qu'il manque un terme. */
  moi: number | null;
  lui: number | null;
  reserve: number;
  /** L'estimation des priorités de l'autre vient du mandat. Sans elle, aucun « meilleur accord » n'est annoncé. */
  autreEstime: boolean;
  ecarts: string[];
  possibles: number;
  /** Mieux pour moi, sans que l'autre y perde. */
  mieux: Alternative | null;
}

const MAX_ACCORDS = 60_000;
/** En dessous, l'écart ne vaut pas une ligne : il est de l'ordre de l'imprécision des priorités. */
const GAIN_MIN = 2;
const VARIANTES = 200;

/** Le dernier mot de chacun, enjeu par enjeu. */
export function termesFinaux(a: Analyse, mandat: Nego, saisis: Record<string, Valeur> = {}, signes: Record<string, Valeur> = {}): Terme[] {
  return mandat.enjeux.map((e): Terme => {
    const base = { enjeu: e.id, libelle: e.libelle || e.id, type: e.type, unite: e.unite ?? "", domaine: e.domaine };
    if (saisis[e.id] !== undefined && saisis[e.id] !== null) return { ...base, valeur: saisis[e.id]!, origine: "saisi", preuve: null };
    if (signes[e.id] !== undefined && signes[e.id] !== null) return { ...base, valeur: signes[e.id]!, origine: "accord", preuve: null };
    const lignes = a.lignes.filter((l) => l.enjeu?.id === e.id && l.ligne.ferme && l.apres !== null && l.ligne.type !== "refus");
    const dernier = (r: Role) => lignes.findLast((l) => l.ligne.partie === r);
    const [v, x] = [dernier("vendeur"), dernier("acheteur")];
    const derniere = lignes.at(-1);
    if (v && x && v.apres === x.apres) return { ...base, valeur: v.apres, origine: "accord", preuve: derniere!.ligne.preuve };
    if (derniere) return { ...base, valeur: derniere.apres, origine: "avance", preuve: derniere.ligne.preuve };
    // Jamais négocié, mais cité comme donnée de calcul : « un contrat de 12 mois ».
    if (e.type === "nombre" && e.unite && !e.unite.includes("/")) {
      const f = a.lignes.flatMap((l) => l.enjeu?.facteurs ?? []).find((y) => y.preuve && y.unite === e.unite && [...dimension(y.unite).exposants.keys()][0] !== "EUR");
      if (f) return { ...base, valeur: f.valeur, origine: "cite", preuve: f.preuve };
    }
    return { ...base, valeur: null, origine: "inconnu", preuve: null };
  });
}

const valeurPour = (p: NegoPosition, t: Termes): number | null => {
  let s = 0;
  for (const [id, poids] of Object.entries(p.poids)) {
    const u = p.utilites[id] && t[id] !== undefined ? utilite(p.utilites[id]!, t[id]!) : null;
    if (u === null) { if (poids > 0) return null; continue; }
    s += poids * u;
  }
  return s;
};

/** Ce qui, dans l'accord, sort du mandat. */
function ecartsAuMandat(m: Nego, p: NegoPosition, t: Termes): string[] {
  const nom = (id: string) => m.enjeux.find((e) => e.id === id)?.libelle || id;
  const l: string[] = [];
  for (const e of m.enjeux) {
    const v = t[e.id], lim = p.limites[e.id];
    if (typeof v === "number" && lim && ((lim.min != null && v < lim.min) || (lim.max != null && v > lim.max))) l.push(`${nom(e.id)} : au-delà de votre limite.`);
    if (e.type === "choix" && v !== undefined && !p.utilites[e.id]?.some(([o]) => String(o) === String(v))) l.push(`${nom(e.id)} : option que le mandat n'autorisait pas.`);
  }
  for (const c of m.contreparties) {
    if (!Object.entries(c.si).every(([id, k]) => satisfait(k, t[id] ?? null))) continue;
    for (const [id, k] of Object.entries(c.alors)) if (!satisfait(k, t[id] ?? null)) l.push(`${nom(id)} : la contrepartie exigée en échange de « ${Object.keys(c.si).map(nom).join(", ")} » n'a pas été obtenue.`);
  }
  return l;
}

/** Valeurs à essayer : la liste fermée, ou une vingtaine de pas, plus la valeur signée. */
function niveaux(m: Nego, p: NegoPosition, signe: Termes, pas: number): (number | string)[][] {
  return m.enjeux.map((e) => {
    if (e.type === "choix") return e.domaine.filter((v) => p.utilites[e.id]?.some(([o]) => String(o) === String(v)));
    const d = e.domaine as number[];
    const lim = p.limites[e.id];
    const [a, b] = [Math.max(d[0]!, lim?.min ?? -Infinity), Math.min(d.at(-1)!, lim?.max ?? Infinity)];
    const l = d.length > 2 ? d.filter((_, i) => i % Math.max(1, Math.round(d.length / pas)) === 0 || i === d.length - 1) : Array.from({ length: pas + 1 }, (_, i) => rond(a + ((b - a) * i) / pas, (b - a) / pas));
    return [...new Set([...l, a, b, signe[e.id] as number])].filter((v) => v >= a && v <= b).sort((x, y) => x - y);
  });
}
/** 9 734,21 par pas de 225 se lit 9 750 : on arrondit au quart d'un pas « rond ». */
function rond(v: number, pas: number): number {
  const u = 10 ** Math.floor(Math.log10(pas || 1));
  return Number((Math.round(v / u) * u).toPrecision(10));
}

/** Variantes des priorités de l'autre, autour de l'estimation : chacune est multipliée ou divisée, au hasard mais toujours pareil. */
function variantes(poids: number[]): number[][] {
  let g = 20261224;
  const h = () => { g = (g + 0x6d2b79f5) >>> 0; let t = g; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const normale = () => Math.sqrt(-2 * Math.log(1 - h())) * Math.cos(2 * Math.PI * h());
  return Array.from({ length: VARIANTES }, () => {
    const w = poids.map((p) => p * Math.exp(0.6 * normale()));
    const s = w.reduce((a, b) => a + b, 0) || 1;
    return w.map((x) => x / s);
  });
}

/** saisis : corrections à la main, prioritaires. signes : termes de l'accord donnés par un journal. */
export function autopsier(a: Analyse, mandat: Nego | null, saisis: Record<string, Valeur> = {}, signes: Record<string, Valeur> = {}): Autopsie | null {
  const partie = titulaire(mandat);
  const p = partie && positionDe(mandat, partie);
  if (!mandat || !partie || !p) return null;
  const q = positionDe(mandat, partie === "vendeur" ? "acheteur" : "vendeur");
  const termes = termesFinaux(a, mandat, saisis, signes);
  const manquants = termes.filter((t) => t.valeur === null).map((t) => t.libelle);
  const signe = Object.fromEntries(termes.filter((t) => t.valeur !== null).map((t) => [t.enjeu, t.valeur!])) as Termes;
  const res: Autopsie = {
    partie, termes, manquants, moi: null, lui: null, reserve: p.reserve, ecarts: ecartsAuMandat(mandat, p, signe),
    autreEstime: !!q && mandat.enjeux.every((e) => q.utilites[e.id]?.length && typeof q.poids[e.id] === "number"), possibles: 0, mieux: null,
  };
  if (manquants.length) return res;
  // Une option hors mandat n'a pas de valeur connue : on ne la compare pas, on le dit dans les écarts.
  res.moi = valeurPour(p, signe);
  if (!q || !res.autreEstime || res.moi === null) return res;
  res.lui = valeurPour(q, signe);
  if (res.lui === null) return res;

  const ids = mandat.enjeux.map((e) => e.id);
  const wp = ids.map((i) => p.poids[i] ?? 0), wq = ids.map((i) => q.poids[i] ?? 0);
  let pas = 20, l = niveaux(mandat, p, signe, pas);
  while (l.reduce((s, x) => s * x.length, 1) > MAX_ACCORDS && pas > 2) l = niveaux(mandat, p, signe, pas = Math.floor(pas / 1.4));
  if (l.some((x) => !x.length) || l.reduce((s, x) => s * x.length, 1) > 4 * MAX_ACCORDS) return res;
  const u = (pos: NegoPosition) => l.map((x, i) => x.map((v) => utilite(pos.utilites[ids[i]!]!, v) ?? 0));
  const up = u(p), uq = u(q);
  const sq = ids.map((i) => utilite(q.utilites[i]!, signe[i]!) ?? 0);

  const candidats: { c: number[]; moi: number; lui: number }[] = [];
  const c = ids.map(() => 0);
  for (;;) {
    let moi = 0, lui = 0;
    for (let i = 0; i < c.length; i++) { moi += wp[i]! * up[i]![c[i]!]!; lui += wq[i]! * uq[i]![c[i]!]!; }
    const t = () => Object.fromEntries(ids.map((id, i) => [id, l[i]![c[i]!]!])) as Termes;
    const permis = !mandat.contreparties.length || mandat.contreparties.every((k) => { const x = t(); return !Object.entries(k.si).every(([id, y]) => satisfait(y, x[id]!)) || Object.entries(k.alors).every(([id, y]) => satisfait(y, x[id]!)); });
    if (permis) {
      res.possibles++;
      if (moi >= res.moi + GAIN_MIN && moi >= p.reserve && lui >= res.lui - 1e-9) candidats.push({ c: [...c], moi, lui });
    }
    let i = 0;
    while (i < c.length && ++c[i]! === l[i]!.length) c[i++] = 0;
    if (i === c.length) break;
  }
  if (!candidats.length) return res;

  // Le meilleur sur le papier repose sur une estimation : on préfère celui qui résiste quand elle bouge.
  const essais = variantes(wq);
  candidats.sort((x, y) => y.moi - x.moi);
  let note = -1;
  for (const k of candidats.slice(0, 4000)) {
    if (k.moi - res.moi <= note) break; // même certain, il ne ferait pas mieux
    const d = k.c.map((n, i) => uq[i]![n]! - sq[i]!);
    const tenue = essais.reduce((s, w) => s + (w.reduce((z, x, i) => z + x * d[i]!, 0) >= -1e-9 ? 1 : 0), 0) / VARIANTES;
    const v = (k.moi - res.moi) * tenue;
    if (v <= note) continue;
    note = v;
    const t = Object.fromEntries(ids.map((id, i) => [id, l[i]![k.c[i]!]!])) as Termes;
    res.mieux = {
      termes: t, moi: k.moi, lui: k.lui, tenue,
      changements: mandat.enjeux.flatMap((e, i) => (t[e.id] === signe[e.id] ? [] : [{
        libelle: e.libelle || e.id, unite: e.unite ?? "", de: signe[e.id]!, a: t[e.id]!, pourMoi: wp[i]! * (up[i]![k.c[i]!]! - (utilite(p.utilites[e.id]!, signe[e.id]!) ?? 0)), pourLui: wq[i]! * d[i]!,
      }])),
    };
  }
  return res;
}

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { autopsier } from "../src/autopsie.ts";
import { analyser, satisfait, utilite } from "../src/calcul.ts";
import { transcriptionDuCas, type Cas } from "../src/cas.ts";
import { enMarkdown } from "../src/markdown.ts";
import { lireNego, rattacher } from "../src/nego.ts";
import type { Nego, NegoPosition } from "../src/types.ts";
import { verifier } from "../src/verifier.ts";

const lire = (f: string) => JSON.parse(readFileSync(new URL(`../donnees/${f}`, import.meta.url), "utf8")) as unknown;
const cas = lire("cas/01-licences.json") as Cas;
const mandat = () => lireNego(lire("nego/mandat-licences.json")).nego;
function analyse(n: Nego) {
  const t = transcriptionDuCas(cas), reg = verifier(cas.extraction, t, cas.roles, "reference");
  rattacher(reg, n);
  return { a: analyser(reg, t, n), reg, t };
}
const vaut = (p: NegoPosition, t: Record<string, number | string>) => Object.entries(p.poids).reduce((s, [id, w]) => s + w * utilite(p.utilites[id]!, t[id]!)!, 0);

/** Tous les accords permis, énumérés autrement que dans le module. */
function tous(n: Nego): Record<string, number | string>[] {
  const p = n.positions["editeur"]!;
  const l = n.enjeux.reduce<Record<string, number | string>[]>((s, e) => s.flatMap((t) => e.domaine.map((v) => ({ ...t, [e.id]: v }))), [{}]);
  return l.filter((t) => n.enjeux.every((e) => { const x = p.limites[e.id]; return !x || typeof t[e.id] !== "number" || ((x.min ?? -Infinity) <= (t[e.id] as number) && (t[e.id] as number) <= (x.max ?? Infinity)); })
    && n.contreparties.every((c) => !Object.entries(c.si).every(([k, v]) => satisfait(v, t[k]!)) || Object.entries(c.alors).every(([k, v]) => satisfait(v, t[k]!))));
}

test("l'accord signé est lu dans l'échange, chaque terme avec sa preuve", () => {
  const n = mandat(), { a, t } = analyse(n), x = autopsier(a, n)!;
  assert.deepEqual(x.termes.map((y) => [y.enjeu, y.valeur, y.origine]), [["prix", 35, "avance"], ["duree", 12, "cite"], ["paiement", "année d'avance", "avance"], ["formation", "offerte", "avance"]]);
  for (const y of x.termes) assert.equal(t.tours[y.preuve!.tour - 1]!.texte.slice(y.preuve!.debut, y.preuve!.fin), y.preuve!.texte);
  // Posé à la main : 0,42 × 12,5 + 0,3 × 0 + 0,18 × 100 + 0,1 × 0.
  assert.ok(Math.abs(x.moi! - 23.25) < 1e-9);
  assert.ok(x.moi! < x.reserve);
  assert.match(x.ecarts.join(), /Engagement : la contrepartie exigée/);
});

test("le meilleur accord est permis, meilleur pour moi, et pas pire pour l'autre", () => {
  const n = mandat(), x = autopsier(analyse(n).a, n)!, m = x.mieux!;
  const possibles = tous(n);
  assert.equal(x.possibles, possibles.length);
  assert.ok(possibles.some((t) => n.enjeux.every((e) => t[e.id] === m.termes[e.id])));
  assert.ok(Math.abs(vaut(n.positions["editeur"]!, m.termes) - m.moi) < 1e-9);
  assert.ok(Math.abs(vaut(n.positions["client"]!, m.termes) - m.lui) < 1e-9);
  assert.ok(m.moi > x.moi! && m.moi >= x.reserve && m.lui >= x.lui!);
  assert.ok(m.tenue > 0 && m.tenue <= 1);
  const somme = (k: "pourMoi" | "pourLui") => m.changements.reduce((s, c) => s + c[k], 0);
  assert.ok(Math.abs(somme("pourMoi") - (m.moi - x.moi!)) < 1e-9 && Math.abs(somme("pourLui") - (m.lui - x.lui!)) < 1e-9);
});

test("un accord déjà efficace n'est pas critiqué", () => {
  const n = mandat(), { a } = analyse(n);
  const [p, q] = [n.positions["editeur"]!, n.positions["client"]!];
  // On signe le meilleur accord pour moi : par définition, rien ne le bat.
  const top = tous(n).sort((s, t) => vaut(p, t) - vaut(p, s) || vaut(q, t) - vaut(q, s))[0]!;
  const x = autopsier(a, n, top)!;
  assert.equal(x.mieux, null);
  assert.deepEqual(x.ecarts, []);
  assert.ok(x.termes.every((t) => t.origine === "saisi"));
});

test("rien n'est annoncé sans les données : terme manquant, priorités de l'autre absentes, mandat absent", () => {
  const n = mandat(), { a } = analyse(n);
  assert.equal(autopsier(a, null), null);
  const seul = mandat();
  delete seul.positions["client"];
  const x = autopsier(a, seul)!;
  assert.deepEqual([x.autreEstime, x.mieux, Math.round(x.moi!)], [false, null, 23]);
  const plus = mandat();
  plus.enjeux.push({ id: "support", libelle: "Support", type: "choix", unite: "", domaine: ["standard", "prioritaire"] });
  const y = autopsier(a, plus)!;
  assert.deepEqual([y.manquants, y.moi, y.mieux], [["Support"], null, null]);
});

test("les contreparties ont un prix : rendement, et contrepartie symbolique signalée", () => {
  const n = mandat(), { a, reg, t } = analyse(n);
  const c = a.lignes.find((l) => l.ligne.contre.length)!;
  // Cédé 2 € : 0,42 × 25 = 10,5 points. Reçu l'année d'avance : 0,18 × 100 = 18 points.
  assert.deepEqual([c.points, c.recu.points], [10.5, 18]);
  assert.ok(!c.alertes.some((x) => /symbolique/.test(x)));
  n.positions["editeur"]!.poids = { prix: 0.9, duree: 0.06, paiement: 0.02, formation: 0.02 };
  const d = analyser(reg, t, n).lignes.find((l) => l.ligne.contre.length)!;
  assert.match(d.alertes.join(), /symbolique : elle vaut 9\u00a0%/);
});

test("un intervalle large reste calculable, sans dépasser le plafond", () => {
  const n = mandat(), { a } = analyse(n);
  n.enjeux[0]!.domaine = [30, 60];
  n.enjeux[1]!.domaine = [1, 60];
  const debut = performance.now(), x = autopsier(a, n)!;
  assert.ok(x.possibles > 500 && x.possibles <= 60_000);
  assert.ok(performance.now() - debut < 2000);
});

test("le compte rendu Markdown reprend l'autopsie et ses réserves", () => {
  const n = mandat(), { reg, t } = analyse(n), md = enMarkdown(reg, t, n);
  const piege = structuredClone(reg);
  piege.lignes[0]!.preuve.texte = "avant \\| après";
  assert.ok(enMarkdown(piege, t, n).includes("avant \\\\\\| après"), "une barre déjà échappée ne coupe pas la cellule");
  assert.match(md, /Vaut 23 points sur 100, pour une réserve de 30/);
  assert.match(md, /Rien ne dit qu'il l'aurait accepté/);
});

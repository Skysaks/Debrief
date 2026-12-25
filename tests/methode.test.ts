// Écoute, grille, sujets, reprise d'un moment, et ce qu'en garde un fichier d'analyse.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyser } from "../src/calcul.ts";
import { transcriptionDuCas, type Cas } from "../src/cas.ts";
import { ecouter, questionsDe } from "../src/ecoute.ts";
import { compte, criteres, lireAppreciations, NOMS, retenue } from "../src/grille.ts";
import { pageProgression } from "../src/fiche.ts";
import { proposerPiste } from "../src/pistes.ts";
import { reperes } from "../src/reperes.ts";
import { formuler, relire } from "../src/reprise.ts";
import { notesDe, rouvrir, type Session } from "../src/session.ts";
import { cumuler, resumer } from "../src/suivi.ts";
import type { Roles, Transcription } from "../src/types.ts";
import { verifier } from "../src/verifier.ts";

const cas = (n: string) => JSON.parse(readFileSync(new URL(`../donnees/cas/${n}.json`, import.meta.url), "utf8")) as Cas;
const ouvrir = (n: string) => { const c = cas(n), t = transcriptionDuCas(c), registre = verifier(c.extraction, t, c.roles, "reference"); return { c, t, roles: c.roles, registre, a: analyser(registre, t, null) }; };
const echange = (l: [string, string][]): Transcription => ({ tours: l.map(([qui, texte], i) => ({ n: i + 1, temps: null, qui, texte })), interlocuteurs: [...new Set(l.map(([q]) => q))] });
const roles: Roles = { V: "vendeur", A: "acheteur" };

test("questions : avec ou sans point d'interrogation, ouvertes ou fermées", () => {
  assert.deepEqual(questionsDe("Bonjour. Vous avez vu la proposition ? Pourquoi ce délai ?").map((q) => q.ouverte), [false, true]);
  assert.equal(questionsDe("Et qu'est-ce qui compte le plus pour vous").length, 1); // transcription automatique sans ponctuation
  assert.equal(questionsDe("Très bien. Merci.").length, 0);
  assert.equal(questionsDe("What matters most to you").length, 1);
});

test("temps de parole : les parts se complètent, les répliques de suite s'additionnent, l'ignoré ne compte pas", () => {
  const t = echange([["V", "un deux trois"], ["V", "quatre cinq"], ["X", "je passe dans le couloir"], ["A", "six sept huit neuf dix"]]);
  const a = analyser({ enjeux: [], lignes: [], rejets: [], proposees: 0 }, t, null), v = ecouter(t, roles, "vendeur", a), b = ecouter(t, roles, "acheteur", a);
  assert.deepEqual(v.mots, { vendeur: 5, acheteur: 5 });
  assert.equal(v.part! + b.part!, 1);
  assert.deepEqual(v.longue, { tour: 1, mots: 5, secondes: null });
});

test("grille : chaque proposition s'appuie sur le registre, et une note changée l'emporte", () => {
  const { t, roles: r, a } = ouvrir("01-licences"), l = criteres(a, ecouter(t, r, "vendeur", a), "vendeur", t, ["Citer une référence"]);
  assert.deepEqual(l.map((c) => c.id), [...Object.keys(NOMS), "perso:Citer une référence"]);
  const note = (id: string) => l.find((c) => c.id === id)!;
  assert.equal(note("contrepartie").auto, 0); // 3 concessions sur 4 sans rien en retour
  assert.deepEqual(note("contrepartie").tours, [5, 7, 11]);
  assert.equal(note("attente").auto, 0);
  assert.equal(note("rythme").auto, 2);
  assert.equal(note("perso:Citer une référence").auto, null);
  for (const c of l) for (const n of c.tours) assert.ok(t.tours[n - 1], c.id);
  assert.equal(retenue(note("contrepartie"), { contrepartie: { note: 2 } }), 2);
  assert.equal(retenue(note("contrepartie"), { contrepartie: { note: null } }), null);
  assert.equal(retenue(note("contrepartie"), { contrepartie: { mot: "à revoir" } }), 0);
  const k = compte(l, {});
  assert.equal(k.notes, k.reussis + k.partiels + k.atravailler);
});

test("sans concession, la grille ne juge pas ce qui n'a pas eu lieu", () => {
  const t = echange([["V", "Bonjour, vous allez bien ?"], ["A", "Oui."]]), a = analyser({ enjeux: [], lignes: [], rejets: [], proposees: 0 }, t, null);
  const l = criteres(a, ecouter(t, roles, "vendeur", a), "vendeur", t);
  for (const id of ["contrepartie", "rythme", "attente", "clarte", "position"]) assert.equal(l.find((c) => c.id === id)!.auto, null, id);
});

test("sujets : accents, casse, mots entiers, mots ajoutés", () => {
  const t = echange([["A", "Un CONCURRENT nous a fait une offre, et notre trésorerie est tendue."], ["V", "La concurrence, je connais. Et les contraintes aussi."], ["A", "Il faut faire valider en interne avant la fin du mois."]]);
  const l = reperes(t, roles, ["contrainte*", "C++ (norme)"]), s = (n: string) => l.find((x) => x.nom === n);
  assert.deepEqual(s("Concurrence")!.tours, { vendeur: [2], acheteur: [1] });
  assert.deepEqual(s("Budget")!.tours.acheteur, [1]);
  assert.deepEqual(s("Décideur")!.tours.acheteur, [3]);
  assert.equal(s("Contrat"), undefined);
  assert.deepEqual(s("contrainte*")!.tours.vendeur, [2]);
  assert.deepEqual(s("C++ (norme)")!.tours, { vendeur: [], acheteur: [] }); // gardé même absent, et sans casser la recherche
});

test("rejouer : condition, taille du geste, ordre, mots faibles, longueur", () => {
  const { a } = ouvrir("01-licences"), c = a.moments.vendeur[0]!; // 42 → 39 €
  const ok = (s: string) => relire(s, c).map((k) => k.ok);
  assert.deepEqual(relire("   ", c), []);
  assert.deepEqual(ok("Si vous passez à 24 mois, je peux aller à 41 euros."), [true, true, true, true, true]);
  assert.equal(ok("Je peux aller à 41 euros si vous passez à 24 mois.")[2], false);
  assert.deepEqual(ok("Bon, je descends à 38 euros.").slice(0, 2), [false, false]);
  assert.equal(ok("À condition de signer vendredi, 39 euros.")[1], null);
  assert.match(relire("Malheureusement, si vous insistez, 41 euros.", c).map((k) => k.texte).join(), /malheureusement/);
  assert.equal(relire(`Si vous signez, ${"et puis encore ".repeat(20)} 41 euros.`, c).at(-1)!.ok, false);
});

test("la formulation proposée passe ses propres contrôles, sur tous les cas chiffrés", () => {
  let vus = 0;
  for (const n of ["01-licences", "02-agencement", "04-formation", "05-site-web", "06-traiteur", "07-machine", "10-demenagement"]) {
    const { a } = ouvrir(n);
    for (const r of ["vendeur", "acheteur"] as const) for (const c of a.moments[r]) {
      vus++;
      const s = formuler(c, proposerPiste(c, a, null, new Set()));
      assert.ok(!/undefined|NaN|null/.test(s), s);
      assert.ok(!relire(s, c).some((k) => k.ok === false && /cédez plus|affaibli|mots\. Au-delà/.test(k.texte)), `${n} : ${s}`);
    }
  }
  assert.ok(vus > 8);
});

test("fichier : la relecture se garde, un fichier piégé ou ancien ne casse rien", () => {
  const { c, t, registre } = ouvrir("01-licences");
  const s = (relecture?: unknown): Session => JSON.parse(JSON.stringify({ schema: "debrief/1", titre: "x", transcription: t, roles: c.roles, registre, mandat: null, ...(relecture === undefined ? {} : { relecture }) }));
  assert.equal(rouvrir(s()).relecture, undefined);
  const bon = { notes: { "vendeur:contrepartie": { note: 2, mot: "voulu" }, "acheteur:ecoute": { note: 0 } }, criteres: ["Référence"], mots: ["norme"], reprises: { L2: "Si vous…" } };
  assert.deepEqual(rouvrir(s(bon)).relecture, bon);
  assert.deepEqual(notesDe(rouvrir(s(bon)).relecture, "vendeur"), { contrepartie: { note: 2, mot: "voulu" } });
  assert.deepEqual(rouvrir(s({ notes: { a: { note: 7 }, b: "x" }, criteres: [3, "", "ok"], mots: "non", reprises: { L1: 4 } })).relecture, { notes: {}, criteres: ["ok"], mots: [], reprises: {} });
  assert.deepEqual(rouvrir(s(null)).relecture, { notes: {}, criteres: [], mots: [], reprises: {} });
  assert.deepEqual(lireAppreciations([1, 2]), {});
});

test("suivi et fiche : la note de la personne remplace celle de l'outil", () => {
  const { c, t, registre, a } = ouvrir("01-licences"), base: Session = { schema: "debrief/1", titre: "x", transcription: t, roles: c.roles, registre, mandat: null };
  const revue: Session = { ...base, relecture: { notes: { "vendeur:contrepartie": { note: 2 } }, criteres: [], mots: [], reprises: {} } };
  const m = cumuler([resumer(base, "vendeur", "0"), resumer(revue, "vendeur", "1")]).methode.find((x) => x.nom === NOMS.contrepartie)!;
  assert.deepEqual({ reussis: m.reussis, atravailler: m.atravailler, notes: m.notes }, { reussis: 1, atravailler: 1, notes: 2 });
  const h = pageProgression({ titre: "x", date: "", verdict: "v", a, t, mandat: null, role: "vendeur", grille: { criteres: criteres(a, ecouter(t, c.roles, "vendeur", a), "vendeur", t, ["<b>Piège</b>"]), notes: { contrepartie: { mot: "<i>note</i>" } } }, reprises: { [a.moments.vendeur[0]!.ligne.id]: "<u>Si vous</u>" } });
  assert.ok(h.includes("Grille de relecture") && h.includes("Aujourd'hui, je dirais"));
  assert.ok(!/<b>Piège|<i>note|<u>Si/.test(h));
});

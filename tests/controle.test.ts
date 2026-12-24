import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { anonymiser, demasquer } from "../src/anonymiser.ts";
import { analyser } from "../src/calcul.ts";
import { transcriptionDuCas, type Cas } from "../src/cas.ts";
import { evaluer } from "../src/evaluer.ts";
import { reperer } from "../src/reperage.ts";
import { nombresDans } from "../src/nombres.ts";
import { construirePrompt } from "../src/prompt.ts";
import { chercherCitation, devinerRoles, lireTranscription } from "../src/texte.ts";
import type { Enjeu } from "../src/types.ts";
import { chiffrer } from "../src/unites.ts";
import { lireReponse, verifier } from "../src/verifier.ts";

const dossier = new URL("../donnees/cas/", import.meta.url);
const cas = readdirSync(dossier).sort().map((f) => JSON.parse(readFileSync(new URL(f, dossier), "utf8")) as Cas);
/** Nombre publié dans le README : le test échoue s'il change. */
const NB_FALSIFICATIONS = 302;
type LigneBrute = { citation: string; valeur: unknown; partie: string; tour: number; type: string; contre?: string[] };
const lignesDe = (c: Cas) => structuredClone(c.extraction.lignes) as LigneBrute[];

test("falsifier n'importe quelle citation de référence la fait rejeter", () => {
  let essais = 0;
  for (const c of cas) {
    const t = transcriptionDuCas(c);
    const falsifier: ((s: string) => string)[] = [
      (s) => s.replace(/(\p{L}+)(?=[^\p{L}]*$)/u, "$1x"), // dernier mot altéré
      (s) => s.split(" ").toSpliced(1, 1).join(" "), // mot supprimé
      (s) => s + " promis", // mot ajouté
      (s) => s.replace(/\d+/, (n) => String(Number(n) + 1)), // nombre altéré
    ];
    for (const [i, l] of lignesDe(c).entries()) for (const f of falsifier) {
      const faux = f(l.citation);
      if (faux === l.citation || t.tours.some((x) => x.texte.includes(faux))) continue;
      const lignes = lignesDe(c);
      lignes[i]!.citation = faux;
      const r = verifier({ enjeux: c.extraction.enjeux, lignes }, t, c.roles);
      assert.equal(r.rejets.length, 1, `${c.id} : « ${faux} »`);
      assert.equal(r.lignes.length, lignes.length - 1);
      essais++;
    }
  }
  assert.equal(essais, NB_FALSIFICATIONS);
});

test("attribuer une phrase à l'autre partie la fait rejeter", () => {
  for (const c of cas) {
    const lignes = lignesDe(c).map((l) => ({ ...l, partie: l.partie === "vendeur" ? "acheteur" : "vendeur" }));
    const r = verifier({ enjeux: c.extraction.enjeux, lignes }, transcriptionDuCas(c), c.roles);
    assert.equal(r.lignes.length, 0);
    assert.ok(r.rejets.every((x) => x.code === "mauvais_interlocuteur"));
  }
});

test("un nombre absent de la citation est effacé et la ligne devient non chiffrable", () => {
  const c = cas[0]!, t = transcriptionDuCas(c), lignes = lignesDe(c);
  lignes[1]!.valeur = 30;
  const l = analyser(verifier({ enjeux: c.extraction.enjeux, lignes }, t, c.roles), t).lignes[1]!;
  assert.equal(l.ligne.valeur, null);
  assert.equal(l.cout, null);
  assert.match(l.alertes[0]!, /ne figure pas/);
});

test("une contrepartie rejetée ne protège plus la concession", () => {
  const c = cas[0]!, t = transcriptionDuCas(c), lignes = lignesDe(c);
  lignes[5]!.citation = "Je paie tout d'avance.";
  const a = analyser(verifier({ enjeux: c.extraction.enjeux, lignes }, t, c.roles), t);
  assert.equal(a.bilans.vendeur.sansContrepartie, a.bilans.vendeur.total);
});

test("un facteur sans preuve est écarté : le coût n'est pas estimé", () => {
  const c = cas[0]!, t = transcriptionDuCas(c);
  const enjeux = structuredClone(c.extraction.enjeux) as { facteurs: { citation: string }[] }[];
  enjeux[0]!.facteurs[1]!.citation = "sur 12 mois environ";
  const r = verifier({ enjeux, lignes: c.extraction.lignes }, t, c.roles);
  assert.equal(r.rejets[0]!.code, "facteur_sans_preuve");
  const l = analyser(r, t).lignes[1]!;
  assert.equal(l.cout, null);
  assert.equal(l.raison, "il manque : mois");
});

test("citation : apostrophes et espaces tolérés, casse et mots non", () => {
  const t = lireTranscription("A : C’est à 48\u202f000 euros, d’accord.\nB : Oui.\nA : Oui.");
  assert.ok(chercherCitation(t, "C'est à 48 000 euros").ok);
  assert.ok(!chercherCitation(t, "c'est à 48 000 euros").ok);
  assert.ok(!chercherCitation(t, "C'est à 48 000 euro").ok);
  assert.deepEqual(chercherCitation(t, "Oui."), { ok: false, code: "citation_vague" });
  assert.ok(chercherCitation(t, "Oui.", 3).ok);
  assert.deepEqual(chercherCitation(t, " « » "), { ok: false, code: "citation_absente" });
});

test("nombres en chiffres et en lettres", () => {
  const lus: [string, number[]][] = [
    ["48 000 euros", [48000]], ["2.400 €", [2400]], ["3,5 %", [3.5]], ["48k€", [48000]], ["12 millions", [12e6]],
    ["quarante-huit mille", [48000]], ["quatre-vingt-dix-sept", [97]], ["soixante et onze", [71]], ["mille deux cents", [1200]],
    ["deux cent cinquante", [250]], ["trois mois et demi", [3]], ["entre dix et quinze", [10, 15]], ["cent vingt mille", [120000]],
    ["en 2026, 300 personnes", [2026, 300]], ["rien", []],
  ];
  for (const [s, attendu] of lus) assert.deepEqual(nombresDans(s), attendu, s);
});

test("contrôle des unités", () => {
  const e = (p: Partial<Enjeu>): Enjeu => ({ id: "x", libelle: "x", famille: "autre", type: "nombre", unite: "EUR", hausseFavorise: null, depart: null, facteurs: [], ...p });
  const f = (valeur: number, unite: string) => ({ libelle: "f", valeur, unite, preuve: null });
  const vaut = (x: Enjeu) => { const c = chiffrer(x); return c.ok ? Math.round(c.parUnite * 1000) / 1000 : c.manques.map((m) => m.unite); };
  assert.equal(vaut(e({})), 1);
  assert.equal(vaut(e({ unite: "EUR/licence/mois", facteurs: [f(120, "licences"), f(2, "ans")] })), 2880);
  assert.equal(vaut(e({ unite: "%", facteurs: [f(48000, "EUR")] })), 480);
  assert.equal(vaut(e({ unite: "jour", famille: "paiement", facteurs: [f(36500, "EUR"), f(10, "%/an")] })), 10);
  assert.deepEqual(vaut(e({ unite: "jour", famille: "paiement" })), ["EUR", "%/an"]);
  assert.deepEqual(vaut(e({ unite: "%" })), ["EUR"]);
  assert.deepEqual(vaut(e({ unite: "EUR/palette" })), ["palette"]);
  assert.deepEqual(vaut(e({ unite: "mois" })), ["EUR/mois"]);
  assert.deepEqual(vaut(e({ type: "choix", unite: "" })), ["EUR"]);
});

test("les manques proposés suffisent à rendre l'enjeu chiffrable", () => {
  for (const [unite, famille] of [["EUR/palette", "prix"], ["jour", "paiement"], ["%", "remise"], ["mois", "duree"], ["EUR/jour", "prix"], ["an", "garantie"], ["", "service"]] as const) {
    const e: Enjeu = { id: "x", libelle: "x", famille, type: unite ? "nombre" : "choix", unite, hausseFavorise: null, depart: null, facteurs: [] };
    for (let i = 0; i < 4; i++) {
      const c = chiffrer(e);
      if (c.ok) break;
      assert.ok(c.manques.length > 0, unite);
      e.facteurs.push({ libelle: c.manques[0]!.libelle, valeur: 2, unite: c.manques[0]!.unite, preuve: null });
    }
    assert.ok(chiffrer(e).ok, `${unite} / ${famille}`);
  }
});

test("lecture : horodatage, WebVTT, en-têtes sur deux lignes, faux interlocuteur", () => {
  const a = lireTranscription("[00:01:05] Jean-Luc : Bonjour.\nsuite\nAnna (01:10) : Oui.\nBon : ce n'est pas un nom\nJean-Luc : Ok.\nAnna : Fin.");
  assert.deepEqual(a.interlocuteurs, ["Jean-Luc", "Anna"]);
  assert.equal(a.tours[0]!.temps, 65);
  assert.equal(a.tours[0]!.texte, "Bonjour. suite");
  assert.equal(a.tours[1]!.texte, "Oui. Bon : ce n'est pas un nom");
  const b = lireTranscription("WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.000\n<v Paul Roy>Salut</v>\n\n2\n00:00:03.000 --> 00:00:04.000\n<v Paul Roy>à tous</v>\n\n00:00:05.000 --> 00:00:06.000\n<v Léa>Oui</v>");
  assert.deepEqual(b.tours.map((t) => [t.qui, t.temps, t.texte]), [["Paul Roy", 1, "Salut à tous"], ["Léa", 5, "Oui"]]);
  const c = lireTranscription("Paul Roy   0:03\nSalut\nLéa   0:09\nOui");
  assert.deepEqual(c.tours.map((t) => [t.qui, t.texte]), [["Paul Roy", "Salut"], ["Léa", "Oui"]]);
  assert.deepEqual(devinerRoles(lireTranscription("Client : a\nCommercial : b")), { Client: "acheteur", Commercial: "vendeur" });
});

test("masquage : rien d'identifiant dans le prompt, retour exact, citations toujours vérifiables", () => {
  const t = lireTranscription([
    "Camille Roux : Bonjour Julien, ici Camille de la société Ostrelis.",
    "Julien : Écrivez-moi à julien.b@societe.example ou au 06 39 98 12 34. Voyez aussi Monsieur Delcourt, 12 rue des Lilas.",
    "Camille Roux : C'est noté Julien. Pour Brunoval, je vous fais 48 000 euros.",
  ].join("\n"));
  const roles = devinerRoles(t);
  const a = anonymiser(t);
  const p = construirePrompt(a.transcription, roles, t.interlocuteurs);
  for (const s of ["Camille", "Roux", "Julien", "Ostrelis", "Brunoval", "Delcourt", "societe.example", "06 39", "Lilas"]) assert.ok(!p.includes(s), s);
  assert.ok(p.includes("48 000 euros"));
  assert.ok(p.includes("T1 VENDEUR"));
  assert.ok(p.includes("T2 ACHETEUR"));
  assert.deepEqual(demasquer(a.transcription, a.masques), t);
  const cite = a.transcription.tours[2]!.texte;
  assert.ok(chercherCitation(t, demasquer(cite, a.masques)).ok);
  assert.ok(anonymiser(t, { gardes: ["Brunoval"] }).transcription.tours[2]!.texte.includes("Brunoval"));
});

test("aucun prénom des cas ne survit au masquage", () => {
  for (const c of cas) {
    const t = transcriptionDuCas(c);
    const p = construirePrompt(anonymiser(t).transcription, c.roles, t.interlocuteurs).split("<transcription>").at(-1)!;
    for (const nom of t.interlocuteurs) for (const m of nom.split(" ")) if (m !== "Madame" && m !== "Monsieur") assert.ok(!p.includes(m), `${c.id} ${m}`);
  }
});

test("réponse de modèle : entourée de texte, tronquée ou vide", () => {
  assert.deepEqual(lireReponse("Voici :\n```json\n{\"lignes\":[]}\n```"), { lignes: [] });
  assert.throws(() => lireReponse("désolé"), /Aucun objet/);
  assert.throws(() => lireReponse('{"lignes":[{"a":1}'), /incomplet/);
  const t = transcriptionDuCas(cas[0]!);
  for (const x of [null, 3, [], { lignes: "non" }, { lignes: [null, 1, {}] }]) assert.equal(verifier(x, t, cas[0]!.roles).lignes.length, 0);
});

test("banc d'essai : la référence obtient 100 %, le vide 0 %", () => {
  for (const c of cas) {
    const t = transcriptionDuCas(c);
    const parfait = evaluer(c, verifier(c.extraction, t, c.roles));
    assert.deepEqual([parfait.global.trop, parfait.global.manquees, parfait.coutExact], [0, 0, true]);
    assert.equal(evaluer(c, verifier({}, t, c.roles)).global.justes, 0);
    assert.equal(verifier(reperer(t, c.roles), t, c.roles).rejets.length, 0);
  }
});

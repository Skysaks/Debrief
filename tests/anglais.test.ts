// Les exemples en anglais doivent raconter exactement la même négociation que l'original.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { analyser } from "../src/calcul.ts";
import { casEnAnglais, transcriptionDuCas, type Cas, type CasEnAnglais } from "../src/cas.ts";
import { nombresDans } from "../src/nombres.ts";
import { langueDe } from "../src/texte.ts";
import { verifier } from "../src/verifier.ts";

const lire = (f: string) => JSON.parse(readFileSync(new URL(`../donnees/${f}.json`, import.meta.url), "utf8")) as unknown;
const enAnglais = lire("cas-en/exemples") as Record<string, CasEnAnglais>;

for (const [id, en] of Object.entries(enAnglais)) test(`${id} : même registre et mêmes montants en anglais`, () => {
  const fr = lire(`cas/${id}`) as Cas, c = casEnAnglais(fr, en);
  assert.equal(en.transcription.length, fr.transcription.length);
  const [a, b] = [fr, c].map((x) => { const t = transcriptionDuCas(x), r = verifier(x.extraction, t, x.roles, "reference"); return { t, r, a: analyser(r, t, null) }; });
  assert.equal(langueDe(a!.t), "fr"); assert.equal(langueDe(b!.t), "en");
  assert.deepEqual(b!.r.rejets, a!.r.rejets);
  assert.deepEqual(b!.a.bilans, a!.a.bilans);
  assert.deepEqual(b!.a.lignes.map((l) => [l.ligne.type, l.avant, l.apres, l.net]), a!.a.lignes.map((l) => [l.ligne.type, l.avant, l.apres, l.net]));
});
test("nombres anglais : milliers à la virgule, mots, échelles", () => {
  assert.deepEqual(nombresDans("€2,400 and 1,250,000"), [2400, 1250000]);
  assert.deepEqual(nombresDans("twenty five seats, 3.5%"), [3.5, 25]);
  assert.deepEqual(nombresDans("12,5 % puis 1 250,5"), [12.5, 1250.5]);
});

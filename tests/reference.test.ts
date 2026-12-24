import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { analyser } from "../src/calcul.ts";
import { transcriptionDuCas, type Cas } from "../src/cas.ts";
import { ROLES } from "../src/types.ts";
import { verifier } from "../src/verifier.ts";

const dossier = new URL("../donnees/cas/", import.meta.url);
const cas = readdirSync(dossier).sort().map((f) => JSON.parse(readFileSync(new URL(f, dossier), "utf8")) as Cas);

test("18 cas : 8 de réglage, 4 de test, 6 témoins, 5 pièges présents dans le réglage", () => {
  assert.equal(cas.length, 18);
  assert.equal(cas.filter((c) => c.lot === "temoin").length, 6);
  assert.equal(cas.filter((c) => c.lot === "test").length, 4);
  assert.deepEqual(
    cas.filter((c) => c.lot === "reglage" && c.piege).map((c) => c.piege),
    ["fausse concession", "concession implicite", "retour en arrière", "accord ambigu", "aucune concession"],
  );
});

for (const c of cas) {
  const t = transcriptionDuCas(c);
  const reg = verifier(c.extraction, t, c.roles, "reference");

  test(`${c.id} : chaque citation de référence est vérifiée, sans alerte`, () => {
    assert.equal(t.tours.length, c.transcription.length);
    assert.deepEqual(reg.rejets, []);
    assert.equal(reg.lignes.length, c.extraction.lignes.length);
    assert.deepEqual(analyser(reg, t).lignes.flatMap((l) => l.alertes), []);
  });

  test(`${c.id} : le code retrouve les totaux posés à part`, () => {
    const { bilans } = analyser(reg, t);
    for (const r of ROLES) {
      const { total, sansContrepartie, concessions, libres, nonChiffrables, ambigues } = bilans[r];
      assert.deepEqual({ total, sansContrepartie, concessions, libres, nonChiffrables, ambigues }, c.attendu[r], r);
    }
  });
}

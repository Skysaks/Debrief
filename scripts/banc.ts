/**
 * Banc d'essai.
 *   npm run banc                                  règles sans IA, 8 cas de réglage
 *   npm run banc -- --modele gemma4:12b           modèle local, 8 cas de réglage
 *   npm run banc -- --modele gemma4:12b --lot test    4 cas mis à l'écart, une fois le prompt figé
 *   npm run banc -- --lot temoin                  6 cas écrits avant les règles de la 1.3
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { anonymiser, demasquer } from "../src/anonymiser.ts";
import { transcriptionDuCas, type Cas } from "../src/cas.ts";
import { cumuler, evaluer, precision, rappel, type Compte, type ResultatCas } from "../src/evaluer.ts";
import { reperer } from "../src/reperage.ts";
import { interroger } from "../src/ollama.ts";
import { construirePrompt } from "../src/prompt.ts";
import { lireReponse, verifier } from "../src/verifier.ts";

const { values: o } = parseArgs({
  options: { modele: { type: "string" }, lot: { type: "string", default: "reglage" }, adresse: { type: "string" } },
});
if (!["reglage", "test", "temoin"].includes(o.lot)) throw new Error("--lot vaut « reglage », « test » ou « temoin ».");

const dossier = new URL("../donnees/cas/", import.meta.url);
const cas = readdirSync(dossier).sort().map((f) => JSON.parse(readFileSync(new URL(f, dossier), "utf8")) as Cas).filter((c) => c.lot === o.lot);

const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n * 100)} %`);
const pr = (c: Compte) => `${pct(precision(c)).padStart(6)} / ${pct(rappel(c)).padEnd(6)}`;
const moteur = o.modele ?? "règles sans IA";
console.log(`\n${moteur} · lot « ${o.lot} » · ${cas.length} cas\n`);

const resultats: (ResultatCas & { secondes: number | null })[] = [];
for (const c of cas) {
  const t = transcriptionDuCas(c);
  let brut: unknown = { enjeux: [], lignes: [] }, panne: string | null = null, secondes: number | null = null;
  try {
    if (o.modele) {
      const anon = anonymiser(t);
      const r = await interroger(construirePrompt(anon.transcription, c.roles, t.interlocuteurs), o.modele, o.adresse ? { adresse: o.adresse } : {});
      secondes = Math.round(r.secondes);
      brut = demasquer(lireReponse(r.texte), anon.masques);
    } else brut = reperer(t, c.roles);
  } catch (e) { panne = e instanceof Error ? e.message : String(e); }
  const res = evaluer(c, verifier(brut, t, c.roles, o.modele ? "modele" : "regles"), panne);
  resultats.push({ ...res, secondes });
  console.log(`${c.id.padEnd(20)} concessions ${pr(res.concessions)}  tout ${pr(res.global)}  coût ${res.coutExact ? "exact" : "faux "}${secondes === null ? "" : `  ${secondes} s`}`);
  for (const e of res.erreurs) console.log(`    ${e}`);
}

const s = cumuler(resultats);
if (s.pannes === cas.length) {
  console.error("\nTous les appels ont échoué : aucun résultat à enregistrer.");
  process.exit(1);
}
console.log(`
Concessions   précision ${pct(precision(s.concessions))}   rappel ${pct(rappel(s.concessions))}   (${s.concessions.justes} justes, ${s.concessions.trop} en trop, ${s.concessions.manquees} manquées)
Toutes lignes précision ${pct(precision(s.global))}   rappel ${pct(rappel(s.global))}   (${s.global.justes} justes, ${s.global.trop} en trop, ${s.global.manquees} manquées)
Citations rejetées   ${pct(s.proposees ? s.citationsRejetees / s.proposees : null)}   (${s.citationsRejetees} sur ${s.proposees} lignes proposées)
Valeurs exactes      ${s.valeurs.justes} sur ${s.valeurs.total}
Échange bien jugé    ${s.echanges.justes} sur ${s.echanges.total} concessions retrouvées
Coûts exacts         ${s.coutsExacts} cas sur ${s.cas}
Pannes               ${s.pannes}`);

const sortie = new URL("../resultats/", import.meta.url);
mkdirSync(sortie, { recursive: true });
const nom = `${(o.modele ?? "regles").replace(/[^\w.-]+/g, "-")}-${o.lot}.json`;
writeFileSync(new URL(nom, sortie), JSON.stringify({ moteur, lot: o.lot, date: new Date().toISOString().slice(0, 10), synthese: s, cas: resultats }, null, 2) + "\n");
console.log(`\nDétail enregistré dans resultats/${nom}`);
if (o.lot !== "reglage") console.log("Lot mis à l'écart : si vous changez le prompt après l'avoir regardé, il ne mesure plus rien. Écrivez alors de nouveaux cas.");

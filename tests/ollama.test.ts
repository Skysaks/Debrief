import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { anonymiser, demasquer } from "../src/anonymiser.ts";
import { transcriptionDuCas, type Cas } from "../src/cas.ts";
import { evaluer } from "../src/evaluer.ts";
import { interroger } from "../src/ollama.ts";
import { construirePrompt } from "../src/prompt.ts";
import { lireReponse, verifier } from "../src/verifier.ts";

/** Faux serveur Ollama : il vérifie la tuyauterie, il ne dit rien de la qualité d'un modèle. */
const c = JSON.parse(readFileSync(new URL("../donnees/cas/01-licences.json", import.meta.url), "utf8")) as Cas;
let corps: { format?: unknown; options?: { num_ctx: number; temperature: number }; messages: { content: string }[] } | null = null;
let reponse: { statut: number; corps: unknown } = { statut: 200, corps: {} };
const serveur = createServer((req, res) => {
  let s = "";
  req.on("data", (x) => (s += x)).on("end", () => { corps = JSON.parse(s); res.writeHead(reponse.statut).end(JSON.stringify(reponse.corps)); });
});
await new Promise<void>((r) => serveur.listen(0, "127.0.0.1", r));
const adresse = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
after(() => serveur.close());

const t = transcriptionDuCas(c), anon = anonymiser(t);
const prompt = construirePrompt(anon.transcription, c.roles, t.interlocuteurs);

test("aller-retour : schéma imposé, contexte suffisant, prompt masqué, registre retrouvé", async () => {
  reponse = { statut: 200, corps: { message: { content: JSON.stringify(c.extraction) } } };
  const r = await interroger(prompt, "faux", { adresse });
  assert.ok(corps!.format);
  assert.equal(corps!.options!.temperature, 0);
  assert.ok(corps!.options!.num_ctx >= prompt.length / 3 + 6000);
  assert.ok(!/Camille|Julien/.test(corps!.messages[0]!.content));
  const res = evaluer(c, verifier(demasquer(lireReponse(r.texte), anon.masques), t, c.roles));
  assert.deepEqual([res.global.trop, res.global.manquees], [0, 0]);
});

test("erreurs dites clairement : modèle absent, page refusée, réponse coupée, texte trop long", async () => {
  reponse = { statut: 404, corps: {} };
  await assert.rejects(interroger(prompt, "faux", { adresse }), /ollama pull faux/);
  reponse = { statut: 403, corps: {} };
  await assert.rejects(interroger(prompt, "faux", { adresse }), /npm run dev/);
  reponse = { statut: 200, corps: { message: { content: "{" }, done_reason: "length" } };
  await assert.rejects(interroger(prompt, "faux", { adresse }), /coupée/);
  await assert.rejects(interroger("x".repeat(60000), "faux", { adresse }), /trop longue/);
  await assert.rejects(interroger(prompt, "faux", { adresse: "http://127.0.0.1:1" }), /ne répond pas/);
});

/** npm run extraire -- appel.txt [--modele gemma4:12b] : registre en Markdown, tout en local. */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { anonymiser, demasquer } from "../src/anonymiser.ts";
import { enMarkdown } from "../src/markdown.ts";
import { interroger, MODELE } from "../src/ollama.ts";
import { construirePrompt } from "../src/prompt.ts";
import { lireOctets, lireSource } from "../src/formats.ts";
import { devinerRoles } from "../src/texte.ts";
import { lireReponse, verifier } from "../src/verifier.ts";

const { values: o, positionals: [fichier] } = parseArgs({
  allowPositionals: true,
  options: { modele: { type: "string", default: MODELE }, vendeur: { type: "string", multiple: true } },
});
if (!fichier) {
  console.error("Usage : npm run extraire -- appel.txt [--modele gemma4:12b] [--vendeur \"Nom\"]");
  process.exit(1);
}
const t = lireSource((await lireOctets(fichier, readFileSync(fichier))).normalize("NFC")).transcription;
const roles = o.vendeur ? Object.fromEntries(t.interlocuteurs.map((n) => [n, o.vendeur!.includes(n) ? "vendeur" as const : "acheteur" as const])) : devinerRoles(t);
console.error(`${t.tours.length} tours. ${Object.entries(roles).map(([n, r]) => `${n} = ${r}`).join(", ")}`);
const anon = anonymiser(t);
console.error(`${anon.masques.length} éléments masqués avant l'envoi au modèle local.`);
const r = await interroger(construirePrompt(anon.transcription, roles, t.interlocuteurs), o.modele);
console.log(enMarkdown(verifier(demasquer(lireReponse(r.texte), anon.masques), t, roles), t));

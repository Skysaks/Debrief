/**
 * npm run lot -- appels/ [--sortie analyses/] [--modele gemma4:12b] [--sans-ia] [--vendeur "Nom"] [--refaire]
 * Un dossier de transcriptions en entrée ; en sortie, une analyse par échange, son registre et son compte rendu, plus un tableau de suivi.
 * Une analyse déjà faite n'est pas recommencée : corrigez-la dans DÉBRIEF, enregistrez-la sous le même nom, relancez.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { parseArgs } from "node:util";
import { analyser } from "../src/calcul.ts";
import { ecrireCompteRendu, resumerAccord } from "../src/compte-rendu.ts";
import { registreCsv } from "../src/csv.ts";
import { lireOctets, lireSource } from "../src/formats.ts";
import { reperer } from "../src/reperage.ts";
import { interroger, MODELE } from "../src/ollama.ts";
import { anonymiser, demasquer } from "../src/anonymiser.ts";
import { construirePrompt } from "../src/prompt.ts";
import { estSession, rouvrir, type Session } from "../src/session.ts";
import { resumer, suiviCsv } from "../src/suivi.ts";
import { devinerRoles } from "../src/texte.ts";
import type { Role } from "../src/types.ts";
import { lireReponse, verifier } from "../src/verifier.ts";

const { values: o, positionals: [entree] } = parseArgs({
  allowPositionals: true,
  options: { sortie: { type: "string" }, modele: { type: "string", default: MODELE }, "sans-ia": { type: "boolean" }, refaire: { type: "boolean" }, vendeur: { type: "string", multiple: true }, cote: { type: "string", default: "vendeur" } },
});
const refuser = (m: string): never => { console.error(m); process.exit(1); };
if (!entree || !existsSync(entree) || !statSync(entree).isDirectory()) refuser("Usage : npm run lot -- dossier/ [--sortie analyses/] [--modele gemma4:12b] [--sans-ia] [--vendeur \"Nom\"] [--cote acheteur] [--refaire]");
if (o.cote !== "vendeur" && o.cote !== "acheteur") refuser("--cote : vendeur ou acheteur.");
const sortie = o.sortie ?? join(entree!, "analyses");
mkdirSync(sortie, { recursive: true });

const ecrire = (nom: string, texte: string) => { const f = join(sortie, nom); writeFileSync(`${f}.tmp`, texte); renameSync(`${f}.tmp`, f); };
const fichiers = readdirSync(entree!).filter((f) => /\.(txt|vtt|srt|md|docx|eml)$/i.test(f)).sort((a, b) => a.localeCompare(b, "fr"));
if (!fichiers.length) refuser("Aucune transcription dans ce dossier (.txt, .vtt, .srt, .md, .docx, .eml).");

const sessions: { nom: string; s: Session }[] = [];
let echecs = 0;
for (const f of fichiers) {
  const base = f.slice(0, -extname(f).length), json = `${base}.debrief.json`;
  try {
    let s: Session;
    if (!o.refaire && existsSync(join(sortie, json))) {
      const v = JSON.parse(readFileSync(join(sortie, json), "utf8")) as unknown;
      if (!estSession(v)) throw new Error(`${json} n'est pas une analyse DÉBRIEF`);
      s = rouvrir(v);
      console.log(`= ${f} : analyse déjà faite, relue`);
    } else {
      const { transcription: t, format } = lireSource((await lireOctets(f, readFileSync(join(entree!, f)))).normalize("NFC"));
      if (t.interlocuteurs.length < 2) throw new Error("deux interlocuteurs au moins sont nécessaires");
      const roles = o.vendeur?.some((n) => t.interlocuteurs.includes(n)) ? Object.fromEntries(t.interlocuteurs.map((n) => [n, o.vendeur!.includes(n) ? "vendeur" as const : "acheteur" as const])) : devinerRoles(t);
      let registre;
      if (o["sans-ia"]) registre = verifier(reperer(t, roles), t, roles, "regles");
      else { const a = anonymiser(t); registre = verifier(demasquer(lireReponse((await interroger(construirePrompt(a.transcription, roles, t.interlocuteurs), o.modele)).texte), a.masques), t, roles, "modele"); }
      const date = /(\d{4}-\d{2}-\d{2})/.exec(base)?.[1];
      s = { schema: "debrief/1", titre: base, ...(date ? { date } : {}), transcription: t, roles, registre, mandat: null };
      ecrire(json, JSON.stringify(s, null, 1));
      console.log(`✓ ${f} : ${format}, ${t.tours.length} tours, ${registre.lignes.length} lignes, ${registre.rejets.length} rejetées. ${Object.entries(roles).map(([n, r]) => `${n} = ${r}`).join(", ")}`);
    }
    const a = analyser(s.registre, s.transcription, s.mandat);
    ecrire(`${base}.registre.csv`, registreCsv(a, s.transcription));
    ecrire(`${base}.message.txt`, ecrireCompteRendu(resumerAccord(a, s.transcription, { ...s.registre.accord, ...s.accord })));
    sessions.push({ nom: json, s });
  } catch (e) { echecs++; console.error(`✗ ${f} : ${(e as Error).message}`); }
}
ecrire("suivi.csv", suiviCsv(sessions.map(({ nom, s }) => resumer(s, o.cote as Role, nom))));
console.log(`\n${sessions.length} analyses dans ${sortie}, dont suivi.csv. Ouvrez les .debrief.json dans la page de suivi.`);
if (o["sans-ia"]) console.log("Repérage par règles, sans IA : un brouillon à relire. Il manque des concessions dites autrement que dans les tournures prévues.");
process.exitCode = echecs ? 1 : 0;

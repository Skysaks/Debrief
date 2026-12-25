// Ce qui sert au travail : formats reçus, message à l'autre partie, constats, tableaux, suivi, traitement d'un dossier.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { analyser } from "../src/calcul.ts";
import { transcriptionDuCas, type Cas } from "../src/cas.ts";
import { ecrireCompteRendu, resumerAccord } from "../src/compte-rendu.ts";
import { cellule, registreCsv } from "../src/csv.ts";
import { pageProgression } from "../src/fiche.ts";
import { lireDocx, lireEml, lireOctets, lireSource } from "../src/formats.ts";
import { habitudes } from "../src/habitudes.ts";
import { rouvrir, type Session } from "../src/session.ts";
import { cumuler, resumer } from "../src/suivi.ts";
import { verifier } from "../src/verifier.ts";

const dossier = new URL("../donnees/cas/", import.meta.url);
const cas = readdirSync(dossier).sort().map((f) => JSON.parse(readFileSync(new URL(f, dossier), "utf8")) as Cas);
const ouvrir = (c: Cas) => { const t = transcriptionDuCas(c), reg = verifier(c.extraction, t, c.roles, "reference"); return { t, reg, a: analyser(reg, t) }; };
const session = (c: Cas): Session => { const { t, reg } = ouvrir(c); return { schema: "debrief/1", titre: c.titre, transcription: t, roles: c.roles, registre: reg, mandat: null }; };
const qui = (s: string) => lireSource(s).transcription.tours.map((t) => `${t.qui} : ${t.texte}`);
const octets = (s: string) => new TextEncoder().encode(s);

test("un fil d'e-mails est remis dans l'ordre, sans signatures ni citations répétées", () => {
  const fil = "D'accord pour 24 mois, mais à 38 euros par licence.\n\nCordialement,\nJulien Martin\n06 00 00 00 00\n\nLe mar. 3 mars 2026 à 10:12, Camille Roux <camille@orvane.example> a écrit :\n\n> Je peux descendre à 40 euros par licence si vous partez sur 24 mois.\n>\n> Bien à vous,\n> Camille Roux\n>\n> Le lun. 2 mars 2026 à 17:40, Julien Martin <j.martin@distrimode.example> a écrit :\n>> 42 euros, c'est trop cher.\n";
  const l = qui(fil);
  assert.equal(lireSource(fil).format, "e-mails");
  assert.deepEqual(l.map((x) => x.split(" : ")[0]), ["Julien Martin", "Camille Roux", "Julien Martin"]);
  assert.match(l[0]!, /trop cher/); assert.match(l[2]!, /38 euros/);
  assert.ok(!l.join().includes("06 00") && !l.join().includes(">"));
});
test("une discussion WhatsApp garde ses auteurs et ses messages sur plusieurs lignes", () => {
  const s = "[12/03/2026 14:05:11] Camille: On est à 42 € par licence\n[12/03/2026 14:06:02] Julien: Trop cher\nje peux pas dépasser 38\n12/03/2026 14:07 - Les messages sont chiffrés\n[12/03/2026 14:08:02] Camille: <Médias omis>\n[12/03/2026 14:09:40] Camille: Ok pour 40";
  assert.equal(lireSource(s).format, "WhatsApp");
  const l = qui(s).join("\n");
  assert.match(l, /Julien : Trop cher\s+je peux pas dépasser 38/); assert.ok(!/chiffrés|omis/.test(l));
});
test("les transcriptions ordinaires du dépôt ne sont jamais prises pour autre chose", () => {
  for (const c of cas) assert.equal(lireSource(c.transcription.join("\n")).format, "transcription", c.id);
});

/** Un .docx minimal : une archive ZIP d'une seule entrée. */
function docx(xml: string, declare?: number): Uint8Array {
  const nom = Buffer.from("word/document.xml"), corps = deflateRawSync(Buffer.from(xml)), taille = declare ?? Buffer.byteLength(xml);
  const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(8, 8); l.writeUInt32LE(corps.length, 18); l.writeUInt32LE(taille, 22); l.writeUInt16LE(nom.length, 26);
  const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(corps.length, 20); c.writeUInt32LE(taille, 24); c.writeUInt16LE(nom.length, 28);
  const debut = 30 + nom.length + corps.length, f = Buffer.alloc(22); f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(1, 8); f.writeUInt16LE(1, 10); f.writeUInt32LE(46 + nom.length, 12); f.writeUInt32LE(debut, 16);
  return new Uint8Array(Buffer.concat([l, nom, corps, c, nom, f]));
}
const para = (...l: string[]) => `<w:document>${l.map((x) => `<w:p><w:r><w:t xml:space="preserve">${x}</w:t></w:r></w:p>`).join("")}</w:document>`;
test("un .docx est lu paragraphe par paragraphe, entités comprises", async () => {
  assert.equal(await lireDocx(docx(para("Camille : 42 €", "Julien : R&amp;D, &#233;quipe"))), "Camille : 42 €\nJulien : R&D, équipe");
  await assert.rejects(lireOctets("x.xlsx", docx("<x/>")), /non pris en charge/);
  await assert.rejects(lireDocx(new Uint8Array([0x50, 0x4b, 3, 4])));
  await assert.rejects(lireDocx(docx("A".repeat(40e6), 10)), "une archive piégée est refusée");
});
test("un .eml en base64 ou quoted-printable, en-têtes encodés", () => {
  const e = lireEml(octets(`From: =?UTF-8?Q?C=C3=A9line?= <c@x.example>\r\nTo: j@x.example\r\nSubject: Devis\r\nContent-Type: multipart/alternative; boundary="zz"\r\n\r\n--zz\r\nContent-Type: text/html\r\n\r\n<p>non</p>\r\n--zz\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.from("Je peux aller à 40 €.").toString("base64")}\r\n--zz--`));
  assert.match(e, /Céline/); assert.match(e, /Je peux aller à 40 €\./); assert.ok(!e.includes("<p>"));
  assert.throws(() => lireEml(octets("From: a\r\nContent-Type: text/html\r\n\r\n<p>x</p>")), /texte brut/);
});
test("un fichier Windows-1252 garde ses accents", async () => { assert.equal(await lireOctets("a.txt", new Uint8Array([0xe9, 0x20, 0x80])), "é €"); });

test("le message à l'autre partie ne contient ni coût, ni analyse, ni vocabulaire interne", () => {
  for (const c of cas) for (const langue of ["fr", "en"] as const) {
    const { t, a } = ouvrir(c), cr = resumerAccord(a, t, {}, langue), m = ecrireCompteRendu(cr, langue);
    assert.ok(!/concession|sans contrepartie|cédé|reprise|marge|mandat|réserve/i.test(m.replace(/«[^»]*»/g, "")), `${c.id} : ${m}`);
    // Chaque nombre du message vient d'un terme du registre ou d'une citation, jamais d'un coût.
    const termes = [...cr.convenus, ...cr.aConfirmer].map((p) => p.valeur).join(" ") + cr.engagements.map((e) => e.texte).join(" ") + [...cr.convenus, ...cr.aConfirmer].map((p) => p.libelle).join(" ");
    for (const n of m.match(/\d[\d\u00a0\u202f ,.]*\d|\d/g) ?? []) assert.ok(termes.includes(n.trim()), `${c.id} : ${n}`);
  }
});
test("ce qui n'est pas confirmé des deux côtés est annoncé comme tel", () => {
  const { t, a } = ouvrir(cas[0]!), c = resumerAccord(a, t);
  assert.deepEqual(c.convenus.map((p) => p.valeur), ["35\u00a0€/licence/mois", "année d'avance"]);
  assert.deepEqual(c.aConfirmer.map((p) => p.libelle), ["Formation des équipes"]);
  const id = a.lignes.find((l) => l.enjeu?.libelle === "Formation des équipes")!.enjeu!.id;
  assert.equal(resumerAccord(a, t, { [id]: "offerte" }).aConfirmer.length, 0, "un terme signé à la main devient convenu");
});

test("les constats citent des tours où la personne parle vraiment", () => {
  for (const c of cas) for (const role of ["vendeur", "acheteur"] as const) {
    const { t, a } = ouvrir(c);
    for (const h of habitudes(a, role, t)) for (const n of h.tours) assert.equal(c.roles[t.tours[n - 1]!.qui], role, `${c.id} ${h.code}`);
  }
  const { t, a } = ouvrir(cas[1]!);
  assert.deepEqual(habitudes(a, "vendeur", t).map((h) => h.code), ["tot", "echange"]);
});
test("la fiche de progression échappe le texte et reste autonome", () => {
  const c = structuredClone(cas[0]!), { t, a } = ouvrir(c);
  const h = pageProgression({ titre: "<img src=x onerror=1>", date: "24 décembre", verdict: "v", a, t, mandat: null, role: "vendeur" });
  assert.ok(!h.includes("<img") && !/<script|https?:/.test(h)); assert.match(h, /Cède sans rien demander/);
});

test("tableur : décimales françaises, séparateurs protégés, formules désamorcées", () => {
  assert.equal(cellule(1234.5), "1234,5"); assert.equal(cellule('a;"b"'), '"a;""b"""'); assert.equal(cellule("=1+1"), "'=1+1"); assert.equal(cellule(null), "");
  const { t, a } = ouvrir(cas[0]!), csv = registreCsv(a, t);
  assert.ok(csv.startsWith("\uFEFF")); assert.equal(csv.trim().split("\r\n").length, a.lignes.length + 1);
});

test("le suivi additionne exactement les analyses, et compte ce qu'il ne chiffre pas", () => {
  const l = cas.map((c, i) => resumer(session(c), "vendeur", String(i))), b = cumuler(l);
  assert.equal(b.nb, cas.length);
  assert.equal(b.total, cas.reduce((s, c) => s + (ouvrir(c).a.bilans.vendeur.total ?? 0), 0));
  assert.equal(b.concessions, b.familles.reduce((s, f) => s + f.nb, 0));
  assert.equal(b.nonChiffrables, cas.reduce((s, c) => s + ouvrir(c).a.bilans.vendeur.nonChiffrables, 0));
  assert.ok(b.frequents.every((h) => h.nb <= cas.length));
  assert.deepEqual(cumuler([]), { nb: 0, concessions: 0, libres: 0, total: 0, sans: 0, completes: 0, nonChiffrables: 0, frequents: [], familles: [], methode: [] });
});
test("une session sans date, ou avec une date fausse, se rouvre", () => {
  const s = session(cas[0]!);
  assert.equal(rouvrir(structuredClone(s)).date, undefined);
  assert.equal(rouvrir({ ...structuredClone(s), date: "hier" }).date, undefined);
  assert.equal(rouvrir({ ...structuredClone(s), date: "2026-12-24" }).date, "2026-12-24");
});

test("un dossier entier : un échec n'arrête pas les autres, une analyse corrigée n'est pas écrasée", () => {
  const d = mkdtempSync(join(tmpdir(), "debrief-")), script = new URL("../scripts/lot.ts", import.meta.url).pathname;
  writeFileSync(join(d, "2026-11-02 agencement.txt"), cas[1]!.transcription.join("\n"));
  writeFileSync(join(d, "vide.txt"), "rien");
  const r = spawnSync(process.execPath, [script, d, "--sans-ia"], { encoding: "utf8" });
  assert.equal(r.status, 1); assert.match(r.stderr, /vide\.txt/); assert.match(r.stdout, /brouillon à relire/);
  const f = join(d, "analyses", "2026-11-02 agencement.debrief.json"), s = JSON.parse(readFileSync(f, "utf8")) as Session;
  assert.equal(s.date, "2026-11-02");
  writeFileSync(f, JSON.stringify({ ...s, titre: "Corrigé" }));
  writeFileSync(join(d, "vide.txt"), "A : 40 euros.\nB : Non.");
  execFileSync(process.execPath, [script, d, "--sans-ia"], { stdio: "pipe" });
  assert.match(readFileSync(join(d, "analyses", "suivi.csv"), "utf8"), /Corrigé;2026-11-02/);
});

import { lireTranscription } from "./texte.ts";
import type { Tour, Transcription } from "./types.ts";

/**
 * Reconnaît ce qu'on lui donne : fil d'e-mails collé, discussion WhatsApp, ou transcription d'appel.
 * Le texte des messages n'est jamais réécrit, seulement découpé : les citations doivent rester exactes.
 */
export type Format = "transcription" | "e-mails" | "WhatsApp";
export interface Source { transcription: Transcription; format: Format }

const assembler = (l: { qui: string; texte: string }[]): Transcription => {
  const tours = l.map((m) => ({ qui: m.qui.trim(), texte: m.texte.replace(/\s+/g, " ").trim() })).filter((m) => m.texte && m.qui).map((m, i): Tour => ({ n: i + 1, temps: null, ...m }));
  return { tours, interlocuteurs: [...new Set(tours.map((t) => t.qui))] };
};

/* ---------- WhatsApp ---------- */

const WHATSAPP = /^[\u200e\u200f]?\[?(\d{1,2}[/.]\d{1,2}[/.]\d{2,4}),?\s+(?:à\s+)?(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?)\]?\s*(?:[-–]\s*)?(?:[\u200e\u200f])?([^:]{1,60}): (.*)$/iu;
const WHATSAPP_SYSTEME = /^[\u200e\u200f]?\[?\d{1,2}[/.]\d{1,2}[/.]\d{2,4},?\s+(?:à\s+)?\d{1,2}:\d{2}/u;
const SANS_TEXTE = /^[\u200e\u200f]?(?:<[^>]*(?:omis|omitted|absent)[^>]*>|.*\b(?:image|vidéo|audio|document|sticker|GIF)\b (?:absente?|omitted|omise?)|Ce message a été supprimé|This message was deleted)\.?$/iu;

function lireWhatsApp(lignes: string[]): Transcription | null {
  const vus = lignes.filter((l) => WHATSAPP.test(l)).length;
  if (vus < 2 || vus < lignes.filter((l) => l.trim()).length * 0.3) return null;
  const l: { qui: string; texte: string }[] = [];
  for (const ligne of lignes) {
    const m = WHATSAPP.exec(ligne);
    if (m) l.push({ qui: m[3]!, texte: SANS_TEXTE.test(m[4]!) ? "" : m[4]!.replace(/[\u200e\u200f]/g, "") });
    else if (!WHATSAPP_SYSTEME.test(ligne) && l.length) l.at(-1)!.texte += `\n${ligne}`;
  }
  return assembler(l);
}

/* ---------- E-mails ---------- */

const NOMS = { de: /^(?:De|From|Von)\s*:\s*(.+)$/iu, a: /^(?:À|A|To)\s*:\s*(.+)$/iu, autre: /^(?:Envoyé|Sent|Date|Cc|Cci|Bcc|Objet|Subject|Répondre à|Reply-To|Importance|Pièces? jointes?|Attachments?)\s*:/iu };
const CITE = /^(?:(?:Le|On|El|Am)\s.*\d.*|.{2,80}<[^>]+@[^>]+>)\s*(?:a écrit|wrote|escribió)\s*:$/iu;
/** Auteur d'une ligne « Le mar. 3 mars 2026 à 10:12, Camille Roux <…> a écrit : » : ce qui suit la date et l'heure. */
const auteurCite = (x: string) => nomDe(x.replace(/\s*(?:a écrit|wrote|escribió)\s*:$/iu, "").replace(/^(?:Le|On|El|Am)\s.*?\d{1,2}[:h]\d{2}(?::\d{2})?(?:\s?[AP]M)?(?:\s\(?(?:UTC|GMT|CET|CEST)[^,\s]*\)?)?,?\s+/iu, "").replace(/^(?:Le|On)\s.*?\d{4},?\s+/iu, ""));
const FORMULE = /^(?:(?:bien |très )?cordialement|bien à vous|bien à toi|sincères salutations|salutations|(?:kind |best |warm )?regards|sincerely|cheers|bonne (?:journée|soirée|réception))\b.{0,30}$/iu;
const RAPPEL = /^(?:P\.?\s?-?S\.?|NB)\b/u;
const PARASITE = /^(?:Envoyé (?:de|depuis) (?:mon|ma)\b.*|Sent from my\b.*|-{2,}\s*(?:Message (?:d'origine|transféré)|Original Message|Forwarded message)\s*-{2,}|_{8,}|\[?(?:image|cid):.*)$/iu;

/** « Camille Roux <camille@orvane.example> » → « Camille Roux ». */
function nomDe(s: string): string {
  const propre = s.replace(/<[^>]*>|\[mailto:[^\]]*\]|"/g, "").split(/[;,](?=\s*\p{Lu})/u)[0]!.trim().replace(/[,;]$/, "");
  if (propre && !propre.includes("@")) return propre.slice(0, 60);
  const a = /([\p{L}\d._-]+)@/u.exec(s)?.[1];
  return a ? a.split(/[._-]+/).map((m) => m.charAt(0).toUpperCase() + m.slice(1)).join(" ") : "Inconnu";
}

/** La signature qui suit la formule de politesse ne contient que des coordonnées : on s'arrête à la formule. */
function corpsUtile(lignes: string[]): string {
  const l: string[] = [];
  let signature = false;
  for (const brute of lignes) {
    const x = brute.replace(/^(?:>\s?)+/, "").trim();
    if (PARASITE.test(x)) continue;
    if (/^--\s*$/.test(brute.trim()) && l.length) signature = true;
    if (signature && !RAPPEL.test(x)) continue;
    signature = false;
    l.push(x);
    if (FORMULE.test(x) && l.filter(Boolean).length > 1) signature = true;
  }
  return l.join("\n");
}

/** « Le 3 mars à 10:12, Camille Roux <c@…> » coupé en deux par la messagerie : on recolle. */
const recoller = (l: string[]) => l.flatMap((x, i) => {
  const nu = (y = "") => y.replace(/^(?:>\s?)+/, "").trim();
  const debut = (y?: string) => /^(?:Le|On|El)\s.*\d/iu.test(nu(y)) && !/:$/.test(nu(y));
  const fin = (y?: string) => /(?:a écrit|wrote|escribió)\s*:$/iu.test(nu(y)) && !/^(?:Le|On|El)\s/iu.test(nu(y));
  return debut(x) && fin(l[i + 1]) ? [`${x} ${nu(l[i + 1])}`] : fin(x) && debut(l[i - 1]) ? [] : [x];
});

function lireEmails(brutes: string[]): Transcription | null {
  const lignes = recoller(brutes);
  interface Bloc { qui: string | null; a: string | null; corps: string[] }
  const blocs: Bloc[] = [{ qui: null, a: null, corps: [] }];
  let entete = false;
  let trouves = 0;
  for (const brute of lignes) {
    const x = brute.replace(/^(?:>\s?)+/, "").trim();
    const de = NOMS.de.exec(x);
    if (CITE.test(x)) { blocs.push({ qui: auteurCite(x), a: null, corps: [] }); trouves++; entete = false; continue; }
    if (de && !entete) { blocs.push({ qui: nomDe(de[1]!), a: null, corps: [] }); trouves++; entete = true; continue; }
    const b = blocs.at(-1)!;
    if (entete) {
      const a = NOMS.a.exec(x);
      if (a) { b.a = nomDe(a[1]!); continue; }
      if (NOMS.autre.test(x) || !x) { if (!x && b.corps.length === 0) entete = false; continue; }
      entete = false;
    }
    b.corps.push(brute);
  }
  if (!trouves) return null;
  const premier = blocs[0]!;
  // Le message du haut n'a pas d'en-tête quand on colle un fil : il répond au précédent, donc vient de son destinataire.
  if (premier.corps.some((l) => l.trim())) premier.qui = blocs[1]?.a ?? blocs.slice(2).find((b) => b.qui !== blocs[1]!.qui)?.qui ?? "Moi";
  const l = blocs.map((b) => ({ qui: b.qui ?? "", texte: corpsUtile(b.corps) }));
  const t = assembler(l.reverse()); // le plus récent est en haut
  return t.interlocuteurs.length >= 2 ? t : null;
}

/* ---------- Entrée unique ---------- */

export function lireSource(brut: string): Source {
  const texte = brut.normalize("NFC").replace(/^\uFEFF/, "");
  const lignes = texte.split(/\r?\n/);
  const w = lireWhatsApp(lignes);
  if (w && w.interlocuteurs.length > 1) return { transcription: w, format: "WhatsApp" };
  const e = lireEmails(lignes);
  if (e) return { transcription: e, format: "e-mails" };
  return { transcription: lireTranscription(texte), format: "transcription" };
}

/* ---------- Fichiers ---------- */

const TAILLE_MAX = 20e6;
const trop = () => new Error("Fichier trop lourd.");

async function degonfler(o: Uint8Array): Promise<Uint8Array> {
  const flux = new Blob([o as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const morceaux: Uint8Array[] = [];
  let n = 0;
  for (const r = flux.getReader(); ;) {
    const { done, value } = await r.read();
    if (done) break;
    n += value.length;
    if (n > TAILLE_MAX) { await r.cancel(); throw trop(); } // un petit fichier peut se gonfler sans fin
    morceaux.push(value);
  }
  const s = new Uint8Array(n);
  let i = 0;
  for (const m of morceaux) { s.set(m, i); i += m.length; }
  return s;
}

/** Extrait un fichier d'une archive ZIP (un .docx en est une). null s'il n'y est pas. */
async function extraireZip(o: Uint8Array, nom: string): Promise<Uint8Array | null> {
  const v = new DataView(o.buffer, o.byteOffset, o.byteLength);
  let fin = -1;
  for (let i = o.length - 22; i >= Math.max(0, o.length - 65_557); i--) if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error("Ce fichier Word est illisible.");
  let p = v.getUint32(fin + 16, true);
  for (let k = v.getUint16(fin + 10, true); k > 0 && p + 46 <= o.length && v.getUint32(p, true) === 0x02014b50; k--) {
    const [methode, taille, ln, lx, lc, local] = [v.getUint16(p + 10, true), v.getUint32(p + 20, true), v.getUint16(p + 28, true), v.getUint16(p + 30, true), v.getUint16(p + 32, true), v.getUint32(p + 42, true)];
    if (new TextDecoder().decode(o.subarray(p + 46, p + 46 + ln)) === nom) {
      const debut = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const d = o.subarray(debut, debut + taille);
      if (methode === 0) return d;
      if (methode === 8) return degonfler(d);
      throw new Error("Compression inconnue dans ce fichier Word.");
    }
    p += 46 + ln + lx + lc;
  }
  return null;
}

const entites = (s: string) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi, (m, h: string, d: string, n: string) =>
  n ? { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[n.toLowerCase()]! : (() => { const c = parseInt(h ?? d, h ? 16 : 10); return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : m; })());

/** Texte d'un .docx, un paragraphe par ligne : le format des transcriptions Teams et Google Meet. */
export async function lireDocx(o: Uint8Array): Promise<string> {
  if (o.length > TAILLE_MAX) throw trop();
  const xml = await extraireZip(o, "word/document.xml");
  if (!xml) throw new Error("Ce fichier Word ne contient aucun texte.");
  return new TextDecoder().decode(xml).split(/<\/w:p>/).map((p) =>
    entites([...p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(tab|br|cr)\b[^>]*\/>/g)].map((m) => (m[2] ? (m[2] === "tab" ? "\t" : "\n") : m[1]!)).join(""))).join("\n").trim();
}

function octetsDe(s: string, encodage: string): Uint8Array {
  if (/base64/i.test(encodage)) { const b = atob(s.replace(/[^A-Za-z\d+/=]/g, "")); return Uint8Array.from(b, (c) => c.charCodeAt(0)); }
  if (/quoted-printable/i.test(encodage)) { const b = s.replace(/=\r?\n/g, "").replace(/=([\dA-F]{2})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16))); return Uint8Array.from(b, (c) => c.charCodeAt(0) & 255); }
  return Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
}
const decoder = (o: Uint8Array, jeu: string) => { try { return new TextDecoder(jeu || "utf-8").decode(o); } catch { return new TextDecoder().decode(o); } };
const enTeteMime = (s: string) => s.replace(/\?=\s+=\?/g, "?==?").replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi, (_, j: string, e: string, t: string) => decoder(octetsDe(e.toUpperCase() === "Q" ? t.replace(/_/g, " ") : t, e.toUpperCase() === "Q" ? "quoted-printable" : "base64"), j));

/** Un e-mail enregistré (.eml) : l'en-tête utile et la partie en texte brut. */
export function lireEml(o: Uint8Array): string {
  const brut = Array.from(o.subarray(0, 4e6), (c) => String.fromCharCode(c)).join("");
  const lire = (s: string): { champ: (n: string) => string; corps: string } => {
    const i = s.search(/\r?\n\r?\n/), tete = (i < 0 ? s : s.slice(0, i)).replace(/\r?\n[ \t]+/g, " ");
    return { champ: (n) => new RegExp(`^${n}:\\s*(.*)$`, "im").exec(tete)?.[1]?.trim() ?? "", corps: i < 0 ? "" : s.slice(i).replace(/^(?:\r?\n){1,2}/, "") };
  };
  const m = lire(brut);
  const chercher = (p: ReturnType<typeof lire>, profondeur = 0): string | null => {
    const type = p.champ("Content-Type");
    const limite = /boundary="?([^";]+)"?/i.exec(type)?.[1];
    if (/^multipart\//i.test(type) && limite && profondeur < 6) {
      for (const x of p.corps.split(`--${limite}`).slice(1)) { const r = x.startsWith("--") ? null : chercher(lire(x.replace(/^\r?\n/, "")), profondeur + 1); if (r) return r; }
      return null;
    }
    if (type && !/^text\/plain/i.test(type)) return null;
    return decoder(octetsDe(p.corps, p.champ("Content-Transfer-Encoding")), /charset="?([^";\s]+)/i.exec(type)?.[1] ?? "utf-8");
  };
  const texte = chercher(m);
  if (!texte) throw new Error("Cet e-mail ne contient pas de texte brut. Copiez-collez le fil depuis votre messagerie.");
  const champ = (n: string) => enTeteMime(m.champ(n));
  return `De : ${champ("From")}\nÀ : ${champ("To")}\nObjet : ${champ("Subject")}\n\n${texte}`;
}

/** Texte d'un fichier reçu, quel que soit son format. */
export async function lireOctets(nom: string, o: Uint8Array): Promise<string> {
  if (/\.docx$/i.test(nom)) return lireDocx(o);
  if (/\.eml$/i.test(nom)) return lireEml(o);
  if (o[0] === 0x50 && o[1] === 0x4b) throw new Error("Format non pris en charge. Attendu : .docx, .txt, .vtt, .srt ou .eml.");
  try { return new TextDecoder("utf-8", { fatal: true }).decode(o); } catch { return new TextDecoder("windows-1252").decode(o); }
}

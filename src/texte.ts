import type { Preuve, Role, Roles, Tour, Transcription } from "./types.ts";

/* ---------- Lecture d'une transcription ---------- */

const HEURE = String.raw`(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?`;
const NOM = String.raw`[\p{Lu}\d][\p{L}\d.'’\-]*(?: [\p{L}\d.'’\-]+){0,4}`;
const LIGNE = new RegExp(String.raw`^\s*(?:[\[(]?(${HEURE})[\])]?\s*[-–]?\s*)?(${NOM})\s*(?:[\[(](${HEURE})[\])]\s*)?:\s+(.*)$`, "u");
const VTT_VOIX = /^<v(?:\.[^\s>]+)?\s+([^>]+)>(.*?)(?:<\/v>)?$/u;
const VTT_TEMPS = new RegExp(String.raw`^(${HEURE})\s+-->\s+${HEURE}`);
/** Export de type « Nom   0:03 » sur une ligne, propos sur la suivante. */
const ENTETE = new RegExp(String.raw`^(${NOM})(?:\s{2,}|\t)(${HEURE})$`, "u");

function secondes(h: string | undefined): number | null {
  if (!h) return null;
  return h.replace(/[.,]\d+$/, "").split(":").reduce((s, p) => s * 60 + Number(p), 0);
}

export function lireTranscription(brut: string): Transcription {
  const lignes = brut.normalize("NFC").replace(/^\uFEFF/, "").split(/\r?\n/);
  const compte = new Map<string, number>();
  for (const l of lignes) {
    const nom = LIGNE.exec(l)?.[2];
    if (nom) compte.set(nom, (compte.get(nom) ?? 0) + 1);
  }
  const frequents = [...compte.values()].filter((n) => n > 1).length;
  // « Bon : voilà » n'est pas un interlocuteur : on exige deux prises de parole dès que deux noms reviennent.
  const estNom = (nom: string) => frequents < 2 || (compte.get(nom) ?? 0) > 1;

  const tours: Tour[] = [];
  let tempsVtt: number | null = null;
  const ajouter = (qui: string, temps: number | null, texte: string) => {
    tours.push({ n: tours.length + 1, temps, qui: qui.trim(), texte: texte.trim() });
  };
  for (const l of lignes) {
    const t = l.trim();
    if (!t || t === "WEBVTT" || /^\d+$/.test(t)) continue;
    const vttTemps = VTT_TEMPS.exec(t);
    if (vttTemps) { tempsVtt = secondes(vttTemps[1]); continue; }
    const voix = VTT_VOIX.exec(t);
    if (voix) {
      const dernier = tours.at(-1);
      if (dernier && dernier.qui === voix[1]!.trim()) dernier.texte += " " + voix[2]!.trim();
      else ajouter(voix[1]!, tempsVtt, voix[2]!);
      continue;
    }
    const entete = ENTETE.exec(t);
    if (entete) { ajouter(entete[1]!, secondes(entete[2]), ""); continue; }
    const m = LIGNE.exec(l);
    if (m && estNom(m[2]!)) { ajouter(m[2]!, secondes(m[1] ?? m[3]) ?? tempsVtt, m[4]!); continue; }
    const dernier = tours.at(-1);
    if (dernier) dernier.texte = (dernier.texte + " " + t).trim();
  }
  const utiles = tours.filter((t) => t.texte).map((t, i) => ({ ...t, n: i + 1 }));
  return { tours: utiles, interlocuteurs: [...new Set(utiles.map((t) => t.qui))] };
}

/** Français ou anglais, d'après les petits mots. Sert à annoncer les citations dans la bonne langue, et à prévenir quand les règles ne savent pas lire. */
export function langueDe(t: Transcription): "fr" | "en" {
  const mots = t.tours.map((x) => x.texte).join(" ").toLowerCase().match(/\p{L}+/gu) ?? [];
  const compte = (l: string) => { const s = new Set(l.split(" ")); return mots.filter((m) => s.has(m)).length; };
  return compte("the and you we to of is for it that with your our can") > compte("le la les de des et vous nous est pour que un une en votre") ? "en" : "fr";
}

const VENDEUR = /vend|commerc|fourniss|prestat|sales|account|closer/i;
const ACHETEUR = /achet|client|prospect|buyer|customer/i;

/** Proposition de rôles, corrigeable d'un geste : le premier à parler est supposé vendre. */
export function devinerRoles(t: Transcription): Roles {
  const roles: Roles = {};
  for (const nom of t.interlocuteurs) roles[nom] = VENDEUR.test(nom) ? "vendeur" : ACHETEUR.test(nom) ? "acheteur" : null;
  const pris = new Set(Object.values(roles));
  for (const nom of t.interlocuteurs) {
    if (roles[nom]) continue;
    const role: Role = pris.has("vendeur") ? "acheteur" : "vendeur";
    roles[nom] = role;
    pris.add(role);
  }
  return roles;
}

/* ---------- Recherche d'une citation, mot pour mot ---------- */

/**
 * Seules les différences de saisie sont neutralisées : forme des apostrophes, des guillemets, des tirets,
 * nature et nombre des espaces. Casse, accents, ponctuation et mots doivent être identiques.
 */
export function aplatir(source: string): { texte: string; origine: number[] } {
  let texte = "";
  const origine: number[] = [];
  let espace = true;
  for (let i = 0; i < source.length; i++) {
    const c = source[i]!;
    if (/\s/.test(c)) {
      if (!espace) { texte += " "; origine.push(i); }
      espace = true;
      continue;
    }
    espace = false;
    if (c === "…") { texte += "..."; origine.push(i, i, i); continue; }
    texte += /[’‘ʼ′]/.test(c) ? "'" : /[«»“”„]/.test(c) ? '"' : /[–—‑−]/.test(c) ? "-" : c;
    origine.push(i);
  }
  if (texte.endsWith(" ")) { texte = texte.slice(0, -1); origine.pop(); }
  return { texte, origine };
}

const LETTRE = /[\p{L}\p{N}]/u;

function occurrences(tour: Tour, citation: string): Preuve[] {
  const { texte, origine } = aplatir(tour.texte);
  const trouvees: Preuve[] = [];
  for (let i = texte.indexOf(citation); i >= 0; i = texte.indexOf(citation, i + 1)) {
    const f = i + citation.length;
    // Une citation ne commence ni ne finit au milieu d'un mot ou d'un nombre.
    const coupeDebut = i > 0 && LETTRE.test(texte[i - 1]!) && LETTRE.test(citation[0]!);
    const coupeFin = f < texte.length && LETTRE.test(texte[f]!) && LETTRE.test(citation.at(-1)!);
    if (coupeDebut || coupeFin) continue;
    const debut = origine[i]!;
    const fin = origine[f - 1]! + 1;
    trouvees.push({ tour: tour.n, debut, fin, texte: tour.texte.slice(debut, fin) });
  }
  return trouvees;
}

export type Recherche = { ok: true; preuve: Preuve } | { ok: false; code: "citation_absente" | "citation_introuvable" | "citation_vague" };

/** Cherche d'abord dans le tour annoncé ; ailleurs, l'occurrence doit être unique. */
export function chercherCitation(t: Transcription, brute: unknown, tourAnnonce?: number | null): Recherche {
  if (typeof brute !== "string") return { ok: false, code: "citation_absente" };
  const citation = aplatir(brute.normalize("NFC")).texte.replace(/^"\s*|\s*"$/g, "");
  if (!LETTRE.test(citation)) return { ok: false, code: "citation_absente" };
  const annonce = t.tours.find((x) => x.n === tourAnnonce);
  if (annonce) {
    const ici = occurrences(annonce, citation)[0];
    if (ici) return { ok: true, preuve: ici };
  }
  const partout = t.tours.flatMap((x) => occurrences(x, citation));
  if (partout.length === 0) return { ok: false, code: "citation_introuvable" };
  if (partout.length > 1) return { ok: false, code: "citation_vague" };
  return { ok: true, preuve: partout[0]! };
}

export const sansAccent = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

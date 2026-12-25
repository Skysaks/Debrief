import { sansAccent } from "./texte.ts";

/** Nombres écrits en chiffres ou en toutes lettres, dans un texte français ou anglais. */

const UNITES: Record<string, number> = {
  zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10,
  onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16,
  vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60,
  septante: 70, huitante: 80, octante: 80, nonante: 90,
  one: 1, two: 2, three: 3, four: 4, five: 5, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, eighteen: 18,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

const CHIFFRES = /(?<![\d.,])(\d{1,3}(?:[ \u00a0\u202f.]\d{3})+(?!\d)|\d+)(?:[.,](\d+))?(?:\s*(k€|k|m€|mille|thousand|millions?)(?![\p{L}\d]))?/giu;

export function nombresDans(texte: string): number[] {
  const trouves: number[] = [];
  // « 2,400 » : deux mille quatre cents en anglais. Trois décimales exactes sont trop rares en français pour l'emporter.
  const reste = texte.replace(/(?<![\d.,])\d{1,3}(?:,\d{3})+(?![\d,])/g, (n) => n.replaceAll(",", "")).replace(CHIFFRES, (_, entier: string, decimales?: string, echelle?: string) => {
    const base = Number(entier.replace(/\D/g, "") + (decimales ? "." + decimales : ""));
    const e = (echelle ?? "").toLowerCase();
    trouves.push(base * (e.startsWith("k") || e === "mille" || e === "thousand" ? 1e3 : e ? 1e6 : 1));
    return " | ";
  });

  let total = 0, courant = 0, actif = false, dernier = 0;
  const clore = () => { if (actif) trouves.push(total + courant); total = courant = dernier = 0; actif = false; };
  const mots = sansAccent(reste).split(/[\s\-‑]+/).flatMap((m) => m.split(/(?=[^\p{L}])|(?<=[^\p{L}])/u));
  for (const [i, m] of mots.entries()) {
    const u = UNITES[m];
    if (u === 20 && dernier === 4) { courant += 76; dernier = 80; }
    else if (u !== undefined) {
      // « deux trois » énonce deux nombres ; « vingt-deux » n'en fait qu'un.
      if (actif && dernier > 0 && dernier < 20 && !(dernier === 10 && u < 10)) clore();
      courant += u; dernier = u; actif = true;
    } else if (m === "cent" || m === "cents" || m === "hundred") {
      courant = courant % 1000 === 0 ? 100 : courant * 100; dernier = 100; actif = true;
    } else if (m === "mille" || m === "thousand") { total += (courant || 1) * 1e3; courant = 0; dernier = 1000; actif = true; }
    else if (/^millions?$/.test(m) && actif) { total += courant * 1e6; courant = 0; dernier = 1e6; }
    else if ((m === "et" || m === "and") && actif && UNITES[mots[i + 1] ?? ""] !== undefined) continue;
    else clore();
  }
  clore();
  return trouves;
}

export const contientNombre = (texte: string, n: number) => nombresDans(texte).some((x) => Math.abs(x - Math.abs(n)) < 1e-9);

/** Lit une saisie (« 48 000 », « 3,5 ») ; null si ce n'est pas un nombre seul. */
export function lireNombre(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const s = v.replace(/[\s\u00a0\u202f€%]/g, "").replace(",", ".");
  return /^[-−+]?\d+(\.\d+)?$/.test(s) ? Number(s.replace("−", "-")) : null;
}

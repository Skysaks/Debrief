import type { LigneCalculee } from "./calcul.ts";
import { nombresDans } from "./nombres.ts";
import type { Piste } from "./pistes.ts";
import { nombre, uniteLisible } from "./unites.ts";

/**
 * Rejouer un moment : la personne écrit ce qu'elle dirait aujourd'hui, l'outil vérifie la forme de sa phrase.
 * Des règles lisibles, pas un juge : une bonne phrase peut en rater une, et rien ne dit que l'autre aurait accepté.
 */
export interface Controle { ok: boolean | null; texte: string }

const CONDITION = /(?<![\p{L}])(?:si (?:vous|tu|on|nous|votre)|à condition|à une condition|en échange|en contrepartie|contre un|pourvu que|à partir du moment|sous réserve|if you|if we|provided|in exchange|in return|as long as)/iu;
const FAIBLES = ["malheureusement", "un petit effort", "un petit geste", "exceptionnellement", "normalement", "à peu près", "peut-être", "je vais voir", "éventuellement", "on doit pouvoir", "je suis désolé", "je suis désolée", "pour avancer", "pour vous faire plaisir", "unfortunately", "maybe", "i'm sorry", "just this once"];
const LONG = 45;

export function relire(texte: string, c: LigneCalculee): Controle[] {
  const t = texte.trim().replace(/’/g, "'"), l: Controle[] = [], mots = t.split(/\s+/).filter(Boolean).length;
  if (!t) return [];
  const m = CONDITION.exec(t), sens = typeof c.avant === "number" && typeof c.apres === "number" ? Math.sign(c.apres - c.avant) : 0;
  l.push(m ? { ok: true, texte: `Une condition est posée : « ${m[0].toLowerCase()} ».` } : { ok: false, texte: "Aucune condition. Commencez par « si vous… » ou « à condition que… »." });
  // La nouvelle valeur : le nombre du texte le plus proche de l'ancien trajet.
  if (sens !== 0) {
    const [de, a] = [c.avant as number, c.apres as number], plage = Math.abs(a - de), lus = nombresDans(t).filter((n) => Math.abs(n - (de + a) / 2) <= plage * 2.5);
    const n = lus.sort((p, q) => Math.abs(p - a) - Math.abs(q - a))[0], u = c.enjeu ? ` ${uniteLisible(c.enjeu.unite, 2)}` : "";
    if (n === undefined) l.push({ ok: null, texte: `Aucun chiffre proche de ${nombre(a)}${u} : dites jusqu'où vous iriez, ou assumez de ne rien donner.` });
    else {
      const donne = (n - de) * sens, avant = plage;
      l.push(donne <= 0 ? { ok: true, texte: `Vous restez à ${nombre(n)}${u} : rien n'est cédé.` } : donne < avant - 1e-9 ? { ok: true, texte: `Un geste plus petit : ${nombre(n)}${u} au lieu de ${nombre(a)}.` }
        : donne > avant + 1e-9 ? { ok: false, texte: `Vous cédez plus qu'à l'époque : ${nombre(n)}${u} au lieu de ${nombre(a)}.` } : { ok: null, texte: `Le même geste qu'à l'époque : ${nombre(n)}${u}. C'est la condition qui fait la différence.` });
    }
    // Le chiffre avant la condition : l'autre n'entend que le chiffre.
    if (m && n !== undefined) { const i = t.replace(/[\s\u202f\u00a0]/g, " ").search(new RegExp(nombre(n).replace(/[\s\u202f\u00a0]/g, " ?").replace(",", "[,.]"))); if (i >= 0) l.push(i > m.index ? { ok: true, texte: "La condition vient avant le chiffre." } : { ok: false, texte: "Le chiffre vient avant la condition : inversez, sinon il n'entendra que le chiffre." }); }
  }
  const mous = FAIBLES.filter((f) => t.toLowerCase().includes(f));
  l.push(mous.length ? { ok: false, texte: `Mot${mous.length > 1 ? "s" : ""} qui affaibli${mous.length > 1 ? "ssent" : "t"} : ${mous.map((f) => `« ${f} »`).join(", ")}.` } : { ok: true, texte: "Aucun mot qui s'excuse." });
  l.push(mots <= LONG ? { ok: true, texte: `Court : ${mots} mot${mots > 1 ? "s" : ""}.` } : { ok: false, texte: `${mots} mots. Au-delà d'une ou deux phrases, on se met à négocier contre soi-même.` });
  return l;
}

/** Une formulation possible : la condition d'abord, puis la moitié du geste. */
export function formuler(c: LigneCalculee, p: Piste): string {
  const u = c.enjeu ? `\u00a0${uniteLisible(c.enjeu.unite, 2)}` : "";
  if (typeof c.avant !== "number" || typeof c.apres !== "number") return `J'entends votre demande. Je peux la regarder à une condition : ${p.quoi}. Est-ce possible de votre côté ?`;
  const demi = (c.avant + c.apres) / 2, entier = Number.isInteger(c.avant) && Number.isInteger(c.apres);
  const v = entier ? (c.apres < c.avant ? Math.ceil(demi) : Math.floor(demi)) : Number(demi.toFixed(2));
  return `J'ai besoin d'une chose : ${p.quoi}. Dans ce cas, je peux aller à ${nombre(v === c.avant ? c.apres : v)}${u}. Est-ce possible de votre côté ?`;
}

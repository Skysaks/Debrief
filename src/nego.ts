import { analyser, positionDe, utilite, type Analyse } from "./calcul.ts";
import { contientNombre, lireNombre } from "./nombres.ts";
import { chercherCitation, sansAccent, type Recherche } from "./texte.ts";
import type {
  Enjeu, Famille, Ligne, Nego, Registre, Rejet, Role, Roles, Termes, Transcription, TypeCoup, Valeur,
} from "./types.ts";

/** Lecture et écriture du format commun « nego/1 » (MANDAT, PARETO, DÉBRIEF). */

type Objet = Record<string, unknown>;
const objet = (v: unknown): v is Objet => typeof v === "object" && v !== null && !Array.isArray(v);
export const estNego = (v: unknown): v is Objet => objet(v) && v["schema"] === "nego/1";

/** PARETO écrit ses séries d'offres dans `coups` sans citation : ce n'est pas un échange à analyser, mais un mandat. */
export const estJournal = (n: Nego) => n.coups.some((c) => typeof c.citation === "string" && c.citation.trim() !== "");

export function lireNego(v: unknown): { nego: Nego; avertissements: string[] } {
  if (!estNego(v)) throw new Error("Ce fichier n'est pas au format nego/1.");
  const n = { parties: [], enjeux: [], positions: {}, contreparties: [], coups: [], ...v } as unknown as Nego;
  if (![n.parties, n.enjeux, n.contreparties, n.coups].every(Array.isArray) || !objet(n.positions)) throw new Error("Fichier nego/1 mal formé.");
  if (n.devise !== "EUR") throw new Error(`Devise « ${n.devise} » non prise en charge : DÉBRIEF calcule en euros.`);
  const avertissements: string[] = [];
  for (const p of n.parties) if (p.role !== "vendeur" && p.role !== "acheteur") throw new Error(`Rôle inconnu pour la partie « ${p.id} ».`);
  for (const [id, p] of Object.entries(n.positions)) {
    p.poids ??= {}; p.utilites ??= {}; p.limites ??= {};
    const somme = Object.values(p.poids).reduce((s, x) => s + x, 0);
    if (Object.keys(p.poids).length && Math.abs(somme - 1) > 0.001) avertissements.push(`Les poids de « ${id} » font ${somme.toFixed(3)} au lieu de 1.`);
    if (!n.parties.some((x) => x.id === id)) avertissements.push(`La position « ${id} » ne correspond à aucune partie.`);
  }
  return { nego: n, avertissements };
}

const FAMILLE_PAR_MOT: [RegExp, Famille][] = [
  [/remise|rabais/, "remise"], [/paiement|reglement|acompte|echeance/, "paiement"], [/prix|tarif|montant|loyer/, "prix"], [/duree|engagement/, "duree"],
  [/volume|quantite|licence/, "volume"], [/delai|livraison|date/, "delai"], [/garantie/, "garantie"], [/exclusiv/, "exclusivite"],
  [/reference|temoignage|visibilite|logo/, "visibilite"], [/formation|support|service|installation|maintenance/, "service"],
];

/** Le format commun ne dit pas qui gagne à la hausse : on le lit dans les utilités, sinon dans la nature de l'enjeu. */
function sensDe(n: Nego, id: string, famille: Famille): Role | null {
  for (const role of ["vendeur", "acheteur"] as const) {
    const p = positionDe(n, role)?.utilites[id]?.filter(([x]) => lireNombre(x) !== null).sort((a, b) => Number(a[0]) - Number(b[0]));
    if (!p || p.length < 2 || p[0]![1] === p.at(-1)![1]) continue;
    const monte = p.at(-1)![1] > p[0]![1];
    return monte ? role : role === "vendeur" ? "acheteur" : "vendeur";
  }
  return famille === "prix" ? "vendeur" : famille === "remise" || famille === "paiement" ? "acheteur" : null;
}

/**
 * « Prix par licence » en « €/mois » : l'unité oublie la licence, et le coût serait faux d'un facteur 120.
 * On la rétablit, pour que le contrôle des unités réclame la quantité.
 */
function completerUnite(unite: string, libelle: string): string {
  const par = /\bpar (\p{L}+)/iu.exec(libelle)?.[1]?.toLowerCase();
  const [tete, ...reste] = unite.split("/").map((x) => x.trim());
  return par && /^(€|eur|euros?)$/i.test(tete!) && !reste.some((x) => sansAccent(x) === sansAccent(par)) ? [tete, par, ...reste].join("/") : unite;
}

export function enjeuxDe(n: Nego): Enjeu[] {
  return n.enjeux.map((e) => {
    const famille = FAMILLE_PAR_MOT.find(([re]) => re.test(sansAccent(`${e.id} ${e.libelle}`)))?.[1] ?? "autre";
    return {
      id: e.id, libelle: e.libelle || e.id, famille, type: e.type, unite: e.type === "nombre" ? completerUnite(e.unite ?? "", e.libelle ?? "") : "",
      hausseFavorise: e.type === "nombre" ? sensDe(n, e.id, famille) : null, depart: null, facteurs: [],
    };
  });
}

/** Rattache les enjeux extraits aux enjeux du mandat : même id, même libellé, ou seule correspondance de famille. */
export function rattacher(reg: Registre, n: Nego): void {
  const cibles = enjeuxDe(n);
  const pris = new Set<string>();
  for (const e of reg.enjeux) {
    const libres = cibles.filter((c) => !pris.has(c.id) && c.type === e.type);
    const memeFamille = libres.filter((c) => c.famille === e.famille && e.famille !== "autre");
    const cible = libres.find((c) => c.id === e.id) ?? libres.find((c) => sansAccent(c.libelle) === sansAccent(e.libelle))
      ?? (memeFamille.length === 1 && reg.enjeux.filter((x) => x.famille === e.famille).length === 1 ? memeFamille[0] : undefined);
    if (!cible) continue;
    pris.add(cible.id);
    if (reg.enjeux.some((x) => x !== e && x.id === cible.id)) continue;
    for (const l of reg.lignes) if (l.enjeu === e.id) l.enjeu = cible.id;
    e.id = cible.id;
    e.hausseFavorise ??= cible.hausseFavorise;
  }
}

/**
 * Journal d'une négociation menée par MANDAT. Avec une transcription déjà chargée, chaque citation y est cherchée.
 * MANDAT n'écrit pas de citation pour ses propres coups : le code la retrouve alors dans la transcription, au premier
 * message suivant de cette partie qui contient les valeurs annoncées. À défaut, la ligne est rejetée et signalée.
 * Sans elle, le journal fait foi : la transcription affichée est reconstituée à partir de ses citations.
 */
export function importerJournal(n: Nego, existante?: { t: Transcription; roles: Roles } | null): { t: Transcription; roles: Roles; registre: Registre } {
  const roleDe = new Map(n.parties.map((p) => [p.id, p.role]));
  const enjeux = enjeuxDe(n);
  const rejets: Rejet[] = [];
  const coups = [...n.coups].sort((a, b) => a.n - b.n);
  const valides = coups.filter((c) => {
    if (!roleDe.has(c.partie)) { rejets.push({ code: "forme_invalide", objet: `Coup ${c.n} · ${c.type}`, citation: c.citation ?? "", motif: `Partie « ${c.partie} » inconnue.` }); return false; }
    if (existante || c.citation?.trim()) return true;
    rejets.push({ code: "citation_absente", objet: `Coup ${c.n} · ${c.type}`, citation: "", motif: "Le journal ne donne pas la phrase. Collez la transcription de l'échange, puis ouvrez le journal." });
    return false;
  });
  const t: Transcription = existante?.t ?? {
    tours: valides.map((c, i) => ({ n: i + 1, temps: null, qui: c.partie, texte: c.citation.normalize("NFC").trim() })),
    interlocuteurs: [...new Set(valides.map((c) => c.partie))],
  };
  const roles: Roles = existante?.roles ?? Object.fromEntries(n.parties.map((p) => [p.id, p.role]));

  const lignes: Ligne[] = [];
  const table: Record<Role, Record<string, Valeur>> = { vendeur: {}, acheteur: {} };
  let proposees = rejets.length;
  let dernierTour = 0;
  let accord: Record<string, Valeur> | undefined;
  valides.forEach((c, i) => {
    const partie = roleDe.get(c.partie)!;
    const autre: Role = partie === "vendeur" ? "acheteur" : "vendeur";
    // « J'accepte » vaut adoption de la dernière position adverse : la concession est réelle même si le journal ne la nomme pas.
    const termes: Record<string, Valeur> = c.type === "acceptation" && !Object.keys(c.termes ?? {}).length ? { ...table[autre] } : { ...(c.termes ?? {}) };
    if (c.type === "acceptation") accord = { ...table[autre], ...termes };
    const bouges = Object.entries(termes).filter(([id, v]) => enjeux.some((e) => e.id === id) && !(id in table[partie] && table[partie][id] === v));
    const rupture = c.type === "retrait" && !Object.keys(c.termes ?? {}).length; // MANDAT quitte la table
    const entrees: [string | null, Valeur][] = rupture || c.type === "refus" || (c.type === "acceptation" && !bouges.length) || !bouges.length ? [[null, null]] : bouges;
    proposees += entrees.length;

    const r = c.citation?.trim() ? chercherCitation(t, c.citation, existante ? null : i + 1) : retrouver(t, roles, partie, bouges, dernierTour);
    const role = r.ok ? roles[t.tours[r.preuve.tour - 1]?.qui ?? ""] : null;
    if (!r.ok || role !== partie) {
      for (const _ of entrees) rejets.push({ code: r.ok ? "mauvais_interlocuteur" : r.code, objet: `Coup ${c.n} · ${c.type}`, citation: c.citation, motif: r.ok ? "La phrase n'est pas prononcée par cette partie." : c.citation?.trim() ? "Citation du journal introuvable dans la transcription chargée." : "Coup sans citation, et aucun message de cette partie ne contient ces valeurs." });
      for (const [id, v] of entrees) if (id) table[partie][id] = v;
      return;
    }
    dernierTour = Math.max(dernierTour, r.preuve.tour);
    for (const [id, v] of entrees) {
      const e = enjeux.find((x) => x.id === id) ?? null;
      const valeur: Valeur = e?.type === "choix" ? String(v) : lireNombre(v);
      const avant = id ? table[partie][id] ?? null : null;
      const type = rupture ? "refus" : typeDe(c.type, e, partie, avant, valeur, n);
      lignes.push({
        id: `C${c.n}${entrees.length > 1 ? `-${id}` : ""}`, partie, type, enjeu: id, mode: valeur === null ? "aucune" : "vaut", valeur,
        unite: e?.unite ?? "", preuve: r.preuve, preuveValeur: null, contre: [], ferme: true, implicite: c.type === "acceptation" && type === "concession",
        origine: "journal", alertes: [],
      });
      if (id) table[partie][id] = valeur;
    }
  });
  lierPaquets(lignes);
  return { t, roles, registre: { enjeux, lignes, rejets, proposees, ...(accord ? { accord } : {}) } };
}

/** Premier message suivant de la partie qui énonce toutes les valeurs du coup : la citation est alors ce message entier. */
function retrouver(t: Transcription, roles: Roles, partie: Role, termes: [string, Valeur][], apres: number): Recherche {
  const enonce = (texte: string, v: Valeur) => {
    const n = lireNombre(v);
    return n !== null ? contientNombre(texte, n) : sansAccent(texte).includes(sansAccent(String(v)));
  };
  const tour = termes.length ? t.tours.find((x) => x.n > apres && roles[x.qui] === partie && termes.every(([, v]) => enonce(x.texte, v))) : undefined;
  return tour ? { ok: true, preuve: { tour: tour.n, debut: 0, fin: tour.texte.length, texte: tour.texte } } : { ok: false, code: "citation_absente" };
}

/** Un coup à plusieurs termes peut céder sur l'un et demander sur l'autre : le sens est lu enjeu par enjeu. */
function typeDe(coup: TypeCoup, e: Enjeu | null, partie: Role, avant: Valeur, valeur: Valeur, n: Nego): Ligne["type"] {
  if (coup === "refus" || coup === "retrait") return coup;
  if (!e || avant === null) return coup === "acceptation" ? "engagement" : "offre";
  const courbe = positionDe(n, partie)?.utilites[e.id];
  let cede: number | null = null;
  if (typeof avant === "number" && typeof valeur === "number" && e.hausseFavorise) cede = (valeur - avant) * (e.hausseFavorise === partie ? -1 : 1);
  else if (courbe) { const a = utilite(courbe, avant), b = utilite(courbe, valeur); if (a !== null && b !== null) cede = a - b; }
  if (cede === null) return coup === "concession" || coup === "acceptation" ? "concession" : "offre";
  return cede > 0 ? "concession" : coup === "acceptation" ? "engagement" : "offre";
}

/** Dans un même coup, ce qui est demandé en face d'une concession devient une contrepartie dès que l'autre partie y vient. */
function lierPaquets(lignes: Ligne[]): void {
  const coup = (l: Ligne) => Number(/\d+/.exec(l.id));
  for (const c of lignes.filter((l) => l.type === "concession")) {
    for (const d of lignes.filter((l) => l.type === "offre" && coup(l) === coup(c) && l.partie === c.partie)) {
      const reponse = lignes.find((l) => l.partie !== c.partie && l.enjeu === d.enjeu && l.valeur === d.valeur && coup(l) > coup(c)
        && (l.type === "concession" || l.type === "engagement"));
      if (!reponse) continue;
      c.contre.push(reponse.id);
      for (const l of lignes) if (coup(l) === coup(reponse) && l.type === "concession" && !l.contre.includes(c.id)) l.contre.push(c.id);
    }
  }
}

const VERS_COUP: Record<Ligne["type"], TypeCoup> = {
  offre: "offre", concession: "concession", contrepartie: "concession", refus: "refus", engagement: "acceptation", retrait: "retrait",
};

/** Rien n'est inventé : sans mandat, `positions` reste vide, car poids et utilités ne se lisent pas dans une conversation. */
export function exporterNego(reg: Registre, t: Transcription, mandat?: Nego | null): Nego {
  const a: Analyse = analyser(reg, t, mandat);
  const id = (r: Role) => mandat?.parties.find((p) => p.role === r)?.id ?? r;
  const de = (l: Ligne): Termes => {
    const c = a.lignes.find((x) => x.ligne === l)!;
    return l.enjeu && c.apres !== null ? { [l.enjeu]: c.apres } : {};
  };
  const connus = new Set(mandat?.enjeux.map((e) => e.id));
  return {
    schema: "nego/1", devise: "EUR",
    parties: mandat?.parties ?? [{ id: "vendeur", role: "vendeur" }, { id: "acheteur", role: "acheteur" }],
    enjeux: [
      ...(mandat?.enjeux ?? []),
      ...reg.enjeux.filter((e) => !connus.has(e.id)).map((e) => {
        const vus = [...new Set(a.lignes.filter((c) => c.enjeu === e).flatMap((c) => [c.avant, c.apres]).filter((v): v is number | string => v !== null))];
        const nombres = vus.filter((v): v is number => typeof v === "number");
        return { id: e.id, libelle: e.libelle, type: e.type, unite: e.unite, domaine: e.type === "nombre" ? (nombres.length ? [Math.min(...nombres), Math.max(...nombres)] : []) : vus };
      }),
    ],
    positions: mandat?.positions ?? {},
    contreparties: [
      ...(mandat?.contreparties ?? []),
      ...a.lignes.filter((c) => c.compte && c.obtenu.length).map((c) => ({ si: de(c.ligne), alors: Object.assign({}, ...c.obtenu.map(de)) as Termes }))
        .filter((x) => Object.keys(x.si).length && Object.keys(x.alors).length),
    ],
    coups: reg.lignes.filter((l) => l.ferme).map((l, i) => ({ n: i + 1, partie: id(l.partie), type: VERS_COUP[l.type], termes: de(l), citation: l.preuve.texte })),
  };
}

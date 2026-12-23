import { contientNombre, lireNombre } from "./nombres.ts";
import { chercherCitation, sansAccent } from "./texte.ts";
import {
  FAMILLES, TYPES_LIGNE,
  type Enjeu, type Facteur, type Famille, type Ligne, type Mode, type Preuve, type Registre, type Rejet, type Role,
  type Roles, type Transcription, type TypeLigne, type Valeur,
} from "./types.ts";

/**
 * Le seul chemin entre une réponse de modèle et l'écran.
 * Règle 1 : pas de citation retrouvée mot pour mot → la ligne est rejetée et signalée.
 * Règle 2 : la citation doit avoir été prononcée par la partie à qui la ligne est attribuée.
 * Règle 3 : un nombre absent de la citation est effacé ; la ligne reste, sans valeur, donc non chiffrable.
 */

type Objet = Record<string, unknown>;
const objet = (v: unknown): v is Objet => typeof v === "object" && v !== null && !Array.isArray(v);
const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const chaine = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const role = (v: unknown): Role | null => (v === "vendeur" || v === "acheteur" ? v : null);

const MOTIFS = {
  citation_absente: "Aucune citation fournie.",
  citation_introuvable: "Cette phrase n'existe pas mot pour mot dans la transcription.",
  citation_vague: "Cette citation apparaît à plusieurs endroits : impossible de savoir lequel.",
} as const;

export function partieDe(p: Preuve, t: Transcription, roles: Roles): Role | null {
  return roles[t.tours.find((x) => x.n === p.tour)?.qui ?? ""] ?? null;
}

export function verifier(
  brut: unknown, t: Transcription, roles: Roles, origine: Ligne["origine"] = "modele",
): Registre {
  const rejets: Rejet[] = [];
  const racine = objet(brut) ? brut : {};
  const enjeux: Enjeu[] = [];

  for (const e of liste(racine["enjeux"])) {
    if (!objet(e)) continue;
    const id = chaine(e["id"]);
    if (!id || enjeux.some((x) => x.id === id)) continue;
    const libelle = chaine(e["libelle"]) || id;
    const facteurs: Facteur[] = [];
    for (const f of liste(e["facteurs"])) {
      if (!objet(f)) continue;
      const valeur = lireNombre(f["valeur"]);
      const nom = chaine(f["libelle"]) || "donnée de chiffrage";
      const r = chercherCitation(t, f["citation"]);
      if (valeur === null || !r.ok || !contientNombre(r.preuve.texte, valeur)) {
        rejets.push({
          code: "facteur_sans_preuve", objet: `${libelle} · ${nom}`, citation: chaine(f["citation"]),
          motif: r.ok || valeur === null ? "Le nombre annoncé ne figure pas dans la citation." : MOTIFS[r.code],
        });
        continue;
      }
      facteurs.push({ libelle: nom, valeur, unite: chaine(f["unite"]), preuve: r.preuve });
    }
    const famille = chaine(e["famille"]) as Famille;
    const type = e["type"] === "choix" ? "choix" : "nombre";
    const depart = e["depart"];
    enjeux.push({
      id, libelle, type, facteurs,
      famille: FAMILLES.includes(famille) ? famille : "autre",
      unite: chaine(e["unite"]),
      hausseFavorise: role(e["hausse_favorise"]),
      // Un point de départ chiffré doit venir d'une offre citée. Seul zéro (« aucune remise ») est admis sans preuve.
      depart: type === "choix" ? chaine(depart) || null : lireNombre(depart) === 0 ? 0 : null,
    });
  }

  const lignes: Ligne[] = [];
  const proposees = liste(racine["lignes"]);
  proposees.forEach((l, i) => {
    const nom = `Ligne ${i + 1}`;
    if (!objet(l)) { rejets.push({ code: "forme_invalide", objet: nom, citation: "", motif: "Ligne illisible." }); return; }
    const type = chaine(l["type"]) as TypeLigne;
    const partie = role(l["partie"]);
    const citation = chaine(l["citation"]);
    const enjeu = enjeux.find((x) => x.id === chaine(l["enjeu"])) ?? null;
    const intitule = `${type || nom}${enjeu ? ` · ${enjeu.libelle}` : ""}`;
    const rejeter = (code: Rejet["code"], motif: string) => rejets.push({ code, objet: intitule, citation, motif });

    if (!TYPES_LIGNE.includes(type) || !partie) { rejeter("forme_invalide", "Type de ligne ou partie inconnus."); return; }
    const r = chercherCitation(t, l["citation"], lireNombre(l["tour"]));
    if (!r.ok) { rejeter(r.code, MOTIFS[r.code]); return; }
    const auteur = partieDe(r.preuve, t, roles);
    if (auteur !== partie) {
      rejeter("mauvais_interlocuteur", `Ligne attribuée côté ${partie}, mais la phrase est prononcée ${auteur ? `côté ${auteur}` : "par une personne sans rôle"}.`);
      return;
    }
    if (lignes.some((x) => x.type === type && x.enjeu === (enjeu?.id ?? null) && x.preuve.tour === r.preuve.tour && x.preuve.debut < r.preuve.fin && r.preuve.debut < x.preuve.fin)) {
      rejeter("doublon", "Cette ligne répète une ligne déjà retenue."); return;
    }

    const alertes: string[] = [];
    const cv = chaine(l["citation_valeur"]);
    let preuveValeur: Preuve | null = null;
    if (cv) {
      const rv = chercherCitation(t, cv);
      if (rv.ok) preuveValeur = rv.preuve;
      else alertes.push("La seconde citation, censée porter la valeur, est introuvable.");
    }

    let mode = (["vaut", "varie", "varie_pct"].includes(chaine(l["mode"])) ? l["mode"] : "aucune") as Mode;
    let valeur: Valeur = null;
    if (mode !== "aucune") {
      if (enjeu?.type === "choix") { valeur = chaine(l["valeur"]) || null; mode = "vaut"; }
      else {
        const n = lireNombre(l["valeur"]);
        const source = [r.preuve.texte, preuveValeur?.texte ?? ""];
        if (n !== null && source.some((s) => contientNombre(s, n))) valeur = n;
        else if (n !== null) alertes.push(`Le nombre ${n} ne figure pas dans la citation : valeur effacée.`);
      }
      if (valeur === null) mode = "aucune";
    }

    lignes.push({
      id: chaine(l["id"]) || `L${i + 1}`, partie, type, enjeu: enjeu?.id ?? null, mode, valeur,
      unite: chaine(l["unite"]) || enjeu?.unite || "", preuve: r.preuve, preuveValeur,
      contre: liste(l["contre"]).filter((x): x is string => typeof x === "string"),
      ferme: l["ferme"] !== false, implicite: l["implicite"] === true, origine, alertes,
    });
  });

  // Identifiants uniques, puis liens : une contrepartie vient toujours d'une ligne vérifiée de l'autre partie.
  const vus = new Set<string>();
  for (const l of lignes) { while (vus.has(l.id)) l.id += "b"; vus.add(l.id); }
  for (const l of lignes) {
    const valides = l.contre.filter((id) => estContrepartiePossible(l, lignes.find((x) => x.id === id)));
    if (valides.length < l.contre.length) l.alertes.push("Contrepartie annoncée mais non prouvée : lien retiré.");
    l.contre = [...new Set(valides)];
  }
  trier(lignes);
  return { enjeux, lignes, rejets, proposees: proposees.length };
}

export const estContrepartiePossible = (l: Ligne, autre: Ligne | undefined): autre is Ligne =>
  !!autre && autre.partie !== l.partie && ["contrepartie", "concession", "engagement"].includes(autre.type);

export function trier(lignes: Ligne[]): void {
  lignes.sort((a, b) => a.preuve.tour - b.preuve.tour || a.preuve.debut - b.preuve.debut);
}

/** Extrait l'objet JSON d'une réponse, y compris entourée de texte ou d'un bloc de code. */
export function lireReponse(texte: string): unknown {
  const sansPensee = texte.replace(/<think>[\s\S]*?<\/think>/g, "");
  const debut = sansPensee.indexOf("{");
  const fin = sansPensee.lastIndexOf("}");
  if (debut < 0 || fin <= debut) throw new Error("Aucun objet JSON dans cette réponse.");
  try {
    return JSON.parse(sansPensee.slice(debut, fin + 1));
  } catch {
    throw new Error("Le JSON de cette réponse est incomplet ou mal formé. Redemandez la réponse au modèle.");
  }
}

export const memeLibelle = (a: string, b: string) => sansAccent(a) === sansAccent(b);

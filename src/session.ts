import { lireAppreciations, lireNoms, type Appreciations } from "./grille.ts";
import type { Nego, Preuve, Registre, Roles, Transcription, Valeur } from "./types.ts";

/** Une analyse enregistrée par l'utilisateur, avec ses corrections. À la réouverture, chaque citation est revérifiée. */
export interface Session {
  schema: "debrief/1";
  titre: string;
  /** Jour de la négociation, AAAA-MM-JJ. Absent des fichiers antérieurs à la 1.2. */
  date?: string;
  transcription: Transcription;
  roles: Roles;
  registre: Registre;
  mandat: Nego | null;
  /** Termes de l'accord signé, saisis ou corrigés à la main. Absent des fichiers de la version 1.0. */
  accord?: Record<string, Valeur>;
  /** Relecture : notes changées à la main (clé « vendeur:questions »), critères et mots ajoutés, phrases réécrites par ligne. Depuis la 1.5. */
  relecture?: Relecture;
}
export interface Relecture { notes: Appreciations; criteres: string[]; mots: string[]; reprises: Record<string, string> }
export const RELECTURE_VIDE = (): Relecture => ({ notes: {}, criteres: [], mots: [], reprises: {} });
/** Les notes d'un côté, sans son préfixe. */
export const notesDe = (r: Relecture | undefined, role: string): Appreciations => Object.fromEntries(Object.entries(r?.notes ?? {}).filter(([k]) => k.startsWith(`${role}:`)).map(([k, v]) => [k.slice(role.length + 1), v]));
function lireRelecture(v: unknown): Relecture {
  const o = (typeof v === "object" && v !== null ? v : {}) as Record<string, unknown>, rep = typeof o["reprises"] === "object" && o["reprises"] !== null ? Object.entries(o["reprises"]) : [];
  return { notes: lireAppreciations(o["notes"]), criteres: lireNoms(o["criteres"]), mots: lireNoms(o["mots"]), reprises: Object.fromEntries(rep.slice(0, 200).filter((x): x is [string, string] => x[0] !== "__proto__" && typeof x[1] === "string").map(([k, t]) => [k, t.slice(0, 1000)])) };
}

export const estSession = (v: unknown): v is Session =>
  typeof v === "object" && v !== null && (v as { schema?: unknown }).schema === "debrief/1";

export function rouvrir(s: Session): Session {
  if (!Array.isArray(s.transcription?.tours) || !Array.isArray(s.registre?.lignes) || !Array.isArray(s.registre?.enjeux)) throw new Error("Fichier d'analyse abîmé.");
  const exacte = (p: Preuve | null) => !p || s.transcription.tours[p.tour - 1]?.texte.slice(p.debut, p.fin) === p.texte;
  const rejets = [...(s.registre.rejets ?? [])];
  const lignes = s.registre.lignes.filter((l) => {
    const ok = !!l.preuve?.texte && exacte(l.preuve) && exacte(l.preuveValeur) && s.roles[s.transcription.tours[l.preuve.tour - 1]!.qui] === l.partie;
    if (!ok) rejets.push({ code: "citation_introuvable", objet: l.type, citation: l.preuve?.texte ?? "", motif: "La citation ne correspond plus à la transcription enregistrée." });
    return ok;
  });
  const enjeux = s.registre.enjeux.map((e) => ({ ...e, facteurs: e.facteurs.filter((f) => exacte(f.preuve)) }));
  if (typeof s.titre !== "string") s.titre = "Négociation";
  if (s.date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(String(s.date))) delete s.date;
  if (s.relecture !== undefined) s.relecture = lireRelecture(s.relecture);
  return { ...s, registre: { ...s.registre, enjeux, lignes, rejets } };
}

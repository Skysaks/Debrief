import { lireTranscription } from "./texte.ts";
import type { Bilan } from "./calcul.ts";
import type { Role, Roles, Transcription, TypeLigne } from "./types.ts";

/** Un cas de référence : transcription fictive, registre de référence, totaux posés sans passer par le code. */
export interface Cas {
  id: string;
  titre: string;
  resume: string;
  /** « test » a servi à juger les premières règles, puis au réglage des suivantes. « temoin » a été écrit avant elles, sans leur servir. */
  lot: "reglage" | "test" | "temoin";
  piege: string | null;
  roles: Roles;
  transcription: string[];
  extraction: { enjeux: unknown[]; lignes: unknown[] };
  /** Lectures défendables, décidées avant tout essai : ni comptées justes, ni comptées fausses. */
  toleres: { tour: number; partie: Role; type: TypeLigne; raison: string; ambigu?: boolean }[];
  attendu: { calcul: string } & Record<Role, Pick<Bilan, "total" | "sansContrepartie" | "concessions" | "libres" | "nonChiffrables" | "ambigues">>;
}

export const transcriptionDuCas = (c: Cas): Transcription => lireTranscription(c.transcription.join("\n"));

/** Vocabulaire partagé par tout le projet. */

export type Role = "vendeur" | "acheteur";
export const ROLES: readonly Role[] = ["vendeur", "acheteur"];

export const TYPES_LIGNE = ["offre", "concession", "contrepartie", "refus", "engagement", "retrait"] as const;
export type TypeLigne = (typeof TYPES_LIGNE)[number];

export const FAMILLES = [
  "prix", "remise", "paiement", "duree", "volume", "delai", "service", "garantie", "exclusivite", "visibilite", "autre",
] as const;
export type Famille = (typeof FAMILLES)[number];

/** « vaut » : valeur absolue. « varie » : écart (−2 000). « varie_pct » : écart en % de la position précédente. */
export type Mode = "vaut" | "varie" | "varie_pct" | "aucune";
export type Valeur = number | string | null;

export interface Tour {
  n: number;
  /** Secondes depuis le début, si la transcription est horodatée. */
  temps: number | null;
  qui: string;
  texte: string;
}

export interface Transcription {
  tours: Tour[];
  interlocuteurs: string[];
}

/** Un interlocuteur sans rôle est ignoré : ses propos ne peuvent porter aucune ligne. */
export type Roles = Record<string, Role | null>;

export interface Preuve {
  tour: number;
  debut: number;
  fin: number;
  /** Toujours découpée dans la transcription, jamais recopiée depuis la réponse du modèle. */
  texte: string;
}

export interface Facteur {
  libelle: string;
  valeur: number;
  unite: string;
  /** null quand la donnée a été saisie à la main. */
  preuve: Preuve | null;
}

export interface Enjeu {
  id: string;
  libelle: string;
  famille: Famille;
  type: "nombre" | "choix";
  unite: string;
  hausseFavorise: Role | null;
  depart: Valeur;
  facteurs: Facteur[];
}

export interface Ligne {
  id: string;
  partie: Role;
  type: TypeLigne;
  enjeu: string | null;
  mode: Mode;
  valeur: Valeur;
  unite: string;
  preuve: Preuve;
  preuveValeur: Preuve | null;
  /** Lignes de l'autre partie obtenues en échange. */
  contre: string[];
  ferme: boolean;
  implicite: boolean;
  origine: "modele" | "regles" | "manuel" | "journal" | "reference";
  alertes: string[];
  /** Position de départ saisie à la main, quand la transcription ne la donne pas. */
  avantSaisi?: number | null;
  /** Vrai dès qu'un humain a modifié la ligne : la valeur n'a alors plus à figurer dans la citation. */
  corrigee?: boolean;
}

export interface Rejet {
  code:
    | "citation_absente" | "citation_introuvable" | "citation_vague" | "mauvais_interlocuteur"
    | "forme_invalide" | "doublon" | "facteur_sans_preuve";
  objet: string;
  citation: string;
  motif: string;
}

export interface Registre {
  enjeux: Enjeu[];
  lignes: Ligne[];
  rejets: Rejet[];
  /** Nombre de lignes proposées avant contrôle : dénominateur du taux de rejet. */
  proposees: number;
  /** Termes signés, quand le journal les donne en toutes lettres. Une conversation, elle, se lit ligne à ligne. */
  accord?: Record<string, Valeur>;
}

/* ---------- Format commun MANDAT / PARETO / DÉBRIEF. Ne pas modifier seul. ---------- */

export type TypeCoup = "offre" | "concession" | "acceptation" | "refus" | "retrait";
export type Termes = Record<string, number | string>;

/** Valeur exacte, ou plage à bornes incluses. */
export type Condition = number | string | { min?: number | null; max?: number | null };
export type Conditions = Record<string, Condition>;

export interface NegoPosition {
  source: "declare" | "estime";
  poids: Record<string, number>;
  utilites: Record<string, [number | string, number][]>;
  limites: Record<string, { min: number | null; max: number | null }>;
  reserve: number;
}

export interface Nego {
  schema: "nego/1";
  devise: string;
  parties: { id: string; role: Role }[];
  enjeux: { id: string; libelle: string; type: "nombre" | "choix"; unite: string; domaine: (number | string)[] }[];
  positions: Record<string, NegoPosition>;
  /** Si je cède tout « si », j'exige tout « alors ». La règle s'impose à la partie qui détient le mandat. */
  contreparties: { si: Conditions; alors: Conditions }[];
  coups: { n: number; partie: string; type: TypeCoup; termes: Termes; citation: string }[];
}

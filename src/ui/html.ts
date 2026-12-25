import { traduireDocument, traduireNom, traduireTableau } from "./langue.ts";

/** Tout ce qui vient d'une transcription, d'un modèle ou d'un fichier passe par `e` avant d'entrer dans la page. */
export const e = (v: unknown): string =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Paroles rapportées : jamais traduites, et annoncées dans leur langue par une synthèse vocale. */
export const dit = (v: unknown, langue: string): string => `<span translate="no" lang="${langue}">${e(v)}</span>`;

export const horloge = (s: number) =>
  `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ""}${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export const $ = <T extends Element = HTMLElement>(sel: string): T => document.querySelector<T>(sel)!;

export const options = (choix: [string, string][], actif: string) =>
  choix.map(([v, l]) => `<option value="${e(v)}"${v === actif ? " selected" : ""}>${e(l)}</option>`).join("");

export async function copier(texte: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(texte); return true; } catch { /* page ouverte en local ou permission refusée */ }
  const z = document.createElement("textarea");
  z.value = texte;
  z.style.cssText = "position:fixed;opacity:0";
  (document.querySelector("dialog[open]") ?? document.body).append(z);
  z.select();
  const ok = document.execCommand("copy");
  z.remove();
  return ok;
}

declare global {
  /** Un hébergeur qui bloque les téléchargements ordinaires peut fournir le sien. */
  interface Window { enregistrerHote?: (nom: string, contenu: string) => Promise<void> }
}

export async function enregistrer(fichier: string, brut: string, type: string): Promise<void> {
  const nom = traduireNom(fichier), contenu = type === "text/html" ? traduireDocument(brut) : type === "text/csv" ? traduireTableau(brut) : brut;
  if (window.enregistrerHote) return window.enregistrerHote(nom, contenu);
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  Object.assign(document.createElement("a"), { href: url, download: nom }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

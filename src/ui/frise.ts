import { valeurLisible, type Analyse, type LigneCalculee } from "../calcul.ts";
import { ROLES, type Role, type Transcription } from "../types.ts";
import { euros } from "../unites.ts";
import { echelleTexte } from "./affichage.ts";
import { e, horloge } from "./html.ts";

/**
 * L'escalier : on part de la position d'ouverture et chaque concession creuse une marche.
 * La hauteur d'une strate est son coût ; un retrait la réduit. Au bord droit, la pile entière est le total cédé.
 */

interface Strate { c: LigneCalculee; montants: number[] }

function empiler(a: Analyse, camp: Role, n: number): Strate[] {
  const strates: Strate[] = [];
  const fil = a.lignes.filter((c) => c.ligne.partie === camp && c.ligne.ferme && c.cout !== null && (c.compte || (c.ligne.type === "retrait" && c.cout < 0)));
  for (let tour = 1; tour <= n; tour++) {
    for (const s of strates) s.montants[tour] = s.montants[tour - 1] ?? 0;
    for (const c of fil.filter((x) => x.ligne.preuve.tour === tour)) {
      if (c.compte) { strates.push({ c, montants: Object.assign([], { [tour]: c.cout! }) }); continue; }
      let reste = -c.cout!;
      for (const s of [...strates].reverse()) {
        if (s.c.ligne.enjeu !== c.ligne.enjeu || reste <= 0) continue;
        const pris = Math.min(reste, s.montants[tour] ?? 0);
        s.montants[tour] = (s.montants[tour] ?? 0) - pris;
        reste -= pris;
      }
    }
  }
  return strates;
}

const GLYPHES: Record<string, string> = {
  offre: `<circle r="4" fill="var(--fond)" stroke="var(--doux)" stroke-width="1.5"/>`,
  concession: `<circle r="6.5"/><path class="moitie" d="M0-6.5A6.5 6.5 0 0 1 0 6.5Z"/>`,
  contrepartie: `<path d="M0-6.5 6.5 0 0 6.5-6.5 0Z" fill="var(--encre)"/>`,
  refus: `<path d="M-4-4 4 4M4-4-4 4" stroke="var(--encre)" stroke-width="2" stroke-linecap="round"/>`,
  engagement: `<path d="M-5 0-1.5 3.5 5-3.5" fill="none" stroke="var(--encre)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  retrait: `<path d="M0-6 6 4H-6Z" fill="var(--encre)"/>`,
};

export function glyphe(type: string, classe = ""): string {
  return `<g class="glyphe ${type} ${classe}">${GLYPHES[type]}</g>`;
}
const classeDe = (c: LigneCalculee) => (c.ligne.type !== "concession" ? "" : !c.ligne.ferme ? "ambigu" : !c.compte ? "nulle" : c.libre ? "libre" : "echange");

export function dessinerFrise(a: Analyse, t: Transcription, camp: Role, largeur: number): string {
  const n = t.tours.length;
  if (!n || largeur < 100) return "";
  const k = echelleTexte(); // les étiquettes suivent la taille du texte choisie, leur place aussi
  const etroit = largeur / k < 560;
  const marge = (etroit ? 100 : 190) * k;
  const droite = largeur - marge;
  const x = (tour: number) => 10 + ((tour - 0.5) / n) * (droite - 10);
  const strates = empiler(a, camp, n);
  const hautPile = 26 * k, hauteur = strates.length ? (etroit ? 190 : 240) : 0;
  const cumul = (tour: number, k: number) => strates.slice(0, k).reduce((s, z) => s + (z.montants[tour] ?? 0), 0);
  const max = Math.max(1, ...Array.from({ length: n }, (_, i) => cumul(i + 1, strates.length)));
  const y = (v: number) => hautPile + (v / max) * hauteur;

  const formes = strates.map((s, i0) => {
    const debut = s.c.ligne.preuve.tour;
    let haut = `M${x(debut).toFixed(1)} ${y(cumul(debut, i0)).toFixed(1)}`, bas = "";
    for (let i = debut; i <= n; i++) {
      const fin = (i === n ? droite : x(i + 1)).toFixed(1);
      haut += `V${y(cumul(i, i0)).toFixed(1)}H${fin}`;
      bas = `V${y(cumul(i, i0 + 1)).toFixed(1)}H${x(i).toFixed(1)}` + bas;
    }
    return `<path class="strate ${s.c.libre ? "libre" : "echange"}" data-aller="${e(s.c.ligne.id)}" d="${haut}${bas}Z"><title>${e(`${s.c.enjeu?.libelle ?? ""}, tour ${debut} : ${euros(s.c.cout!)}${s.c.libre ? " sans contrepartie" : " en échange"}`)}</title></path>`;
  }).join("");

  // Étiquettes au bord droit, repoussées vers le bas si elles se touchent.
  let plancher = hautPile - 4;
  const etiquettes = strates.map((s, rang) => {
    const reste = s.montants[n] ?? 0;
    if (reste <= 0) return "";
    const h = y(reste) - hautPile, milieu = y(cumul(n, rang)) + h / 2, double = h >= 34 * k && !etroit;
    const pos = Math.max(plancher + (double ? 16 : 12) * k, milieu + (double ? -2 : 5) * k);
    plancher = pos + (double ? 20 : 5) * k;
    const nom = s.c.enjeu?.libelle ?? "";
    return `<text x="${droite + 12}" y="${pos}" class="montant ${s.c.libre ? "libre" : ""}">${e(euros(reste))}</text>`
      + (double ? `<text x="${droite + 12}" y="${pos + 17 * k}" class="nom">${e(nom.length > 24 ? nom.slice(0, 23) + "…" : nom)}</text>` : "");
  }).join("");

  const basPile = hautPile + hauteur;
  const pistes = ROLES.map((r, i) => {
    const ligneY = basPile + ((hauteur ? 44 : 18) + i * 50) * k;
    const reperes = a.lignes.filter((c) => c.ligne.partie === r);
    const parTour = new Map<number, number>();
    return `<text x="0" y="${ligneY - 15 * k}" class="nom">${r === "vendeur" ? "Vendeur" : "Acheteur"}</text><line x1="0" x2="${droite}" y1="${ligneY}" y2="${ligneY}" class="fil"/>`
      + reperes.map((c) => {
        const rang = parTour.get(c.ligne.preuve.tour) ?? 0;
        parTour.set(c.ligne.preuve.tour, rang + 1);
        const texte = `${c.ligne.type}${c.ligne.ferme ? "" : " ambiguë"}, tour ${c.ligne.preuve.tour}${c.enjeu ? `, ${c.enjeu.libelle}` : ""}${c.apres !== null ? `, ${valeurLisible(c.apres, c.enjeu)}` : ""}`;
        return `<g class="repere" data-aller="${e(c.ligne.id)}" transform="translate(${(x(c.ligne.preuve.tour) + rang * 13).toFixed(1)} ${ligneY})"><title>${e(texte)}</title><rect x="-11" y="-20" width="22" height="40" fill="transparent"/>${glyphe(c.ligne.type, classeDe(c))}</g>`;
      }).join("");
  }).join("");

  const total = basPile + ((hauteur ? 44 : 18) + 84) * k;
  const fin = t.tours.at(-1)!;
  const borne = (i: number, temps: number | null) => (temps === null ? `tour ${i}` : horloge(temps));
  return `<svg width="${largeur}" height="${total}" viewBox="0 0 ${largeur} ${total}" role="img" aria-label="${e(`Frise de la négociation, côté ${camp} : ${strates.length ? `${strates.length} concession${strates.length > 1 ? "s" : ""} chiffrée${strates.length > 1 ? "s" : ""}, empilée${strates.length > 1 ? "s" : ""} dans l'ordre` : "aucune concession chiffrée"}. Le détail est dans le tableau qui suit.`)}">
    <defs><pattern id="hachures" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--echange)"/><rect width="2" height="7" fill="var(--fond)" opacity=".55"/></pattern></defs>
    ${hauteur ? `<text x="0" y="${14 * k}" class="nom">Position d'ouverture${etroit ? "" : `, côté ${camp}`}</text><line x1="0" x2="${droite}" y1="${hautPile}" y2="${hautPile}" class="ouverture"/>${formes}${etiquettes}` : ""}
    ${pistes}
    <text x="0" y="${total - 4}" class="nom">${borne(1, t.tours[0]!.temps)}</text><text x="${droite}" y="${total - 4}" class="nom" text-anchor="end">${borne(n, fin.temps)}</text>
  </svg>`;
}

/** La même chose que la frise, en tableau : tout ce qu'elle montre, dans l'ordre, avec un lien vers chaque ligne du registre. */
export function tableauFrise(a: Analyse): string {
  const nom = (c: LigneCalculee) => `${c.ligne.type.charAt(0).toUpperCase()}${c.ligne.type.slice(1)}${c.ligne.ferme ? "" : " ambiguë"}`;
  return `<div class="defile" role="region" aria-label="Frise en tableau" tabindex="0"><table><thead><tr><th scope="col">Tour</th><th scope="col">Qui</th><th scope="col">Mouvement</th><th scope="col">Enjeu</th><th scope="col">Coût</th></tr></thead><tbody>${a.lignes.map((c) =>
    `<tr><td>${c.ligne.preuve.tour}</td><td>${c.ligne.partie === "vendeur" ? "Vendeur" : "Acheteur"}</td><td><button class="lien" data-aller="${e(c.ligne.id)}">${nom(c)}</button></td><td>${e(c.enjeu?.libelle ?? "—")}${c.apres !== null ? ` : ${e(valeurLisible(c.apres, c.enjeu))}` : ""}</td><td>${c.ligne.type !== "concession" ? "" : c.cout === null ? "Non chiffrable" : `${euros(c.cout)}${c.libre ? ", sans contrepartie" : c.compte ? ", en échange" : ""}`}</td></tr>`).join("")}</tbody></table></div>`;
}

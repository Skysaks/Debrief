import { valeurLisible, type Analyse, type LigneCalculee } from "../calcul.ts";
import { ROLES, type Role, type Transcription } from "../types.ts";
import { euros } from "../unites.ts";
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
  concession: `<circle r="6.5"/>`,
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
  const etroit = largeur < 560;
  const marge = etroit ? 100 : 190;
  const droite = largeur - marge;
  const x = (tour: number) => 10 + ((tour - 0.5) / n) * (droite - 10);
  const strates = empiler(a, camp, n);
  const hautPile = 26, hauteur = strates.length ? (etroit ? 190 : 240) : 0;
  const cumul = (tour: number, k: number) => strates.slice(0, k).reduce((s, z) => s + (z.montants[tour] ?? 0), 0);
  const max = Math.max(1, ...Array.from({ length: n }, (_, i) => cumul(i + 1, strates.length)));
  const y = (v: number) => hautPile + (v / max) * hauteur;

  const formes = strates.map((s, k) => {
    const debut = s.c.ligne.preuve.tour;
    let haut = `M${x(debut).toFixed(1)} ${y(cumul(debut, k)).toFixed(1)}`, bas = "";
    for (let i = debut; i <= n; i++) {
      const fin = (i === n ? droite : x(i + 1)).toFixed(1);
      haut += `V${y(cumul(i, k)).toFixed(1)}H${fin}`;
      bas = `V${y(cumul(i, k + 1)).toFixed(1)}H${x(i).toFixed(1)}` + bas;
    }
    return `<path class="strate ${s.c.libre ? "libre" : "echange"}" data-aller="${e(s.c.ligne.id)}" d="${haut}${bas}Z"><title>${e(`${s.c.enjeu?.libelle ?? ""}, tour ${debut} : ${euros(s.c.cout!)}${s.c.libre ? " sans contrepartie" : " en échange"}`)}</title></path>`;
  }).join("");

  // Étiquettes au bord droit, repoussées vers le bas si elles se touchent.
  let plancher = hautPile - 4;
  const etiquettes = strates.map((s, k) => {
    const reste = s.montants[n] ?? 0;
    if (reste <= 0) return "";
    const h = y(reste) - hautPile, milieu = y(cumul(n, k)) + h / 2, double = h >= 34 && !etroit;
    const pos = Math.max(plancher + (double ? 16 : 12), milieu + (double ? -2 : 5));
    plancher = pos + (double ? 20 : 5);
    const nom = s.c.enjeu?.libelle ?? "";
    return `<text x="${droite + 12}" y="${pos}" class="montant ${s.c.libre ? "libre" : ""}">${e(euros(reste))}</text>`
      + (double ? `<text x="${droite + 12}" y="${pos + 17}" class="nom">${e(nom.length > 24 ? nom.slice(0, 23) + "…" : nom)}</text>` : "");
  }).join("");

  const basPile = hautPile + hauteur;
  const pistes = ROLES.map((r, i) => {
    const ligneY = basPile + (hauteur ? 44 : 18) + i * 50;
    const reperes = a.lignes.filter((c) => c.ligne.partie === r);
    const parTour = new Map<number, number>();
    return `<text x="0" y="${ligneY - 15}" class="nom">${r === "vendeur" ? "Vendeur" : "Acheteur"}</text><line x1="0" x2="${droite}" y1="${ligneY}" y2="${ligneY}" class="fil"/>`
      + reperes.map((c) => {
        const rang = parTour.get(c.ligne.preuve.tour) ?? 0;
        parTour.set(c.ligne.preuve.tour, rang + 1);
        const texte = `${c.ligne.type}${c.ligne.ferme ? "" : " ambiguë"}, tour ${c.ligne.preuve.tour}${c.enjeu ? `, ${c.enjeu.libelle}` : ""}${c.apres !== null ? `, ${valeurLisible(c.apres, c.enjeu)}` : ""}`;
        return `<g class="repere" role="button" tabindex="0" data-aller="${e(c.ligne.id)}" aria-label="${e(texte)}" transform="translate(${(x(c.ligne.preuve.tour) + rang * 13).toFixed(1)} ${ligneY})"><title>${e(texte)}</title><rect x="-11" y="-20" width="22" height="40" fill="transparent"/>${glyphe(c.ligne.type, classeDe(c))}</g>`;
      }).join("");
  }).join("");

  const total = basPile + (hauteur ? 44 : 18) + 50 + 34;
  const fin = t.tours.at(-1)!;
  const borne = (i: number, temps: number | null) => (temps === null ? `tour ${i}` : horloge(temps));
  return `<svg width="${largeur}" height="${total}" viewBox="0 0 ${largeur} ${total}" role="group" aria-label="Frise de la négociation, côté ${camp}">
    ${hauteur ? `<text x="0" y="14" class="nom">Position d'ouverture, côté ${camp}</text><line x1="0" x2="${droite}" y1="${hautPile}" y2="${hautPile}" class="ouverture"/>${formes}${etiquettes}` : ""}
    ${pistes}
    <text x="0" y="${total - 4}" class="nom">${borne(1, t.tours[0]!.temps)}</text><text x="${droite}" y="${total - 4}" class="nom" text-anchor="end">${borne(n, fin.temps)}</text>
  </svg>`;
}

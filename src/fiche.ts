import type { Analyse } from "./calcul.ts";
import { NOTES, retenue, type Appreciations, type Critere } from "./grille.ts";
import { habitudes, TITRES } from "./habitudes.ts";
import { proposerPiste, RESERVE } from "./pistes.ts";
import type { Nego, Role, Transcription } from "./types.ts";
import { euros } from "./unites.ts";

const x = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Fiche de progression à imprimer : pour soi, ou pour un point à deux. Autonome, sans script. */
export function pageProgression(o: { titre: string; date: string; verdict: string; a: Analyse; t: Transcription; mandat: Nego | null; role: Role; grille?: { criteres: Critere[]; notes: Appreciations }; reprises?: Record<string, string> }): string {
  const { a, t, role } = o, h = habitudes(a, role, t), dites = new Set<string>();
  const cite = (n: number) => t.tours[n - 1]?.texte ?? "";
  const bloc = (l: typeof h, titre: string) => (l.length ? `<h2>${titre}</h2>${l.map((k) => `<section class="${k.bon ? "bon" : ""}"><h3>${x(TITRES[k.code])}</h3><p>${x(k.constat)}</p>${k.tours.slice(0, 3).map((n) => { const c = a.lignes.find((q) => q.ligne.preuve.tour === n && q.ligne.partie === role); return `<blockquote><small>Tour ${n}</small> «\u00a0${x(c?.ligne.preuve.texte ?? cite(n))}\u00a0»</blockquote>`; }).join("")}<p class="essai"><b>${k.bon ? "" : "À essayer. "}</b>${x(k.essayer)}</p></section>`).join("")}` : "");
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Fiche de progression : ${x(o.titre)}</title><style>
:root{color-scheme:light}*{box-sizing:border-box}body{margin:0 auto;max-width:800px;padding:clamp(20px,5vw,56px);background:#fff;color:#111114;font:16px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,"Segoe UI",Roboto,sans-serif;font-variant-numeric:tabular-nums}
h1{font-size:34px;line-height:1.08;letter-spacing:-.03em;font-weight:640;margin:.2em 0 .5em;max-width:20ch;text-wrap:balance}h2{font-size:20px;letter-spacing:-.015em;margin:36px 0 12px}h3{font-size:16px;margin:0 0 2px}p{margin:0 0 8px}small,.g{color:#65656c}
section{border-top:2px solid #e3371c;padding:12px 0 14px;break-inside:avoid}section.bon{border-color:#111114}blockquote{margin:6px 0;padding-left:14px;border-left:2px solid #e2e2e6}.essai{background:#f4f4f5;border-radius:10px;padding:10px 12px;margin-top:10px}
table{width:100%;border-collapse:collapse}td{border-top:1px solid #e2e2e6;padding:9px 12px 9px 0;vertical-align:top}td:last-child{text-align:right;white-space:nowrap;padding-right:0}.lignes div{border-bottom:1px solid #c9c9cf;height:34px}ul{padding-left:20px;margin:0}li{margin:6px 0}@media print{body{padding:0;font-size:13px}@page{margin:14mm}}</style></head><body>
<p class="g">${x(o.titre)}, ${x(o.date)}. Côté ${role}.</p><h1>${x(o.verdict)}</h1>
${bloc(h.filter((k) => k.bon), "Ce qui a marché")}${bloc(h.filter((k) => !k.bon), "Ce qui peut changer")}
${a.moments[role].length ? `<h2>Les moments qui ont coûté le plus</h2><ul>${a.moments[role].map((c) => `<li><b>${euros(c.net!)}</b>, tour ${c.ligne.preuve.tour}, ${x(c.enjeu!.libelle.toLowerCase())}. ${x(proposerPiste(c, a, o.mandat, dites).texte)}${o.reprises?.[c.ligne.id] ? `<br>Aujourd'hui, je dirais : <b>${x(o.reprises[c.ligne.id])}</b>` : ""}</li>`).join("")}</ul><p class="g"><small>${RESERVE}</small></p>` : ""}
${o.grille ? `<h2>Grille de relecture</h2><table>${o.grille.criteres.map((c) => { const n = retenue(c, o.grille!.notes), mot = o.grille!.notes[c.id]?.mot; return `<tr><td>${x(c.nom)}<br><small>${x(c.constat)}${mot ? ` ${x(mot)}` : ""}</small></td><td><b>${n === null ? "Non noté" : NOTES[n]}</b></td></tr>`; }).join("")}</table>` : ""}
<h2>Une seule chose à changer la prochaine fois</h2><div class="lignes"><div></div><div></div></div>
<p class="g" style="margin-top:28px"><small>Constats comptés dans la transcription, chacun avec sa citation. Ils décrivent un échange, pas une personne, et ne remplacent pas une évaluation. Le coût part de la position d'ouverture : ce n'est pas une perte de marge.</small></p>
</body></html>
`;
}

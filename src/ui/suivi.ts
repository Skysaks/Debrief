import c01 from "../../donnees/cas/01-licences.json" with { type: "json" };
import c02 from "../../donnees/cas/02-agencement.json" with { type: "json" };
import c03 from "../../donnees/cas/03-transport.json" with { type: "json" };
import c04 from "../../donnees/cas/04-formation.json" with { type: "json" };
import c05 from "../../donnees/cas/05-site-web.json" with { type: "json" };
import c06 from "../../donnees/cas/06-traiteur.json" with { type: "json" };
import c07 from "../../donnees/cas/07-machine.json" with { type: "json" };
import c10 from "../../donnees/cas/10-demenagement.json" with { type: "json" };
import { transcriptionDuCas, type Cas } from "../cas.ts";
import { estNego, importerJournal, lireNego } from "../nego.ts";
import { estSession, rouvrir, type Session } from "../session.ts";
import { cumuler, resumer, suiviCsv, type Resume } from "../suivi.ts";
import { TITRES } from "../habitudes.ts";
import { ROLES, type Famille, type Role } from "../types.ts";
import { euros } from "../unites.ts";
import { verifier } from "../verifier.ts";
import { installerAide } from "./affichage.ts";
import { installerLangue } from "./langue.ts";
import { installerPalette } from "./palette.ts";
import anglais from "../langues/en.json" with { type: "json" };
import { $, e, enregistrer, options } from "./html.ts";

installerLangue(anglais);
const FAMILLES: Record<Famille, string> = { prix: "Prix", remise: "Remise", paiement: "Paiement", duree: "Durée", volume: "Volume", delai: "Délai", service: "Service offert", garantie: "Garantie", exclusivite: "Exclusivité", visibilite: "Référence, visibilité", autre: "Autre" };

const exemples = (): Session[] => ([c01, c02, c03, c04, c05, c06, c07, c10] as unknown as Cas[]).map((c): Session => {
  const t = transcriptionDuCas(c);
  return { schema: "debrief/1", titre: c.titre, transcription: t, roles: c.roles, registre: verifier(c.extraction, t, c.roles, "reference"), mandat: null };
});
let sessions = exemples();
let fictif = true;
let camp: Role = "vendeur";
let qui = "";

const pluriel = (n: number, mot: string) => `${n}\u00a0${mot}${n > 1 ? "s" : ""}`;
let minuterie = 0;
function annoncer(t: string): void { const z = $("#annonce"); z.textContent = t; z.classList.add("on"); clearTimeout(minuterie); minuterie = window.setTimeout(() => z.classList.remove("on"), 6000); }

const tous = (): Resume[] => sessions.map((s, i) => resumer(s, camp, String(i))).sort((a, b) => b.date.localeCompare(a.date) || (b.total ?? 0) - (a.total ?? 0));
const visibles = (l: Resume[]) => (qui ? l.filter((r) => r.qui.includes(qui)) : l);

function titre(b: ReturnType<typeof cumuler>): string {
  if (!b.concessions) return `Rien n'a été cédé côté ${camp}.`;
  if (!b.total) return `${pluriel(b.concessions, "concession")}, aucune n'est chiffrable.`;
  const part = Math.round((100 * b.sans) / b.total);
  return part === 0 ? `${euros(b.total)} cédés, tous échangés.` : `${euros(b.total)} cédés, dont ${part}\u00a0% sans rien en retour.`;
}

function afficher(): void {
  const actif = document.activeElement?.id;
  const complets = tous();
  const noms = [...new Set(complets.flatMap((r) => r.qui))].sort((a, b) => a.localeCompare(b, "fr"));
  if (!noms.includes(qui)) qui = "";
  const l = visibles(complets), b = cumuler(l);
  $("#camp").innerHTML = ROLES.map((r) => `<button id="camp-${r}" data-camp="${r}" aria-pressed="${camp === r}">${r === "vendeur" ? "Vendeur" : "Acheteur"}</button>`).join("");
  $("#qui").innerHTML = options([["", "Tout le monde"], ...noms.map((n) => [n, n] as [string, string])], qui);
  $("#qui").hidden = noms.length < 2;
  $("#provenance").textContent = fictif ? `${pluriel(l.length, "négociation")} fictives, pour l'exemple.` : `${pluriel(l.length, "négociation")}.`;
  $("#titre").textContent = titre(b);
  const faits: [string, string][] = [
    ["Sans contrepartie", `${b.libres} sur ${pluriel(b.concessions, "concession")}`],
    ["Entièrement chiffrées", `${b.completes} sur ${pluriel(b.nb, "négociation")}`],
    ...(b.nonChiffrables ? [["Hors total", `${pluriel(b.nonChiffrables, "concession")} non chiffrable${b.nonChiffrables > 1 ? "s" : ""}`] as [string, string]] : []),
    ...(b.nb ? [["Cédé en moyenne", euros(Math.round(b.total / b.nb))] as [string, string]] : []),
  ];
  $("#faits").innerHTML = faits.map(([t, d]) => `<div><dt>${e(t)}</dt><dd>${e(d)}</dd></div>`).join("");
  const max = Math.max(1, ...l.map((r) => r.total ?? 0));
  $("#lignes").innerHTML = l.map((r) => {
    const sans = r.sans ?? 0, ech = (r.total ?? 0) - sans;
    const detail = [r.date ? new Date(`${r.date}T12:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "", r.qui.join(", ")].filter(Boolean).join(", ");
    const barre = r.total ? `<div class="barre-cout" role="img" aria-label="${e(euros(sans))} sans contrepartie, ${e(euros(ech))} échangés">${sans > 0 ? `<i class="libre" style="width:${(100 * sans) / max}%"></i>` : ""}${ech > 0 ? `<i class="echange" style="width:${(100 * ech) / max}%"></i>` : ""}</div>` : `<div class="barre-cout"><small>${r.concessions ? "Rien de chiffrable" : "Aucune concession"}</small></div>`;
    return `<article class="ligne-nego" aria-label="${e(r.titre)}"><div><h3>${e(r.titre)}</h3><small>${e(detail)}</small></div>${barre}<div class="somme">${r.total ? euros(r.total) : ""}<small>${r.accord ? `signé ${Math.round(r.accord.signe)}${r.accord.possible ? `, possible ${Math.round(r.accord.possible)}` : ""}` : r.concessions ? `${r.libres} sur ${r.concessions} sans retour` : ""}</small></div><button data-oter="${r.cle}" aria-label="Retirer ${e(r.titre)}">✕</button></article>`;
  }).join("") || `<p class="aide">Ouvrez des analyses enregistrées depuis DÉBRIEF.</p>`;
  $("#habitudes").innerHTML = b.frequents.map((h) => `<div class="constat"><b>${e(TITRES[h.code])}</b><span>${h.nb} sur ${b.nb}</span></div>`).join("") || `<p class="aide">Rien ne revient.</p>`;
  $("#familles").innerHTML = b.familles.map((f) => `<div class="constat"><b>${FAMILLES[f.famille]}</b><span>${f.net ? euros(f.net) : "Non chiffré"}</span><small>${pluriel(f.nb, "concession")}, ${f.libres ? `${f.libres} sans contrepartie` : "toutes échangées"}</small></div>`).join("") || `<p class="aide">Aucune concession.</p>`;
  $("#methode").innerHTML = b.methode.map((m) => `<div class="constat"><b>${e(m.nom)}</b><span>${m.reussis} sur ${m.notes}</span><div class="barre-note" role="img" aria-label="${m.reussis} réussis, ${m.partiels} en partie, ${m.atravailler} à travailler"><i class="ok" style="flex:${m.reussis}"></i><i class="moitie" style="flex:${m.partiels}"></i><i class="non" style="flex:${m.atravailler}"></i></div></div>`).join("") || `<p class="aide">Aucune grille à rassembler.</p>`;
  if (actif) document.getElementById(actif)?.focus({ preventScroll: true });
}

async function ouvrir(l: FileList | File[]): Promise<void> {
  const erreurs: string[] = [], neuves: Session[] = [];
  for (const f of l) {
    try {
      if (f.size > 8e6) throw new Error("fichier trop lourd");
      let v: unknown;
      try { v = JSON.parse(await f.text()); } catch { throw new Error("fichier illisible"); }
      if (estSession(v)) neuves.push(rouvrir(v));
      else if (estNego(v)) {
        const { nego } = lireNego(v), { t, roles, registre } = importerJournal(nego, null);
        neuves.push({ schema: "debrief/1", titre: f.name.replace(/(-echange)?(\.nego)?\.json$/i, ""), transcription: t, roles, registre, mandat: Object.keys(nego.positions).length ? nego : null });
      } else throw new Error("ce n'est pas une analyse DÉBRIEF");
    } catch (x) { erreurs.push(`${f.name} : ${(x as Error).message}`); }
  }
  if (neuves.length) { sessions = fictif ? neuves : [...sessions, ...neuves]; fictif = false; }
  const z = $("#erreur");
  z.hidden = !erreurs.length;
  z.textContent = erreurs.join(". ");
  afficher();
  if (neuves.length) annoncer(`${pluriel(neuves.length, "analyse")} ouverte${neuves.length > 1 ? "s" : ""}.`);
}

document.addEventListener("click", (ev) => {
  const d = (ev.target as Element).closest<HTMLElement>("button")?.dataset;
  if (d?.["camp"]) { camp = d["camp"] as Role; afficher(); }
  else if (d?.["oter"] !== undefined) { const [retiree] = sessions.splice(Number(d["oter"]), 1); afficher(); $("#titre").focus({ preventScroll: true }); annoncer(`${retiree!.titre} : retirée du suivi. Le fichier n'a pas changé.`); }
});
$("#qui").addEventListener("change", (ev) => { qui = (ev.target as HTMLSelectElement).value; afficher(); });
const champ = $<HTMLInputElement>("#fichiers");
$("#ouvrir").addEventListener("click", () => champ.click());
champ.addEventListener("change", () => { const l = [...champ.files ?? []]; champ.value = ""; if (l.length) void ouvrir(l); });
document.addEventListener("dragover", (ev) => ev.preventDefault());
document.addEventListener("drop", (ev) => { ev.preventDefault(); if (ev.dataTransfer?.files.length) void ouvrir(ev.dataTransfer.files); });
$("#csv").addEventListener("click", () => void enregistrer("suivi-negociations.csv", suiviCsv(visibles(tous())), "text/csv").catch(() => annoncer("Enregistrement annulé.")));
$("#imprimer").addEventListener("click", () => print());
if (location.protocol === "file:") $<HTMLAnchorElement>("#retour").href = "debrief.html";
afficher();
installerAide({
  etapes: [
    ["Enregistrez vos analyses", "Dans DÉBRIEF, onglet « Suite »."],
    ["Ouvrez-les ensemble", "Ici, d'un seul coup : choisissez plusieurs fichiers ou déposez-les sur la page."],
    ["Regardez ce qui revient", "Les habitudes à corriger et les sujets sur lesquels vous cédez le plus."],
  ],
  mots: {
    contrepartie: "Ce que l'autre donne en échange de votre concession. Sans elle, vous avez cédé pour rien.",
    "non chiffrable": "Il manque une donnée pour calculer un coût en euros. Ces concessions restent hors du total.",
    signé: "Quand un mandat accompagne l'analyse : la valeur de l'accord pour vous, de 0 à 100. « Possible » est le meilleur accord que le mandat permettait.",
  },
});
installerPalette(() => [
  { nom: "Ouvrir des analyses", mots: "fichiers importer", faire: () => champ.click() }, { nom: "Tableau Excel", mots: "csv exporter", faire: () => $("#csv").click() }, { nom: "Imprimer", mots: "pdf", faire: () => print() },
  { nom: `Voir le côté ${camp === "vendeur" ? "acheteur" : "vendeur"}`, faire: () => { camp = camp === "vendeur" ? "acheteur" : "vendeur"; afficher(); } },
  ...[...new Set(tous().flatMap((r) => r.qui))].map((n) => ({ nom: `Seulement ${n}`, groupe: "Personne", faire: () => { qui = n; afficher(); } })), ...(qui ? [{ nom: "Tout le monde", groupe: "Personne", faire: () => { qui = ""; afficher(); } }] : []),
  { nom: "Analyser un échange", groupe: "Aller à", faire: () => $("#retour").click() },
]);

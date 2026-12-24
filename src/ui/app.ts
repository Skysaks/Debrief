import journalExemple from "../../donnees/nego/journal-mandat.json" with { type: "json" };
import mandatLicences from "../../donnees/nego/mandat-licences.json" with { type: "json" };
import mandatExemple from "../../donnees/nego/mandat-pareto.json" with { type: "json" };
import casLicences from "../../donnees/cas/01-licences.json" with { type: "json" };
import casTransport from "../../donnees/cas/03-transport.json" with { type: "json" };
import casTraiteur from "../../donnees/cas/06-traiteur.json" with { type: "json" };
import { anonymiser, demasquer, type Anonymisation } from "../anonymiser.ts";
import { autopsier, type Autopsie, type Terme } from "../autopsie.ts";
import { analyser, positionDe, valeurLisible, type Analyse, type LigneCalculee } from "../calcul.ts";
import { transcriptionDuCas, type Cas } from "../cas.ts";
import { ecrireCompteRendu, resumerAccord, type Langue } from "../compte-rendu.ts";
import { registreCsv } from "../csv.ts";
import { pageProgression } from "../fiche.ts";
import { remettre, reprendre } from "../passage.ts";
import { enjeuxSuivants, tableauSuivant } from "../suite.ts";
import { lireOctets, lireSource as lireTexte, type Format } from "../formats.ts";
import { enMarkdown } from "../markdown.ts";
import { reperer } from "../reperage.ts";
import { estJournal, estNego, exporterNego, importerJournal, lireNego, rattacher } from "../nego.ts";
import { lireNombre, nombresDans } from "../nombres.ts";
import { interroger, MODELE, modelesInstalles } from "../ollama.ts";
import { proposerPiste, RESERVE } from "../pistes.ts";
import { construirePrompt } from "../prompt.ts";
import { estSession, rouvrir, type Session } from "../session.ts";
import { devinerRoles } from "../texte.ts";
import { ROLES, TYPES_LIGNE, type Enjeu, type Ligne, type Nego, type Preuve, type Registre, type Role, type Roles, type Transcription, type TypeLigne, type Valeur } from "../types.ts";
import { euros, nombre, uniteLisible } from "../unites.ts";
import { estContrepartiePossible, lireReponse, trier, verifier } from "../verifier.ts";
import { dessinerFrise, glyphe } from "./frise.ts";
import { $, copier, e, enregistrer, horloge, options } from "./html.ts";

/* ---------- État ---------- */

interface Etat { titre: string; date: string; provenance: string; t: Transcription; roles: Roles; registre: Registre; mandat: Nego | null; exemple: string | null; accord?: Record<string, Valeur> }

const EXEMPLES = [
  { nom: "Licences", cas: casLicences as unknown as Cas, mandat: mandatLicences as unknown },
  { nom: "Traiteur", cas: casTraiteur as unknown as Cas },
  { nom: "Transport", cas: casTransport as unknown as Cas },
];
const FICTIF = "Exemple fictif. Registre de référence, pas une extraction par modèle.";

let etat: Etat = depuisCas(EXEMPLES[0]!);
let camp: Role = "vendeur";
let langue: Langue = "fr";
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
let analyse: Analyse;
let historique: string[] = [];
let rejetsOuverts = false;

function depuisCas({ cas: c, mandat: m }: { cas: Cas; mandat?: unknown }): Etat {
  const t = transcriptionDuCas(c);
  const registre = verifier(c.extraction, t, c.roles, "reference");
  const mandat = m ? lireNego(structuredClone(m)).nego : null;
  if (mandat) rattacher(registre, mandat);
  return { titre: c.titre, date: "", provenance: mandat ? `${FICTIF} Mandat du vendeur fictif lui aussi.` : FICTIF, t, roles: c.roles, registre, mandat, exemple: c.id };
}

function ouvrir(nouveau: Etat): void {
  etat = nouveau;
  historique = [];
  rejetsOuverts = nouveau.registre.rejets.length > 0;
  if (!etat.registre.lignes.some((l) => l.partie === camp && l.type === "concession") && etat.registre.lignes.some((l) => l.type === "concession")) camp = camp === "vendeur" ? "acheteur" : "vendeur";
  afficher();
  window.scrollTo({ top: 0 });
}

/** Toute correction passe par ici : mémorisée, puis tout est recalculé. */
function corriger(f: (r: Registre) => void): void {
  historique.push(JSON.stringify(etat.registre));
  if (historique.length > 60) historique.shift();
  f(etat.registre);
  trier(etat.registre.lignes);
  afficher();
}

function annuler(): void {
  const avant = historique.pop();
  if (!avant) return;
  etat.registre = JSON.parse(avant) as Registre;
  afficher();
}

let minuterie = 0;
function annoncer(texte: string): void {
  const z = $("#annonce");
  z.textContent = texte;
  z.classList.add("on");
  clearTimeout(minuterie);
  minuterie = window.setTimeout(() => z.classList.remove("on"), 2600);
}

/* ---------- Affichage ---------- */

const pluriel = (n: number, mot: string) => `${n}\u00a0${mot}${n > 1 ? "s" : ""}`;

function afficher(): void {
  const actif = document.activeElement?.id;
  analyse = analyser(etat.registre, etat.t, etat.mandat);
  $("#exemples").innerHTML = EXEMPLES.map((x) => `<button data-exemple="${x.cas.id}" aria-pressed="${etat.exemple === x.cas.id}">${x.nom}</button>`).join("");
  $("#camp").innerHTML = ROLES.map((r) => `<button data-camp="${r}" aria-pressed="${camp === r}">${r === "vendeur" ? "Vendeur" : "Acheteur"}</button>`).join("");
  $("#provenance").textContent = `${etat.titre}. ${etat.provenance}`;
  $("#titre").textContent = verdict();
  $("#faits").innerHTML = faits();
  tracer();
  afficherMoments();
  afficherAutopsie();
  afficherControle();
  $("#registre").innerHTML = analyse.lignes.map(entree).join("") || `<p class="vide">Le registre est vide. Touchez + en face d'une réplique pour créer la première ligne.</p>`;
  $("#enjeux").innerHTML = etat.registre.enjeux.map(blocEnjeu).join("") + `<button data-enjeu-ajouter>Ajouter un enjeu</button>`;
  $("#transcription").innerHTML = etat.t.tours.map(replique).join("");
  $<HTMLButtonElement>("#annuler").hidden = historique.length === 0;
  const m = etat.mandat;
  $("#ajouter-mandat").textContent = m ? "Retirer le mandat" : "Ajouter un mandat PARETO";
  $("#etat-mandat").innerHTML = m
    ? `Mandat chargé : ${e(m.enjeux.map((x) => x.libelle).join(", "))}. Les coûts s'affichent aussi en points, et l'accord signé est comparé à ceux qui étaient possibles.`
    : `Avec un mandat préparé dans PARETO, l'outil cherche si un meilleur accord existait. ${etat.exemple === "06-traiteur" ? `<button class="discret" data-mandat-exemple>Essayer avec un mandat d'exemple</button>` : ""}`;
  $<HTMLInputElement>("#nom").value = etat.titre;
  $<HTMLInputElement>("#date").value = etat.date;
  afficherCompteRendu();
  if (actif) document.getElementById(actif)?.focus({ preventScroll: true });
}

function afficherCompteRendu(): void {
  $("#langue").innerHTML = ([["fr", "Français"], ["en", "English"]] as [Langue, string][]).map(([l, n]) => `<button data-langue="${l}" aria-pressed="${l === langue}">${n}</button>`).join("");
  $("#aide-cr").textContent = `Ce qui s'est dit, sans aucun coût ni commentaire. ${langue === "en" ? "Les noms des enjeux et les citations restent dans la langue de l'échange. " : ""}Relisez avant d'envoyer.`;
  const z = $<HTMLTextAreaElement>("#compte-rendu");
  z.value = ecrireCompteRendu(resumerAccord(analyse, etat.t, { ...etat.registre.accord, ...etat.accord }, langue), langue);
  relierMessagerie();
}
const relierMessagerie = () => { $<HTMLAnchorElement>("#mail-cr").href = `mailto:?subject=${encodeURIComponent(etat.titre)}&body=${encodeURIComponent($<HTMLTextAreaElement>("#compte-rendu").value)}`; };

function verdict(): string {
  const b = analyse.bilans[camp];
  if (!etat.registre.lignes.length) return "Rien au registre pour l'instant.";
  if (b.concessions === 0) return b.ambigues ? `Rien de ferme n'a été cédé côté ${camp}.` : `Aucune concession côté ${camp}.`;
  if (b.total === null) return `${pluriel(b.concessions, "concession")}, ${b.concessions > 1 ? "aucune n'est chiffrable" : "non chiffrable"} en l'état.`;
  if (b.sansContrepartie === 0) return b.libres ? `${euros(b.total)} cédés en échange, le reste n'est pas chiffrable.` : `${euros(b.total)} cédés, tous échangés.`;
  if (b.sansContrepartie === b.total) return `${euros(b.total)} cédés, sans rien en retour.`;
  return `${euros(b.total)} cédés, dont ${euros(b.sansContrepartie!)} sans rien en retour.`;
}

function faits(): string {
  const b = analyse.bilans[camp], r = analyse.rythmes[camp];
  const l: [string, string][] = [];
  if (b.concessions) l.push(["Sans contrepartie", `${b.libres} sur ${pluriel(b.concessions, "concession")}${b.part !== null && b.total ? `, ${Math.round(b.part * 100)}\u00a0% du montant chiffré` : ""}`]);
  if (b.nonChiffrables) l.push(["Non chiffrable", `${pluriel(b.nonChiffrables, "concession")}, hors total`]);
  if (b.ambigues) l.push(["Ambigu", `${pluriel(b.ambigues, "concession")}, hors total`]);
  if (r.premierTour) l.push(["Première concession", `Tour ${r.premierTour} sur ${etat.t.tours.length}`]);
  if (r.toursEntre) l.push(["Vitesse", `Une tous les ${nombre(Math.round(r.toursEntre * 10) / 10)} tours${r.secondesEntre ? `, soit ${Math.round(r.secondesEntre)}\u00a0s` : ""}`]);
  for (const s of r.series) l.push([`Taille, ${s.enjeu.libelle.toLowerCase()}`, `${s.tailles.map(nombre).join(", puis ")}\u00a0${uniteLisible(s.enjeu.unite.split("/")[0]!, 2)}${s.tailles.length > 2 || s.tendance !== "constantes" ? `, ${s.tendance}` : ""}`]);
  if (r.suite > 1) l.push(["D'affilée", `${r.suite} concessions sans que l'autre bouge`]);
  if (b.points !== null) l.push([positionDe(etat.mandat, camp)?.source === "estime" ? "Selon le mandat, estimation" : "Selon le mandat", `${nombre(Math.round(b.points * 10) / 10)} points d'utilité cédés`]);
  return l.map(([t, d]) => `<div><dt>${e(t)}</dt><dd>${e(d)}</dd></div>`).join("");
}

function tracer(): void {
  $("#frise").innerHTML = dessinerFrise(analyse, etat.t, camp, $("#frise").clientWidth);
  const vus = new Set<string>(analyse.lignes.map((c) => c.ligne.type));
  const cede = analyse.lignes.filter((c) => c.ligne.type === "concession");
  const l: [string, string, string][] = [
    ...(cede.some((c) => c.libre) ? [["concession", "libre", "Concession sans contrepartie"] as [string, string, string]] : []),
    ...(cede.some((c) => c.compte && !c.libre) ? [["concession", "echange", "Concession échangée"] as [string, string, string]] : []),
    ...(cede.some((c) => !c.ligne.ferme) ? [["concession", "ambigu", "Concession ambiguë"] as [string, string, string]] : []),
    ...([["offre", "", "Offre"], ["contrepartie", "", "Contrepartie"], ["refus", "", "Refus"], ["retrait", "", "Retrait"], ["engagement", "", "Engagement"]] as [string, string, string][]).filter(([t]) => vus.has(t)),
  ];
  $("#legende").innerHTML = l.map(([t, c, nom]) => `<span><svg width="16" height="16" viewBox="-8 -8 16 16" aria-hidden="true">${glyphe(t, c)}</svg>${nom}</span>`).join("");
}

function afficherMoments(): void {
  const m = analyse.moments[camp];
  $("#bloc-moments").hidden = analyse.bilans[camp].concessions === 0;
  const dites = new Set<string>();
  $("#moments").innerHTML = m.map((c) => {
    const p = proposerPiste(c, analyse, etat.mandat, dites);
    return `<article class="moment ${c.libre ? "libre" : ""}">
      <p class="gros">${euros(c.net!)}</p>
      <small>Tour ${c.ligne.preuve.tour}${instant(c.ligne.preuve.tour)}, ${e(c.enjeu!.libelle.toLowerCase())}${c.reste < 1 ? `. Coût net d'une reprise de ${euros(c.cout! - c.net!)}` : ""}</small>
      <blockquote data-aller="${e(c.ligne.id)}">«\u00a0${e(c.ligne.preuve.texte)}\u00a0»</blockquote>
      <p>${c.libre ? "Rien obtenu en échange." : `Obtenu : ${e(c.obtenu.map(resume).join(", "))}.${echange(c)}`}</p>
      <p class="piste">${e(p.texte)}<small>${RESERVE}</small></p>
    </article>`;
  }).join("") || `<p class="aide">Aucune concession chiffrable : complétez les données manquantes dans le registre.</p>`;
}

const pts = (n: number) => nombre(Math.round(n * 10) / 10);
/** Ce que rapporte l'échange, dans la même unité que ce qu'il coûte. */
function echange(c: LigneCalculee): string {
  if (c.recu.points !== null && c.points !== null) return ` Cédé ${pts(c.points)} points, reçu ${pts(c.recu.points)}.`;
  return c.recu.euros !== null && c.net !== null ? ` Cédé ${euros(c.net)}, reçu ${euros(c.recu.euros)}.` : "";
}

/* ---------- L'accord signé, face au mandat ---------- */

const ORIGINES: Record<Terme["origine"], string> = { accord: "Accord des deux parties", avance: "Dernier mot dit", cite: "Cité dans l'échange", saisi: "Saisi à la main", inconnu: "Jamais évoqué : à compléter" };
const lisible = (v: Valeur, unite: string) => (typeof v === "number" ? `${nombre(v)}\u00a0${uniteLisible(unite, v)}`.trim() : String(v ?? "?"));

function titreAutopsie(x: Autopsie): string {
  if (x.manquants.length) return `Complétez l'accord signé pour savoir s'il en existait un meilleur.`;
  if (x.moi === null) return "L'accord signé contient un terme que le mandat ne permet pas d'évaluer.";
  const sous = x.moi < x.reserve ? "Signé sous votre réserve" : null;
  if (x.mieux) return `${sous ? `${sous}, alors qu'un` : "Un"} accord à ${Math.round(x.mieux.moi)} existait, sans perte estimée pour lui.`;
  if (sous) return `${sous} : ${Math.round(x.moi)} sur 100, pour un minimum de ${nombre(x.reserve)}.`;
  return x.autreEstime ? "Aucun accord nettement meilleur pour vous sans perte pour lui." : `L'accord vaut ${Math.round(x.moi)} sur 100 pour vous, au-dessus de votre réserve.`;
}

function champTerme(t: Terme, i: number): string {
  const connus = t.domaine.map(String);
  const v = t.valeur === null ? "" : String(t.valeur);
  if (t.type === "nombre" && t.domaine.length === 2) return `<input id="accord-${i}" data-accord="${i}" type="text" inputmode="decimal" enterkeyhint="done" aria-label="${e(t.libelle)}, signé" value="${typeof t.valeur === "number" ? e(nombre(t.valeur)) : ""}">`;
  const l = v && !connus.includes(v) ? [...connus, v] : connus;
  return `<select id="accord-${i}" data-accord="${i}" aria-label="${e(t.libelle)}, signé">${options([...(v ? [] : [["", "?"] as [string, string]]), ...l.map((o) => [o, t.type === "nombre" ? lisible(Number(o), t.unite) : o] as [string, string])], v)}</select>`;
}

function afficherAutopsie(): void {
  const x = autopsier(analyse, etat.mandat, etat.accord, etat.registre.accord);
  $("#bloc-autopsie").hidden = !x;
  if (!x) return;
  $("#titre-autopsie").textContent = titreAutopsie(x);
  const m = x.mieux;
  const place = (n: number) => `left:${Math.min(100, Math.max(0, n))}%`;
  const proches = m !== null && x.moi !== null && m.moi - x.moi < 34;
  const echelle = x.moi === null ? "" : `<div class="echelle" role="img" aria-label="Valeur pour vous : signé ${Math.round(x.moi)}${m ? `, possible ${Math.round(m.moi)}` : ""}, réserve ${nombre(x.reserve)}">
    ${m ? `<i class="gain" style="${place(x.moi)};width:${m.moi - x.moi}%"></i>` : ""}
    <span class="seuil" style="${place(x.reserve)}"><b>Réserve ${nombre(x.reserve)}</b></span>
    <span class="${proches || x.moi > 88 ? "gauche" : x.moi < 12 ? "droite" : ""}" style="${place(x.moi)}"><b>Signé ${Math.round(x.moi)}</b></span>
    ${m ? `<span class="possible ${proches ? "droite" : ""}" style="${place(m.moi)}"><b>Possible ${Math.round(m.moi)}</b></span>` : ""}</div>`;
  const signe = (n: number) => `${Math.round(n) > 0 ? "+" : Math.round(n) < 0 ? "−" : ""}${Math.abs(Math.round(n))}`;
  const lignes = x.termes.map((t, i) => {
    const c = m?.changements.find((k) => k.libelle === t.libelle);
    const origine = t.preuve ? `<small><button class="lien" data-tour="${t.preuve.tour}">${ORIGINES[t.origine]}, tour ${t.preuve.tour}</button></small>` : `<small>${ORIGINES[t.origine]}${t.origine === "saisi" ? ` <button class="lien" data-accord-oter="${e(t.enjeu)}">Annuler</button>` : ""}</small>`;
    return `<tr class="${c ? "bouge" : ""}"><th scope="row">${e(t.libelle)}</th><td class="${t.valeur === null ? "vide" : ""}">${champTerme(t, i)}${origine}</td>${m ? `<td>${c ? `<b>${e(lisible(c.a, t.unite))}</b><small>${signe(c.pourMoi)} pour vous, ${signe(c.pourLui)} pour lui</small>` : `<small>Inchangé</small>`}</td>` : ""}</tr>`;
  }).join("");
  $("#autopsie").innerHTML = `${echelle}
    ${x.ecarts.length ? `<ul class="ecarts">${x.ecarts.map((k) => `<li>${e(k)}</li>`).join("")}</ul>` : ""}
    <table class="termes"><colgroup><col><col>${m ? "<col>" : ""}</colgroup><thead><tr><th>Enjeu</th><th>Signé</th>${m ? "<th>Possible</th>" : ""}</tr></thead><tbody>${lignes}</tbody>
    ${m && x.lui !== null ? `<tfoot><tr><th scope="row">Valeur pour lui, estimée</th><td>${Math.round(x.lui)}</td><td>${Math.round(m.lui)}</td></tr></tfoot>` : ""}</table>
    <p class="aide">${m ? `Meilleur compromis parmi ${nombre(x.possibles)} accords permis par le mandat. Il lui convient au moins autant dans ${Math.round(m.tenue * 100)}\u00a0% des variantes testées de ses priorités, qui restent une estimation. Rien ne dit qu'il l'aurait accepté.`
      : x.autreEstime ? "Les priorités de l'autre partie sont une estimation, tirée du mandat." : "Le mandat ne décrit pas les priorités de l'autre partie : impossible de dire si un meilleur accord existait. Un export de PARETO les contient."}</p>`;
}

const instant = (tour: number) => { const s = etat.t.tours[tour - 1]?.temps; return s === null || s === undefined ? "" : ` (${horloge(s)})`; };
const enjeuDe = (l: Ligne) => etat.registre.enjeux.find((x) => x.id === l.enjeu) ?? null;
function resume(l: Ligne): string {
  const x = enjeuDe(l), v = analyse.lignes.find((c) => c.ligne === l)?.apres ?? l.valeur;
  return `${x?.libelle.toLowerCase() ?? l.type}${v !== null ? ` (${valeurLisible(v, x)})` : ""}, tour ${l.preuve.tour}`;
}

function afficherControle(): void {
  const { lignes, rejets } = etat.registre;
  const n = rejets.length;
  $("#controle").innerHTML = `${pluriel(lignes.length, "ligne")}, chacune avec sa citation retrouvée mot pour mot. ${n ? `<button data-rejets aria-expanded="${rejetsOuverts}">${pluriel(n, "élément")} rejeté${n > 1 ? "s" : ""}</button>` : `<button data-tester>Tester avec une citation inventée</button>`}`
    + (rejetsOuverts ? rejets.map((r) => `<div class="rejet"><b>${e(r.objet)}</b> : ${r.citation ? `«\u00a0${e(r.citation)}\u00a0». ` : ""}${e(r.motif)}</div>`).join("") : "");
}

const LIBELLES: Record<TypeLigne, string> = { offre: "Offre", concession: "Concession", contrepartie: "Contrepartie", refus: "Refus", engagement: "Engagement", retrait: "Retrait" };

function entree(c: LigneCalculee): string {
  const l = c.ligne, x = c.enjeu, id = e(l.id);
  const mouvement = l.type === "concession" || l.type === "retrait" || l.type === "contrepartie";
  const montant = !mouvement ? ""
    : c.cout !== null ? `<span class="cout ${c.libre ? "libre" : ""}">${l.type === "contrepartie" ? "vaut " : ""}${euros(c.cout)}</span>`
    : l.type === "contrepartie" ? "" : `<span class="cout rien">Non chiffrable</span>`;
  const modifiable = x?.type === "nombre" && l.type !== "refus" && !(l.type === "engagement" && c.apres === null);
  const depuis = mouvement && c.avant !== null && c.avant !== c.apres ? `${typeof c.avant === "number" ? nombre(c.avant) : c.avant} → ` : "";
  const trajet = modifiable
    ? `<b>${e(depuis)}</b><input id="valeur-${id}" data-champ="valeur" type="text" inputmode="decimal" enterkeyhint="done" aria-label="Valeur" placeholder="?" value="${typeof c.apres === "number" ? e(nombre(c.apres)) : ""}"> <b>${e(uniteLisible(x.unite, 2))}</b>`
    : c.apres !== null ? `<b>${e(depuis)}${e(c.apres)}</b>` : "";
  const possibles = etat.registre.lignes.filter((o) => estContrepartiePossible(l, o));
  const contre = l.type !== "concession" ? "" : `<select id="contre-${id}" data-champ="contre" class="${c.libre ? "libre" : ""}" aria-label="Contrepartie">${options([["", "Sans contrepartie"], ...possibles.map((o) => [o.id, `Contre ${resume(o)}`] as [string, string])], l.contre[0] ?? "")}</select>`;
  const choixEnjeu = `<select id="enjeu-${id}" data-champ="enjeu" aria-label="Enjeu">${options([["", "sans enjeu"], ...etat.registre.enjeux.map((y) => [y.id, y.libelle] as [string, string]), ["+", "Nouvel enjeu…"]], l.enjeu ?? "")}</select>`;
  // Une donnée d'enjeu vaut pour toutes ses lignes : on ne la demande qu'à la première.
  const depart = c.raison.startsWith("position de départ");
  const premiere = analyse.lignes.find((y) => y.enjeu === x && y.manques.length && y.ligne.type !== "contrepartie" && !y.raison.startsWith("position de départ"));
  const manques = mouvement && l.type !== "contrepartie" && c.manques.length && (depart || premiere === c) ? `<div class="manque"><span>Pour chiffrer</span>${c.manques.map((m, i) => `<label>${e(m.question)} <input id="manque-${id}-${i}" type="text" inputmode="decimal" data-manque="${i}" enterkeyhint="done"></label>`).join("")}</div>` : "";
  const notes = [
    c.cout !== null && c.detail ? c.detail : c.raison && mouvement && l.type !== "contrepartie" ? majuscule(c.raison) : "",
    c.reste < 1 && c.net !== null ? `reste ${euros(c.net)} après reprise` : "",
    c.points !== null ? `${nombre(Math.round(c.points * 10) / 10)} points du mandat` : "",
    l.implicite ? "implicite" : "", l.corrigee ? "corrigé à la main" : "",
  ].filter(Boolean).join(" · ");
  return `<article class="entree" id="ligne-${id}" data-ligne="${id}">
    <div class="premiere"><div class="haut"><span class="tour">Tour ${l.preuve.tour}</span>
      <select id="type-${id}" data-champ="type" aria-label="Type de ligne">${options(TYPES_LIGNE.map((t) => [t, LIBELLES[t]]), l.type)}</select>
      <span>${l.partie === "vendeur" ? "Vendeur" : "Acheteur"}</span>${choixEnjeu}<span class="trajet">${trajet}</span></div><div class="fin">${montant}<button class="suppr" data-supprimer aria-label="Retirer la ligne du tour ${l.preuve.tour}">✕</button></div></div>
    <blockquote data-tour="${l.preuve.tour}">«\u00a0${e(l.preuve.texte)}\u00a0»</blockquote>
    ${l.preuveValeur ? `<p class="calcul">Valeur citée tour ${l.preuveValeur.tour} : «\u00a0${e(l.preuveValeur.texte)}\u00a0»</p>` : ""}
    ${notes ? `<p class="calcul">${e(notes)}</p>` : ""}
    ${c.alertes.map((a) => `<p class="alerte">${e(a)}</p>`).join("")}${manques}
    ${mouvement ? `<div class="bas">${contre}<select id="ferme-${id}" data-champ="ferme" aria-label="Fermeté">${options([["oui", "Ferme"], ["non", "Ambigu, hors total"]], l.ferme ? "oui" : "non")}</select></div>` : ""}
  </article>`;
}
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function blocEnjeu(x: Enjeu, i: number): string {
  return `<div class="enjeu" data-enjeu="${i}">
    <div class="facteur"><input id="e${i}-nom" data-e="libelle" aria-label="Nom de l'enjeu" value="${e(x.libelle)}">
      <select id="e${i}-type" data-e="type" aria-label="Nature">${options([["nombre", "Un nombre"], ["choix", "Oui ou non"]], x.type)}</select>
      ${x.type === "nombre" ? `<input id="e${i}-unite" data-e="unite" aria-label="Unité" placeholder="EUR/licence/mois" value="${e(x.unite)}" autocapitalize="none" autocorrect="off">` : "<span></span>"}<span></span>
      ${x.type === "nombre" ? `<select id="e${i}-sens" data-e="sens" aria-label="Qui gagne à la hausse" style="grid-column:1/-1">${options([["", "Hausse : sens inconnu"], ["vendeur", "Une hausse avantage le vendeur"], ["acheteur", "Une hausse avantage l'acheteur"]], x.hausseFavorise ?? "")}</select>` : ""}</div>
    ${x.facteurs.map((f, j) => `<div class="facteur" data-facteur="${j}"><span>${e(f.libelle)}</span><input id="e${i}-f${j}" data-e="facteur" type="text" inputmode="decimal" aria-label="${e(f.libelle)}" value="${e(nombre(f.valeur))}"><span>${e(uniteLisible(f.unite, f.valeur))}</span><button data-facteur-oter aria-label="Retirer ${e(f.libelle)}">✕</button>
      <small>${f.preuve ? `Tour ${f.preuve.tour} : «\u00a0${e(f.preuve.texte)}\u00a0»` : "Saisi à la main"}</small></div>`).join("")}
  </div>`;
}

function replique(t: Transcription["tours"][number]): string {
  const marques = analyse.lignes.filter((c) => c.ligne.preuve.tour === t.n).sort((a, b) => a.ligne.preuve.debut - b.ligne.preuve.debut);
  let html = "", i = 0;
  for (const c of marques) {
    const { debut, fin } = c.ligne.preuve;
    if (debut < i) continue;
    html += `${e(t.texte.slice(i, debut))}<mark class="${c.libre ? "libre" : ""}" data-aller="${e(c.ligne.id)}">${e(t.texte.slice(debut, fin))}</mark>`;
    i = fin;
  }
  const role = etat.roles[t.qui];
  return `<div class="replique" id="tour-${t.n}" data-n="${t.n}"><b>${e(t.qui)}${role ? `, ${role}` : ""}${t.temps !== null ? ` · ${horloge(t.temps)}` : ""}</b><p>${html}${e(t.texte.slice(i))}</p>${role ? `<button data-ajouter aria-label="Ajouter le tour ${t.n} au registre">+</button>` : ""}</div>`;
}

function viser(id: string): void {
  const z = document.getElementById(id);
  if (!z) return;
  z.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  z.classList.remove("visee");
  void z.offsetWidth;
  z.classList.add("visee");
}

/* ---------- Corrections ---------- */

const libre = (prefixe: string, pris: string[]) => { let n = pris.length + 1; while (pris.includes(prefixe + n)) n++; return prefixe + n; };

function creerEnjeu(r: Registre, libelle: string, unite: string): Enjeu {
  const x: Enjeu = { id: libre("enjeu", r.enjeux.map((y) => y.id)), libelle, famille: /prix/i.test(libelle) ? "prix" : "autre", type: "nombre", unite, hausseFavorise: /prix/i.test(libelle) ? "vendeur" : null, depart: null, facteurs: [] };
  r.enjeux.push(x);
  return x;
}

function ajouterLigne(p: Preuve): void {
  const partie = etat.roles[etat.t.tours[p.tour - 1]!.qui];
  if (!partie) return;
  let id = "";
  corriger((r) => {
    const n = nombresDans(p.texte)[0];
    const montant = n !== undefined && /€|euro/i.test(p.texte);
    const x = montant ? r.enjeux.find((y) => y.famille === "prix") ?? creerEnjeu(r, "Prix", "EUR") : null;
    const dejaPose = x && r.lignes.some((l) => l.partie === partie && l.enjeu === x.id && l.preuve.tour < p.tour);
    id = libre("M", r.lignes.map((l) => l.id));
    r.lignes.push({
      id, partie, type: x && !dejaPose ? "offre" : "concession", enjeu: x?.id ?? null, mode: x ? "vaut" : "aucune", valeur: x ? n! : null, unite: x?.unite ?? "",
      preuve: p, preuveValeur: null, contre: [], ferme: true, implicite: false, origine: "manuel", alertes: [],
    });
  });
  viser(`ligne-${id}`);
}

function modifier(id: string, champ: string, v: string): void {
  let nouveau = false;
  if (champ === "valeur" && v.trim() && lireNombre(v) === null) { annoncer("Entrez un nombre, par exemple 48 000."); afficher(); return; }
  corriger((r) => {
    const l = r.lignes.find((x) => x.id === id)!;
    l.corrigee = true;
    l.alertes = [];
    if (champ === "type") {
      l.type = v as TypeLigne;
      if (l.type !== "concession") l.contre = [];
      for (const o of r.lignes) o.contre = o.contre.filter((k) => estContrepartiePossible(o, r.lignes.find((y) => y.id === k)));
    } else if (champ === "contre") l.contre = v ? [v] : [];
    else if (champ === "ferme") l.ferme = v === "oui";
    else if (champ === "valeur") { l.valeur = lireNombre(v); l.mode = l.valeur === null ? "aucune" : "vaut"; l.unite = enjeuDe(l)?.unite ?? ""; }
    else if (champ === "enjeu") {
      nouveau = v === "+";
      const x = nouveau ? creerEnjeu(r, "Nouvel enjeu", "EUR") : r.enjeux.find((y) => y.id === v) ?? null;
      l.enjeu = x?.id ?? null;
      l.unite = x?.unite ?? "";
      if (x?.type === "choix") { l.valeur = typeof l.valeur === "string" ? l.valeur : "accordé"; l.mode = "vaut"; }
      else { l.valeur = typeof l.valeur === "number" ? l.valeur : nombresDans(l.preuve.texte)[0] ?? null; l.mode = l.valeur === null ? "aucune" : "vaut"; }
    }
  });
  if (nouveau) {
    $<HTMLDetailsElement>("#bloc-enjeux").open = true;
    const z = $<HTMLInputElement>(`#e${etat.registre.enjeux.length - 1}-nom`);
    z.focus();
    z.select();
  }
}

function completer(id: string, rang: number, v: string): void {
  const n = lireNombre(v);
  const c = analyse.lignes.find((x) => x.ligne.id === id);
  const m = c?.manques[rang];
  if (!v.trim() || !c || !m) return;
  if (n === null) { annoncer("Entrez un nombre, par exemple 1 200."); return; }
  corriger((r) => {
    if (c.raison.startsWith("position de départ")) { const l = r.lignes.find((x) => x.id === id)!; l.avantSaisi = n; l.corrigee = true; }
    else r.enjeux.find((x) => x.id === c.enjeu!.id)!.facteurs.push({ libelle: m.libelle, valeur: n, unite: m.unite, preuve: null });
  });
}

function modifierEnjeu(z: HTMLInputElement | HTMLSelectElement): void {
  const i = Number(z.closest<HTMLElement>("[data-enjeu]")!.dataset["enjeu"]);
  const champ = z.dataset["e"];
  if (champ === "facteur" && lireNombre(z.value) === null) { annoncer("Entrez un nombre."); afficher(); return; }
  corriger((r) => {
    const x = r.enjeux[i]!;
    if (champ === "libelle") x.libelle = z.value.trim() || x.libelle;
    else if (champ === "sens") x.hausseFavorise = (z.value || null) as Role | null;
    else if (champ === "unite") { x.unite = z.value.trim(); for (const l of r.lignes) if (l.enjeu === x.id) l.unite = x.unite; }
    else if (champ === "type") {
      x.type = z.value as Enjeu["type"];
      for (const l of r.lignes) if (l.enjeu === x.id) {
        if (x.type === "choix") { l.valeur = "accordé"; l.mode = "vaut"; } else { l.valeur = nombresDans(l.preuve.texte)[0] ?? null; l.mode = l.valeur === null ? "aucune" : "vaut"; }
      }
    } else if (champ === "facteur") {
      const f = x.facteurs[Number(z.closest<HTMLElement>("[data-facteur]")!.dataset["facteur"])]!;
      f.valeur = lireNombre(z.value)!;
      f.preuve = null;
    }
  });
}

function saisirAccord(rang: number, v: string): void {
  const t = etat.mandat!.enjeux[rang]!;
  const n = t.type === "nombre" ? lireNombre(v) : v || null;
  if (n === null && v.trim()) annoncer("Entrez un nombre, par exemple 12.");
  else etat.accord = { ...etat.accord, [t.id]: n };
  afficher();
}

/* ---------- Nouvelle analyse ---------- */

const saisie = $<HTMLDialogElement>("#saisie");
const source = $<HTMLTextAreaElement>("#source");
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === "file:";
type ModeSaisie = "ollama" | "copie" | "main";
let brouillon: { t: Transcription; roles: Roles; anon: Anonymisation; ajouts: string[]; gardes: string[] } | null = null;
let mode: ModeSaisie = "main";
let enCours: AbortController | null = null;

const signaler = (texte: string) => { $("#erreur").textContent = texte; $("#erreur").hidden = !texte; if (texte) $("#erreur").scrollIntoView({ block: "nearest" }); };

const FORMATS: Record<Format, string> = { "e-mails": "Fil d'e-mails reconnu, remis dans l'ordre", WhatsApp: "Discussion WhatsApp reconnue", transcription: "Transcription lue" };
function lireSource(): void {
  const { transcription: t, format } = lireTexte(source.value);
  $("#format").hidden = t.interlocuteurs.length < 2;
  $("#format").textContent = `${FORMATS[format]} : ${pluriel(t.tours.length, format === "transcription" ? "réplique" : "message")}, ${pluriel(t.interlocuteurs.length, "interlocuteur")}.`;
  const memes = brouillon && t.interlocuteurs.join() === brouillon.t.interlocuteurs.join();
  signaler(source.value.trim().length > 40 && t.interlocuteurs.length < 2 ? "Il faut au moins deux interlocuteurs, sous la forme « Nom : texte », une réplique par ligne." : "");
  brouillon = t.interlocuteurs.length < 2 ? null : { t, roles: memes ? brouillon!.roles : devinerRoles(t), anon: anonymiser(t), ajouts: [], gardes: [] };
  afficherSuite();
}

function afficherSuite(): void {
  $("#suite").hidden = !brouillon;
  source.rows = brouillon ? 4 : 8;
  if (!brouillon) return;
  const { t, roles, anon, gardes } = brouillon;
  $("#interlocuteurs").innerHTML = t.interlocuteurs.map((n, i) => `<button class="puce" data-qui="${i}" aria-pressed="${roles[n] === "vendeur"}">${e(n)} <span>${roles[n] ?? "ignoré"}</span></button>`).join("");
  $("#resume-masques").textContent = `${pluriel(anon.masques.length, "élément")} masqué${anon.masques.length > 1 ? "s" : ""} avant tout envoi${anon.douteux.length ? `, ${anon.douteux.length} à vérifier` : ""}`;
  $("#masques").innerHTML = anon.masques.map((m) => `<button class="puce" aria-pressed="true" data-demasquer="${e(m.original)}">${e(m.original)} <span>${e(m.jeton)}</span></button>`).join("")
    + [...anon.douteux, ...gardes].map((d) => `<button class="puce" aria-pressed="false" data-masquer="${e(d)}">${e(d)} <span>en clair</span></button>`).join("");
  $("#modes").innerHTML = ([["main", "Sans IA"], ["ollama", "Ollama, en local"], ["copie", "Copier / coller"]] as [ModeSaisie, string][])
    .map(([m, l]) => `<button data-choix="${m}" aria-pressed="${mode === m}">${l}</button>`).join("");
  for (const z of document.querySelectorAll<HTMLElement>("[data-mode]")) z.hidden = z.dataset["mode"] !== mode;
  const accord = $<HTMLInputElement>("#accord").checked;
  for (const z of document.querySelectorAll<HTMLButtonElement | HTMLTextAreaElement>("[data-accord]")) z.disabled = !accord || (mode === "ollama" && !LOCAL);
  $("#bloc-masques").hidden = mode === "main"; // rien ne part : rien à masquer
  $("#case-accord").hidden = mode === "main";
  if (mode === "ollama") void chercherModeles();
}

let modelesLus = false;
async function chercherModeles(): Promise<void> {
  const z = $<HTMLSelectElement>("#modele"), message = $("#etat-ollama");
  if (!LOCAL) {
    z.hidden = true;
    message.textContent = "Cette page est en ligne : elle ne peut pas joindre Ollama. Téléchargez le projet puis lancez « npm run dev » sur votre Mac.";
    return;
  }
  if (modelesLus) return;
  modelesLus = true;
  z.innerHTML = options([[MODELE, MODELE]], MODELE);
  try {
    const m = await modelesInstalles();
    z.innerHTML = options((m.length ? m : [MODELE]).map((x) => [x, x]), m.includes(MODELE) ? MODELE : m[0] ?? MODELE);
    if (!m.length) message.textContent = `Aucun modèle installé. Dans le Terminal : ollama pull ${MODELE}`;
  } catch {
    modelesLus = false;
    message.textContent = location.protocol === "file:" ? "Ollama ne répond pas à un fichier ouvert directement. Lancez « npm run dev », ou passez par Copier / coller." : "Ollama ne répond pas. Ouvrez l'application Ollama.";
  }
}

const promptCourant = () => construirePrompt(brouillon!.anon.transcription, brouillon!.roles, brouillon!.t.interlocuteurs, etat.mandat);

function recevoir(texte: string, provenance: string): void {
  const b = brouillon!;
  const registre = verifier(demasquer(lireReponse(texte), b.anon.masques), b.t, b.roles);
  finir(registre, provenance);
}

function finir(registre: Registre, provenance: string): void {
  const b = brouillon!;
  const mandat = etat.exemple ? null : etat.mandat;
  if (mandat) rattacher(registre, mandat);
  saisie.close();
  ouvrir({ titre: "Votre négociation", date: aujourdhui(), provenance, t: b.t, roles: b.roles, registre, mandat, exemple: null });
}

async function lancerOllama(): Promise<void> {
  const bouton = $<HTMLButtonElement>("#lancer"), message = $("#etat-ollama"), modele = $<HTMLSelectElement>("#modele").value;
  if (enCours) { enCours.abort(); return; }
  enCours = new AbortController();
  const debut = Date.now();
  bouton.textContent = "Arrêter";
  const tic = setInterval(() => { message.textContent = `Lecture en cours depuis ${Math.round((Date.now() - debut) / 1000)} s. Comptez de une à quelques minutes.`; }, 1000);
  signaler("");
  try {
    const r = await interroger(promptCourant(), modele, { signal: enCours.signal });
    message.textContent = "";
    recevoir(r.texte, `Registre proposé par ${modele}, à relire.`);
  } catch (x) {
    message.textContent = "";
    if (!(x instanceof Error && x.name === "AbortError")) signaler(x instanceof Error ? x.message : String(x));
  } finally {
    clearInterval(tic);
    enCours = null;
    bouton.textContent = "Analyser";
  }
}

async function lireFichier(f: File, pourMandat: boolean): Promise<void> {
  try {
    const texte = (await lireOctets(f.name, new Uint8Array(await f.arrayBuffer()))).normalize("NFC");
    if (!/\.json$/i.test(f.name) && !texte.trimStart().startsWith("{")) {
      if (pourMandat) throw new Error("Un mandat PARETO est un fichier .json au format nego/1.");
      source.value = texte;
      lireSource();
      return;
    }
    let v: unknown;
    try { v = JSON.parse(texte); } catch { throw new Error("Ce fichier JSON est illisible."); }
    if (estSession(v)) {
      const s = rouvrir(v);
      saisie.close();
      ouvrir({ titre: s.titre, date: s.date ?? "", provenance: "Analyse rouverte, citations revérifiées.", t: s.transcription, roles: s.roles, registre: s.registre, mandat: s.mandat, accord: s.accord, exemple: null });
    } else if (estNego(v)) chargerNego(v);
    else throw new Error("Fichier non reconnu. Attendu : nego/1 ou une analyse DÉBRIEF.");
  } catch (x) {
    const m = x instanceof Error ? x.message : String(x);
    if (saisie.open) signaler(m); else annoncer(m);
  }
}

function chargerNego(v: unknown): void {
  const { nego, avertissements } = lireNego(v);
  if (estJournal(nego) || (saisie.open && brouillon && nego.coups.length)) {
    const reel = saisie.open && brouillon ? { t: brouillon.t, roles: brouillon.roles } : null;
    const { t, roles, registre } = importerJournal(nego, reel);
    if (saisie.open) saisie.close();
    ouvrir({ titre: "Journal MANDAT", date: aujourdhui(), provenance: reel ? "Journal confronté à votre transcription." : "Transcription reconstituée à partir du journal : elle n'a pas été confrontée à l'échange réel.", t, roles, registre, mandat: Object.keys(nego.positions).length ? nego : null, exemple: null });
  } else {
    corriger((r) => rattacher(r, nego));
    etat.mandat = nego;
    delete etat.accord;
    afficher();
    if (saisie.open) saisie.close();
    annoncer("Mandat ajouté.");
  }
  if (avertissements.length) annoncer(avertissements[0]!);
}

/* ---------- Événements ---------- */

let selection: Preuve | null = null;
function lireSelection(): void {
  const s = getSelection();
  const r = s && !s.isCollapsed && s.rangeCount ? s.getRangeAt(0) : null;
  const bloc = (n: Node | undefined) => (n instanceof Element ? n : n?.parentElement)?.closest<HTMLElement>(".replique");
  const a = bloc(r?.startContainer), b = bloc(r?.endContainer);
  selection = null;
  if (r && a && a === b && a.querySelector("p")!.contains(r.startContainer) && a.querySelector("p")!.contains(r.endContainer)) {
    const avant = r.cloneRange();
    avant.selectNodeContents(a.querySelector("p")!);
    avant.setEnd(r.startContainer, r.startOffset);
    const tour = etat.t.tours[Number(a.dataset["n"]) - 1]!;
    let debut = avant.toString().length, fin = debut + r.toString().length;
    while (debut < fin && /\s/.test(tour.texte[debut]!)) debut++;
    while (fin > debut && /\s/.test(tour.texte[fin - 1]!)) fin--;
    if (fin - debut > 1 && etat.roles[tour.qui]) selection = { tour: tour.n, debut, fin, texte: tour.texte.slice(debut, fin) };
  }
  $("#citer").hidden = !selection;
}

const cible = (ev: Event, sel: string) => (ev.target as Element).closest<HTMLElement>(sel);

document.addEventListener("click", (ev) => {
  const z = cible(ev, "button, [data-aller], [data-tour]");
  if (!z) return;
  const d = z.dataset;
  const id = z.closest<HTMLElement>("[data-ligne]")?.dataset["ligne"];
  if (d["exemple"]) { camp = "vendeur"; ouvrir(depuisCas(EXEMPLES.find((x) => x.cas.id === d["exemple"])!)); }
  else if (d["camp"]) { camp = d["camp"] as Role; afficher(); }
  else if (d["aller"]) viser(`ligne-${d["aller"]}`);
  else if (d["tour"]) viser(`tour-${d["tour"]}`);
  else if ("supprimer" in d && id) corriger((r) => { r.lignes = r.lignes.filter((l) => l.id !== id); for (const l of r.lignes) l.contre = l.contre.filter((k) => k !== id); });
  else if ("ajouter" in d) { const t = etat.t.tours[Number(z.closest<HTMLElement>(".replique")!.dataset["n"]) - 1]!; ajouterLigne({ tour: t.n, debut: 0, fin: t.texte.length, texte: t.texte }); }
  else if ("rejets" in d) { rejetsOuverts = !rejetsOuverts; afficherControle(); }
  else if ("tester" in d) {
    const faux = { type: "concession", partie: camp, enjeu: null, mode: "aucune", citation: "Je vous accorde 15 % de remise supplémentaire." };
    rejetsOuverts = true;
    corriger((r) => { const v = verifier({ lignes: [faux] }, etat.t, etat.roles); r.rejets.push(...v.rejets); r.proposees++; });
  }
  else if ("enjeuAjouter" in d) corriger((r) => { creerEnjeu(r, "Nouvel enjeu", "EUR"); });
  else if ("facteurOter" in d) { const i = Number(z.closest<HTMLElement>("[data-enjeu]")!.dataset["enjeu"]), j = Number(z.closest<HTMLElement>("[data-facteur]")!.dataset["facteur"]); corriger((r) => { r.enjeux[i]!.facteurs.splice(j, 1); }); }
  else if ("mandatExemple" in d) chargerNego(structuredClone(mandatExemple));
  else if (d["accordOter"]) { const { [d["accordOter"]]: _, ...reste } = etat.accord ?? {}; etat.accord = reste; afficher(); }
  else if (d["export"]) void exporter(d["export"]);
  else if (d["langue"]) { langue = d["langue"] as Langue; afficherCompteRendu(); }
  else if (d["qui"]) {
    const n = brouillon!.t.interlocuteurs[Number(d["qui"])]!, r = brouillon!.roles[n];
    brouillon!.roles = { ...brouillon!.roles, [n]: r === "vendeur" ? "acheteur" : r === "acheteur" ? null : "vendeur" };
    afficherSuite();
  }
  else if (d["choix"]) { mode = d["choix"] as ModeSaisie; afficherSuite(); }
  else if (d["demasquer"] !== undefined || d["masquer"] !== undefined) {
    const b = brouillon!, mot = (d["demasquer"] ?? d["masquer"])!;
    if (d["demasquer"] !== undefined) { b.gardes.push(mot); b.ajouts = b.ajouts.filter((x) => x !== mot); } else { b.gardes = b.gardes.filter((x) => x !== mot); b.ajouts.push(mot); }
    b.anon = anonymiser(b.t, b);
    afficherSuite();
  }
});

document.addEventListener("change", (ev) => {
  const z = ev.target as HTMLInputElement;
  const id = z.closest<HTMLElement>("[data-ligne]")?.dataset["ligne"];
  if (id && z.dataset["champ"]) modifier(id, z.dataset["champ"], z.value);
  else if (id && z.dataset["manque"]) completer(id, Number(z.dataset["manque"]), z.value);
  else if (z.dataset["e"]) modifierEnjeu(z);
  else if (z.id === "nom") { etat.titre = z.value.trim() || "Négociation"; afficher(); }
  else if (z.id === "date") etat.date = z.value;
  else if (z.dataset["accord"]) saisirAccord(Number(z.dataset["accord"]), z.value);
});
document.addEventListener("keydown", (ev) => {
  const z = ev.target as HTMLElement;
  if (ev.key === "Enter" && z.matches("#registre input, #enjeux input")) z.blur();
  if ((ev.key === "Enter" || ev.key === " ") && z.matches(".repere")) { ev.preventDefault(); viser(`ligne-${z.dataset["aller"]}`); }
  if (ev.key.toLowerCase() === "z" && (ev.metaKey || ev.ctrlKey) && !ev.shiftKey && !z.matches("input, textarea")) { ev.preventDefault(); annuler(); }
});
document.addEventListener("selectionchange", lireSelection);
$("#citer").addEventListener("pointerdown", (ev) => { ev.preventDefault(); if (selection) { const s = selection; getSelection()?.removeAllRanges(); ajouterLigne(s); } });
$("#annuler").addEventListener("click", annuler);
$("#compte-rendu").addEventListener("input", relierMessagerie);
$("#copier-cr").addEventListener("click", async () => annoncer((await copier($<HTMLTextAreaElement>("#compte-rendu").value)) ? "Message copié." : "Copie refusée par le navigateur."));

$("#nouvelle").addEventListener("click", () => { signaler(""); saisie.showModal(); afficherSuite(); if (matchMedia("(pointer: fine)").matches) source.focus(); });
saisie.addEventListener("click", (ev) => { if (ev.target === saisie) saisie.close(); });
saisie.addEventListener("close", () => enCours?.abort());
source.addEventListener("input", lireSource);
$("#accord").addEventListener("change", afficherSuite);
const fichier = $<HTMLInputElement>("#fichier");
let pourMandat = false;
$("#ouvrir").addEventListener("click", () => { pourMandat = false; fichier.click(); });
$("#ajouter-mandat").addEventListener("click", () => {
  if (etat.mandat) { etat.mandat = null; delete etat.accord; afficher(); return; }
  pourMandat = true;
  fichier.click();
});
fichier.addEventListener("change", () => { const f = fichier.files?.[0]; fichier.value = ""; if (f) void lireFichier(f, pourMandat); });
document.addEventListener("dragover", (ev) => ev.preventDefault());
document.addEventListener("drop", (ev) => { ev.preventDefault(); const f = ev.dataTransfer?.files[0]; if (f) { if (!saisie.open) saisie.showModal(); void lireFichier(f, false); } });
$("#masquer-aussi").addEventListener("click", () => {
  const z = $<HTMLInputElement>("#ajout-masque"), v = z.value.trim();
  if (!v || !brouillon) return;
  brouillon.ajouts.push(v);
  brouillon.anon = anonymiser(brouillon.t, brouillon);
  z.value = "";
  afficherSuite();
});
$("#lancer").addEventListener("click", () => void lancerOllama());
$("#copier-prompt").addEventListener("click", async () => {
  annoncer((await copier(promptCourant())) ? "Prompt copié. Collez-le dans votre assistant, puis rapportez sa réponse." : "Copie refusée par le navigateur.");
});
$("#reponse").addEventListener("input", (ev) => {
  const z = ev.target as HTMLTextAreaElement;
  if (!z.value.trim() || !brouillon) return;
  try { recevoir(z.value, "Registre proposé par un modèle, à relire."); z.value = ""; signaler(""); }
  catch (x) { signaler((x as Error).message); }
});
$("#regles").addEventListener("click", () => { const b = brouillon!; finir(verifier(reperer(b.t, b.roles), b.t, b.roles, "regles"), "Repérage par règles, sans IA : à relire."); });
$("#vide").addEventListener("click", () => finir({ enjeux: [], lignes: [], rejets: [], proposees: 0 }, "Registre tenu à la main."));

const nomFichier = () => etat.titre.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "negociation";
async function exporter(quoi: string): Promise<void> {
  try {
    if (quoi === "md") annoncer((await copier(enMarkdown(etat.registre, etat.t, etat.mandat, etat.accord))) ? "Registre copié en Markdown." : "Copie refusée par le navigateur.");
    else if (quoi === "fiche") await enregistrer(`${nomFichier()}-progression.html`, pageProgression({ titre: etat.titre, date: etat.date ? new Date(`${etat.date}T12:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "sans date", verdict: verdict(), a: analyse, t: etat.t, mandat: etat.mandat, role: camp }), "text/html");
    else if (quoi === "csv") await enregistrer(`${nomFichier()}-registre.csv`, registreCsv(analyse, etat.t), "text/csv");
    else if (quoi === "nego") await enregistrer("debrief-nego1.json", JSON.stringify(exporterNego(etat.registre, etat.t, etat.mandat), null, 2), "application/json");
    else {
      const s: Session = { schema: "debrief/1", titre: etat.titre, ...(etat.date ? { date: etat.date } : {}), transcription: etat.t, roles: etat.roles, registre: etat.registre, mandat: etat.mandat, accord: etat.accord };
      await enregistrer(`analyse-debrief-${nomFichier()}.json`, JSON.stringify(s, null, 2), "application/json");
    }
  } catch { annoncer("Enregistrement annulé."); }
}

let largeur = 0;
const observateur = new ResizeObserver(([z]) => { const l = Math.round(z!.contentRect.width); if (l !== largeur) { largeur = l; tracer(); } });
afficher();
observateur.observe($("#frise"));
if (location.hash === "#journal") chargerNego(structuredClone(journalExemple));

/* ---------- D'un outil à l'autre ---------- */

$("#suivante").addEventListener("click", () => {
  if (!enjeuxSuivants(analyse, camp).length) { annoncer("Aucun enjeu n'a bougé : rien à préparer à partir de cet échange."); return; }
  const csv = tableauSuivant(analyse, camp);
  if (!remettre("pareto", { titre: etat.titre, role: camp, tableau: csv })) void enregistrer(`${nomFichier()}-enjeux.csv`, csv, "text/csv").then(() => annoncer("Ouvrez ce fichier dans PARETO, menu « Ouvrir un fichier »."), () => annoncer("Enregistrement annulé."));
});
{
  // Depuis le copilote de MANDAT : l'échange, et le mandat qui permet de comparer l'accord signé à ce qui était possible.
  const recu = reprendre("debrief");
  if (recu) try {
    chargerNego(recu["echange"]);
    if (typeof recu["titre"] === "string" && recu["titre"].trim()) etat.titre = recu["titre"].slice(0, 90);
    if (recu["mandat"]) chargerNego(recu["mandat"]);
    // On montre d'abord le camp de la personne : celui dont le mandat déclare la position.
    const mien = Object.entries(etat.mandat?.positions ?? {}).find(([, p]) => p.source !== "estime")?.[0], role = etat.mandat?.parties.find((p) => p.id === mien)?.role;
    if (role === "vendeur" || role === "acheteur") camp = role;
    afficher();
    annoncer("Négociation reçue du copilote.");
  } catch (x) { annoncer(x instanceof Error ? x.message : "Échange illisible."); }
}

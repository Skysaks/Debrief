import journalExemple from "../../donnees/nego/journal-mandat.json" with { type: "json" };
import mandatLicences from "../../donnees/nego/mandat-licences.json" with { type: "json" };
import mandatExemple from "../../donnees/nego/mandat-pareto.json" with { type: "json" };
import casLicences from "../../donnees/cas/01-licences.json" with { type: "json" };
import casTransport from "../../donnees/cas/03-transport.json" with { type: "json" };
import casTraiteur from "../../donnees/cas/06-traiteur.json" with { type: "json" };
import { anonymiser, demasquer, type Anonymisation } from "../anonymiser.ts";
import { autopsier, type Autopsie, type Terme } from "../autopsie.ts";
import { analyser, positionDe, valeurLisible, type Analyse, type LigneCalculee } from "../calcul.ts";
import enAnglais from "../../donnees/cas-en/exemples.json" with { type: "json" };
import anglais from "../langues/en.json" with { type: "json" };
import { casEnAnglais, transcriptionDuCas, type Cas, type CasEnAnglais } from "../cas.ts";
import { ecrireCompteRendu, resumerAccord, type Langue } from "../compte-rendu.ts";
import { registreCsv } from "../csv.ts";
import { ecouter } from "../ecoute.ts";
import { pageProgression } from "../fiche.ts";
import { remettre, reprendre } from "../passage.ts";
import { enjeuxSuivants, tableauSuivant } from "../suite.ts";
import { compte, criteres, NOTES, retenue, type Critere, type Note } from "../grille.ts";
import { lireOctets, lireSource as lireTexte, type Format } from "../formats.ts";
import { enMarkdown } from "../markdown.ts";
import { reperer } from "../reperage.ts";
import { estJournal, estNego, exporterNego, importerJournal, lireNego, rattacher } from "../nego.ts";
import { lireNombre as lireNombreFr, nombresDans } from "../nombres.ts";
import { interroger, MODELE, modelesInstalles } from "../ollama.ts";
import { proposerPiste, RESERVE, type Piste } from "../pistes.ts";
import { construirePrompt } from "../prompt.ts";
import { reperes } from "../reperes.ts";
import { formuler, relire } from "../reprise.ts";
import { estSession, notesDe, RELECTURE_VIDE, rouvrir, type Relecture, type Session } from "../session.ts";
import { devinerRoles, langueDe } from "../texte.ts";
import { ROLES, TYPES_LIGNE, type Enjeu, type Ligne, type Nego, type Preuve, type Registre, type Role, type Roles, type Transcription, type TypeLigne, type Valeur } from "../types.ts";
import { euros, nombre, uniteLisible } from "../unites.ts";
import { estContrepartiePossible, lireReponse, trier, verifier } from "../verifier.ts";
import { calme, installerAide, type Aide } from "./affichage.ts";
import { dessinerFrise, glyphe, tableauFrise } from "./frise.ts";
import { installerPalette, type Commande } from "./palette.ts";
import { $, copier, dit, e, enregistrer, horloge, options } from "./html.ts";
import { changerContenu, installerLangue, langue as langueEcran, lireChamp, traduireLignes } from "./langue.ts";

/* ---------- État ---------- */

interface Etat { titre: string; date: string; provenance: string; t: Transcription; roles: Roles; registre: Registre; mandat: Nego | null; exemple: string | null; accord?: Record<string, Valeur>; relecture?: Relecture }

installerLangue(anglais);
const EXEMPLES = [
  { nom: "Licences logicielles", accroche: "Deux baisses de prix et une formation offerte, puis un paiement d'avance.", cas: casLicences as unknown as Cas, mandat: mandatLicences as unknown },
  { nom: "Traiteur", accroche: "Un prix remonté quand la demande change, puis baissé contre un geste.", cas: casTraiteur as unknown as Cas },
  { nom: "Transport", accroche: "Des concessions impossibles à chiffrer : l'outil demande ce qui manque.", cas: casTransport as unknown as Cas },
];
const FICTIF = "Exemple fictif. Registre de référence, pas une extraction par modèle.";

const AIDE: Aide = {
  etapes: [
    ["Collez l'échange", "Un e-mail, une discussion ou un fichier. Puis dites qui vend et qui achète."],
    ["Lisez le résultat", "Le total cédé, et ce qui l'a été sans rien en retour."],
    ["Vérifiez le registre", "Chaque ligne montre la phrase citée. Corrigez-la si l'outil s'est trompé : tout est recalculé."],
    ["Servez-vous-en", "Message de récapitulation, fiche de progression, préparation de la prochaine négociation."],
  ],
  mots: {
    critère: "Un geste de méthode qu'on peut observer dans l'échange. La note proposée se change toujours.",
    concession: "Vous reculez par rapport à votre position précédente : un prix baissé, un délai accordé, un service offert.",
    contrepartie: "Ce que l'autre donne en échange de votre concession : un engagement plus long, un volume, un paiement plus rapide. Sans elle, vous avez cédé pour rien.",
    "non chiffrable": "Il manque une donnée pour calculer un coût en euros. L'outil ne l'estime jamais : il vous la demande.",
    ambigu: "La phrase n'engage pas clairement : « on pourrait regarder ». Elle est montrée, mais pas comptée dans le total.",
    mandat: "Ce que vous avez le droit d'accepter, préparé avant de négocier : priorités, limites et contreparties.",
    réserve: "Votre limite. En dessous de cette valeur, ne pas signer vaut mieux que signer.",
    points: "La valeur d'un accord pour vous, de 0 à 100, calculée d'après les priorités de votre mandat.",
  },
  clavier: [["Cmd ou Ctrl + K", "Chercher une action, ou un passage de l'échange"], ["Flèches gauche et droite", "Changer d'onglet, quand le focus est sur un onglet"], ["Cmd ou Ctrl + Z", "Annuler la dernière correction"], ["Échap", "Fermer une définition ou l'aide"]],
};

let etat: Etat = depuisCas(EXEMPLES[0]!);
/** Critères et mots ajoutés servent aux analyses suivantes, tant que la page reste ouverte. */
let equipe: Pick<Relecture, "criteres" | "mots"> = { criteres: [], mots: [] };
const relecture = (): Relecture => (etat.relecture ??= { ...RELECTURE_VIDE(), ...structuredClone(equipe) });
/** Moments dont la reprise est dépliée. */
let rejoues = new Set<string>();
let camp: Role = "vendeur";
/** Saisie d'un nombre : « 48 000 » ou « 3,5 » en français, « 48,000 » ou « 3.5 » en anglais. */
const lireNombre = (v: unknown): number | null => (typeof v === "string" && langueEcran() === "en" ? ((n) => (Number.isFinite(n) ? n : null))(lireChamp(v.replace(/[€%]/g, ""))) : lireNombreFr(v));
const echanges = new WeakMap<Transcription, "fr" | "en">();
const langueEchange = (): "fr" | "en" => { const t = etat.t; if (!echanges.has(t)) echanges.set(t, langueDe(t)); return echanges.get(t)!; };
/** Langue du message de récapitulation : celle de l'écran tant qu'on n'en choisit pas une autre. */
let langue: Langue = langueEcran();
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
let analyse: Analyse;
let historique: string[] = [];
let rejetsOuverts = false;
/** Lignes dont les réglages sont dépliés. */
let ouvertes = new Set<string>();
/** Une analyse réelle a été corrigée ou créée sans être enregistrée : le navigateur demande avant de fermer. */
let aGarder = false;

/* ---------- Écrans et onglets ---------- */

const VUES = ["resultat", "registre", "methode", "message", "suite"] as const;
type Vue = (typeof VUES)[number];
let vue: Vue = "resultat";
const accueil = () => !$("#accueil").hidden;

function montrerEcran(analyseVisible: boolean): void {
  $("#accueil").hidden = analyseVisible;
  $("#analyse").hidden = !analyseVisible;
  $("#nouvelle").hidden = !analyseVisible;
  $("#revenir").hidden = !demarre;
  document.title = analyseVisible ? `${verdict()} — DÉBRIEF` : TITRE;
}
function montrerVue(v: Vue): void {
  vue = v;
  $("#analyse").dataset["ouvert"] = v;
  for (const x of VUES) {
    const o = $(`#onglet-${x}`);
    o.setAttribute("aria-selected", String(x === v));
    o.tabIndex = x === v ? 0 : -1;
    $(`#vue-${x}`).hidden = x !== v;
  }
}
/** Sur un écran étroit, registre et transcription se montrent l'un ou l'autre. */
function montrerCote(c: "registre" | "texte"): void {
  $("#vue-registre").dataset["montre"] = c;
  $("#montrer-registre").setAttribute("aria-pressed", String(c === "registre"));
  $("#montrer-texte").setAttribute("aria-pressed", String(c === "texte"));
}
function allerAccueil(): void {
  signaler("");
  montrerEcran(false);
  afficherSuite();
  window.scrollTo({ top: 0 });
  $("#titre-accueil").focus({ preventScroll: true });
}
const TITRE = document.title;
let demarre = false;

/** Titres, enjeux et options d'un exemple, dans la langue de l'écran. */
function fournir<T>(v: T): T { return changerContenu(v, langueEcran(), Object.keys(anglais), ["id", "citation", "citation_valeur", "texte", "qui", "type", "partie", "role", "mode", "unite", "famille", "schema", "devise", "source", "hausse_favorise", "enjeu", "lot", "roles"]); }
function depuisCas({ cas, mandat: mandatFr }: { cas: Cas; mandat?: unknown }): Etat {
  const c = langueEcran() === "en" ? fournir(casEnAnglais(cas, (enAnglais as Record<string, CasEnAnglais>)[cas.id]!)) : cas, m = mandatFr && fournir(mandatFr);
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
  ouvertes = new Set();
  rejoues = new Set();
  if (nouveau.relecture) equipe = structuredClone({ criteres: nouveau.relecture.criteres, mots: nouveau.relecture.mots });
  aGarder = !nouveau.exemple;
  demarre = true;
  if (!etat.registre.lignes.some((l) => l.partie === camp && l.type === "concession") && etat.registre.lignes.some((l) => l.type === "concession")) camp = camp === "vendeur" ? "acheteur" : "vendeur";
  montrerCote("registre");
  montrerVue("resultat");
  afficher();
  montrerEcran(true);
  tracer();
  window.scrollTo({ top: 0 });
  $("#titre").focus({ preventScroll: true }); // une synthèse vocale lit alors le verdict
}

/** Toute correction passe par ici : mémorisée, puis tout est recalculé. */
function corriger(f: (r: Registre) => void): void {
  historique.push(JSON.stringify(etat.registre));
  if (historique.length > 60) historique.shift();
  aGarder ||= !etat.exemple;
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
  minuterie = window.setTimeout(() => z.classList.remove("on"), 6000);
}

/* ---------- Affichage ---------- */

const pluriel = (n: number, mot: string) => `${n}\u00a0${mot}${n > 1 ? "s" : ""}`;

/** Dernier verdict affiché : une synthèse vocale n'annonce que ce qui change. */
let verdictLu = "";
function afficher(): void {
  const actif = document.activeElement?.id;
  analyse = analyser(etat.registre, etat.t, etat.mandat);
  
  $("#camp").innerHTML = ROLES.map((r) => `<button id="camp-${r}" data-camp="${r}" aria-pressed="${camp === r}">${r === "vendeur" ? "Vendeur" : "Acheteur"}</button>`).join("");
  $("#provenance").textContent = `${etat.titre}. ${etat.provenance}`;
  $("#titre").textContent = verdict();
  if (!accueil()) document.title = `${verdict()} — DÉBRIEF`;
  // Le verdict change loin de l'endroit où l'on corrige : il est aussi annoncé.
  if (verdictLu && verdictLu !== verdict() && document.activeElement?.id !== "titre") $("#vocal").textContent = verdict();
  verdictLu = verdict();
  $("#faits").innerHTML = faits();
  tracer();
  afficherMoments();
  afficherMethode();
  afficherAutopsie();
  afficherControle();
  $("#registre").innerHTML = analyse.lignes.map(entree).join("") || `<p class="vide">Le registre est vide. Touchez + en face d'une réplique de la transcription pour créer la première ligne.</p>`;
  $("#onglet-registre").innerHTML = `Registre <span class="nombre">${analyse.lignes.length}<span class="vu"> lignes</span></span>`;
  $("#enjeux").innerHTML = etat.registre.enjeux.map(blocEnjeu).join("") + `<button id="enjeu-ajouter" data-enjeu-ajouter>Ajouter un enjeu</button>`;
  $("#transcription").innerHTML = etat.t.tours.map(replique).join("");
  $<HTMLButtonElement>("#annuler").hidden = historique.length === 0;
  const m = etat.mandat;
  $("#ajouter-mandat").textContent = m ? "Retirer le mandat" : "Ajouter un mandat PARETO";
  $("#etat-mandat").innerHTML = m
    ? `Mandat chargé : ${e(m.enjeux.map((x) => x.libelle).join(", "))}. Les coûts s'affichent aussi en points, et l'accord signé est comparé à ceux qui étaient possibles.`
    : `Avec un mandat préparé dans PARETO, l'outil cherche si un meilleur accord existait. ${etat.exemple === "06-traiteur" ? `<button class="lien" data-mandat-exemple>Essayer avec un mandat d'exemple</button>` : ""}`;
  $<HTMLInputElement>("#nom").value = etat.titre;
  $<HTMLInputElement>("#date").value = etat.date;
  afficherCompteRendu();
  if (actif) document.getElementById(actif)?.focus({ preventScroll: true });
}

function afficherCompteRendu(): void {
  $("#langue").innerHTML = ([["fr", "Français"], ["en", "English"]] as [Langue, string][]).map(([l, n]) => `<button id="langue-${l}" lang="${l}" data-cr-langue="${l}" aria-pressed="${l === langue}">${n}</button>`).join("");
  $("#aide-cr").textContent = `Ce qui s'est dit, sans aucun coût ni commentaire. ${langue === "en" ? "Les noms des enjeux et les citations restent dans la langue de l'échange. " : ""}Relisez avant d'envoyer.`;
  const z = $<HTMLTextAreaElement>("#compte-rendu");
  z.lang = langue;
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

/** Les titres qui méritent une définition, à un toucher. */
const MOT: Record<string, string> = { "Sans contrepartie": "contrepartie", "Non chiffrable": "non chiffrable", Ambigu: "ambigu", "Selon le mandat": "points", "Selon le mandat, estimation": "points" };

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
  return l.map(([t, d]) => `<div><dt>${MOT[t] ? `<button class="mot" data-mot="${MOT[t]}">${e(t)}</button>` : e(t)}</dt><dd>${e(d)}</dd></div>`).join("");
}

function tracer(): void {
  $("#frise").innerHTML = dessinerFrise(analyse, etat.t, camp, $("#frise").clientWidth);
  $("#tableau-frise").innerHTML = tableauFrise(analyse);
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
      <blockquote>«\u00a0${dit(c.ligne.preuve.texte, langueEchange())}\u00a0»</blockquote>
      <p>${c.libre ? "Rien obtenu en échange." : `Obtenu : ${e(c.obtenu.map(resume).join(", "))}.${echange(c)}`}</p>
      <p class="piste">${e(p.texte)}<small>${RESERVE}</small></p>
      <button class="lien" data-aller="${e(c.ligne.id)}" aria-label="Voir dans le registre, tour ${c.ligne.preuve.tour}">Voir dans le registre</button>
      ${reprise(c, p)}
    </article>`;
  }).join("") || `<p class="aide">Aucune concession chiffrable : complétez les données manquantes dans le registre.</p>`;
}

/** Rejouer le moment : ce qui a déclenché la concession, puis ce qu'on dirait aujourd'hui. */
function reprise(c: LigneCalculee, p: Piste): string {
  const id = e(c.ligne.id), n = c.ligne.preuve.tour, texte = etat.relecture?.reprises[c.ligne.id] ?? "";
  let avant = n - 1;
  while (avant > 0 && etat.roles[etat.t.tours[avant - 1]!.qui] === c.ligne.partie) avant--;
  const autre = etat.t.tours[avant - 1];
  return `<details class="rejouer" id="rejouer-${id}" data-rejouer="${id}"${rejoues.has(c.ligne.id) ? " open" : ""}><summary>${texte ? "Votre nouvelle réponse" : "Rejouer ce moment"}<span class="vu">, tour ${n}</span></summary>
    ${autre ? `<p class="dit"><small>${e(autre.qui)} vient de dire</small>${dit(autre.texte, langueEchange())}</p>` : ""}
    <label for="reprise-${id}">Que répondriez-vous aujourd'hui ?</label><textarea id="reprise-${id}" rows="3" maxlength="1000">${e(texte)}</textarea>
    <div role="status"><ul class="controles" id="controles-${id}">${controles(c, texte)}</ul></div>
    <details class="exemple"><summary>Voir une formulation possible</summary><p>${e(formuler(c, p))}</p></details></details>`;
}
const controles = (c: LigneCalculee, texte: string) => relire(texte, c).map((k) => `<li class="${k.ok === null ? "neutre" : k.ok ? "ok" : "non"}">${e(k.texte)}</li>`).join("");

/* ---------- La méthode : parole, grille, sujets ---------- */

const lienTour = (n: number) => `<button class="lien" data-tour="${n}"><span class="vu">Voir le </span>tour ${n}</button>`;
const listeCriteres = (role: Role): Critere[] => criteres(analyse, ecouter(etat.t, etat.roles, role, analyse), role, etat.t, etat.relecture?.criteres ?? equipe.criteres);
function afficherMethode(): void {
  const x = ecouter(etat.t, etat.roles, camp, analyse), part = x.part === null ? null : Math.round(100 * x.part), ouvertes_ = x.questions.filter((q) => q.ouverte).length;
  $("#titre-parole").textContent = part === null ? "Temps de parole" : `Côté ${camp}, ${part}\u00a0% des mots`;
  const f: [string, string][] = [
    ["Questions posées", x.questions.length ? `${x.questions.length}, ${ouvertes_ ? `dont ${ouvertes_} ouverte${ouvertes_ > 1 ? "s" : ""}` : `aucune ouverte`}` : "Aucune"],
    [analyse.bilans[camp].concessions ? "Avant la première concession" : "Sans rien céder", pluriel(x.avant, "question")],
    ...(x.longue ? [["Plus longue prise de parole", `${pluriel(x.longue.mots, "mot")}${x.longue.secondes ? `, environ ${Math.round(x.longue.secondes)}\u00a0s` : ""}`] as [string, string]] : []),
  ];
  $("#parole").innerHTML = `${part === null ? "" : `<div class="barre-parole" role="img" aria-label="${part} % des mots côté ${camp}, ${100 - part} % en face"><i style="width:${part}%"></i></div>`}
    <dl class="faits">${f.map(([t, d]) => `<div><dt>${e(t)}</dt><dd>${e(d)}</dd></div>`).join("")}</dl>
    ${x.questions.length ? `<details id="bloc-questions"${document.querySelector<HTMLDetailsElement>("#bloc-questions")?.open ? " open" : ""}><summary>Voir les questions</summary><ul class="liste-questions">${x.questions.map((q) => `<li>${lienTour(q.tour)} ${dit(q.texte, langueEchange())}${q.ouverte ? " <small>ouverte</small>" : ""}</li>`).join("")}</ul></details>` : ""}
    <p class="aide">Pour situer : Gong, éditeur d'analyse d'appels, a mesuré en 2025 que le vendeur parlait 57\u00a0% du temps dans les ventes gagnées et 62\u00a0% dans les ventes perdues. L'écart est mince : un repère, pas une norme.</p>`;

  const l = listeCriteres(camp), a = notesDe(etat.relecture, camp), k = compte(l, a);
  $("#titre-grille").textContent = `Grille : ${[k.reussis ? `${pluriel(k.reussis, "réussi")}` : "", k.partiels ? `${k.partiels} en partie` : "", k.atravailler ? `${k.atravailler} à travailler` : ""].filter(Boolean).join(", ") || "rien à noter"}`;
  $("#grille").innerHTML = l.map((c, i) => {
    const n = retenue(c, a), x = a[c.id], change = x?.note !== undefined && x.note !== c.auto;
    return `<li data-critere="${e(c.id)}"><div class="critere"><h3 id="critere-${i}">${e(c.nom)}</h3><p>${e(c.constat)} ${c.tours.map(lienTour).join(" ")}</p></div>
      <div class="segments" role="group" aria-labelledby="critere-${i}">${([2, 1, 0] as Note[]).map((v) => `<button id="note-${i}-${v}" data-note="${v}" aria-pressed="${n === v}">${NOTES[v]}</button>`).join("")}</div>
      <details class="mot-critere"${x?.mot ? " open" : ""}><summary>${x?.mot ? "Commentaire" : "Commenter"}<span class="vu">, ${e(c.nom)}</span></summary><input id="mot-${i}" data-mot-critere aria-label="Commentaire, ${e(c.nom)}" maxlength="500" autocomplete="off" enterkeyhint="done" value="${e(x?.mot ?? "")}"></details>
      ${change && !c.perso ? `<button id="rendre-${i}" class="lien" data-note="auto">Reprendre la proposition${c.auto === null ? "" : ` : ${NOTES[c.auto].toLowerCase()}`}</button>` : n === null && !c.perso ? `<small class="aide">Rien à juger d'après l'outil.</small>` : ""}${c.perso ? `<button id="oter-${i}" class="lien" data-oter-critere>Retirer ce critère</button>` : ""}</li>`;
  }).join("");

  const s = reperes(etat.t, etat.roles, etat.relecture?.mots ?? equipe.mots);
  $("#sujets").innerHTML = s.map((r) => `<div class="sujet"><b>${e(r.nom)}</b>${ROLES.map((q) => `<p><small>${q === "vendeur" ? "Vendeur" : "Acheteur"}</small>${r.tours[q].length ? `${r.tours[q].slice(0, 6).map(lienTour).join(" ")}${r.tours[q].length > 6 ? ` et ${r.tours[q].length - 6} autres` : ""}` : "jamais"}</p>`).join("")}${r.perso ? `<button class="lien" data-oter-mot="${e(r.nom)}">Ne plus suivre<span class="vu"> ${e(r.nom)}</span></button>` : ""}</div>`).join("") || `<p class="aide">Aucun des sujets suivis n'apparaît dans cet échange.</p>`;
}
function noter(id: string, f: (x: { note?: Note | null; mot?: string }) => void): void {
  const r = relecture(), cle = `${camp}:${id}`, x = { ...r.notes[cle] };
  f(x);
  if (x.note === undefined && !x.mot) delete r.notes[cle]; else r.notes[cle] = x;
  aGarder ||= !etat.exemple;
  afficher();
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
    return `<tr role="row" class="${c ? "bouge" : ""}"><th role="rowheader" scope="row">${e(t.libelle)}</th><td role="cell" class="${t.valeur === null ? "vide" : ""}">${champTerme(t, i)}${origine}</td>${m ? `<td role="cell">${c ? `<b>${e(lisible(c.a, t.unite))}</b><small>${signe(c.pourMoi)} pour vous, ${signe(c.pourLui)} pour lui</small>` : `<small>Inchangé</small>`}</td>` : ""}</tr>`;
  }).join("");
  $("#autopsie").innerHTML = `${echelle}
    ${x.ecarts.length ? `<ul class="ecarts">${x.ecarts.map((k) => `<li>${e(k)}</li>`).join("")}</ul>` : ""}
    <table role="table" class="termes" aria-label="Accord signé, enjeu par enjeu"><colgroup><col><col>${m ? "<col>" : ""}</colgroup><thead role="rowgroup"><tr role="row"><th role="columnheader">Enjeu</th><th role="columnheader">Signé</th>${m ? `<th role="columnheader">Possible</th>` : ""}</tr></thead><tbody role="rowgroup">${lignes}</tbody>
    ${m && x.lui !== null ? `<tfoot role="rowgroup"><tr role="row"><th role="rowheader" scope="row">Valeur pour lui, estimée</th><td role="cell">${Math.round(x.lui)}</td><td role="cell">${Math.round(m.lui)}</td></tr></tfoot>` : ""}</table>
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
  $("#controle").innerHTML = `${pluriel(lignes.length, "ligne")}, chacune avec sa citation retrouvée mot pour mot. ${n ? `<button id="voir-rejets" class="lien" data-rejets aria-expanded="${rejetsOuverts}">${pluriel(n, "élément")} rejeté${n > 1 ? "s" : ""}</button>` : `<button id="tester" class="lien" data-tester>Tester avec une citation inventée</button>`}`
    + (rejetsOuverts ? rejets.map((r) => `<div class="rejet"><b>${e(r.objet)}</b> : ${r.citation ? `«\u00a0${dit(r.citation, langueEchange())}\u00a0». ` : ""}${e(r.motif)}</div>`).join("") : "");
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
  const trajet = c.apres !== null ? `${e(depuis)}${e(typeof c.apres === "number" ? nombre(c.apres) : c.apres)}${modifiable ? ` ${e(uniteLisible(x.unite, 2))}` : ""}` : "";
  const possibles = etat.registre.lignes.filter((o) => estContrepartiePossible(l, o));
  const contre = l.type !== "concession" ? "" : `<div class="contre"><label for="contre-${id}">En échange</label><select id="contre-${id}" data-champ="contre" class="${c.libre ? "libre" : ""}">${options([["", "Rien : sans contrepartie"], ...possibles.map((o) => [o.id, majuscule(resume(o))] as [string, string])], l.contre[0] ?? "")}</select></div>`;
  // Une donnée d'enjeu vaut pour toutes ses lignes : on ne la demande qu'à la première.
  const depart = c.raison.startsWith("position de départ");
  const premiere = analyse.lignes.find((y) => y.enjeu === x && y.manques.length && y.ligne.type !== "contrepartie" && !y.raison.startsWith("position de départ"));
  const manques = mouvement && l.type !== "contrepartie" && c.manques.length && (depart || premiere === c) ? `<div class="manque"><b>Pour chiffrer</b>${c.manques.map((m, i) => `<label>${e(m.question)} <input id="manque-${id}-${i}" type="text" inputmode="decimal" data-manque="${i}" enterkeyhint="done"></label>`).join("")}</div>` : "";
  const notes = [
    c.cout !== null && c.detail ? c.detail : c.raison && mouvement && l.type !== "contrepartie" ? majuscule(c.raison) : "",
    c.reste < 1 && c.net !== null ? `reste ${euros(c.net)} après reprise` : "",
    c.points !== null ? `${nombre(Math.round(c.points * 10) / 10)} points du mandat` : "",
    l.implicite ? "implicite" : "", l.corrigee ? "corrigé à la main" : "",
  ].filter(Boolean).join(" · ");
  const ouverte = ouvertes.has(l.id), tour = l.preuve.tour;
  const reglages = !ouverte ? "" : `<div class="reglages-ligne" id="reglages-${id}">
      <label>Type<select id="type-${id}" data-champ="type">${options(TYPES_LIGNE.map((t) => [t, LIBELLES[t]]), l.type)}</select></label>
      <label>Enjeu<select id="enjeu-${id}" data-champ="enjeu">${options([["", "Aucun"], ...etat.registre.enjeux.map((y) => [y.id, y.libelle] as [string, string]), ["+", "Nouvel enjeu…"]], l.enjeu ?? "")}</select></label>
      ${modifiable ? `<label>Valeur${x.unite ? `, ${e(uniteLisible(x.unite, 2))}` : ""}<input id="valeur-${id}" data-champ="valeur" type="text" inputmode="decimal" enterkeyhint="done" value="${typeof c.apres === "number" ? e(nombre(c.apres)) : ""}"></label>` : ""}
      ${mouvement ? `<label>Fermeté<select id="ferme-${id}" data-champ="ferme">${options([["oui", "Ferme"], ["non", "Ambigu, hors total"]], l.ferme ? "oui" : "non")}</select></label>` : ""}
      <button id="suppr-${id}" class="retirer" data-supprimer>Retirer cette ligne</button></div>`;
  return `<article class="entree ${l.type}" id="ligne-${id}" data-ligne="${id}" tabindex="-1" aria-labelledby="nom-${id}">
    <p class="origine">Tour ${tour}${instant(tour)} · ${l.partie === "vendeur" ? "Vendeur" : "Acheteur"}</p>
    <div class="premiere"><h3 id="nom-${id}">${LIBELLES[l.type]}${l.ferme || !mouvement ? "" : " ambiguë"}${x ? `, ${e(x.libelle.toLowerCase())}` : ""}${trajet ? ` <span class="trajet">${trajet}</span>` : ""}</h3>${montant}</div>
    <blockquote>«\u00a0${dit(l.preuve.texte, langueEchange())}\u00a0»</blockquote>
    ${l.preuveValeur ? `<p class="calcul">Valeur citée tour ${l.preuveValeur.tour} : «\u00a0${dit(l.preuveValeur.texte, langueEchange())}\u00a0»</p>` : ""}
    ${notes ? `<p class="calcul">${e(notes)}</p>` : ""}
    ${c.alertes.map((a) => `<p class="alerte">${e(a)}</p>`).join("")}${manques}${contre}
    <div class="outils"><button id="modifier-${id}" class="lien" data-modifier aria-expanded="${ouverte}" aria-label="${ouverte ? "Fermer les réglages" : "Modifier"}, tour ${tour}">${ouverte ? "Fermer les réglages" : "Modifier"}</button><button class="lien" data-tour="${tour}">Voir dans l'échange<span class="vu">, tour ${tour}</span></button></div>
    ${reglages}
  </article>`;
}
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function blocEnjeu(x: Enjeu, i: number): string {
  return `<div class="enjeu" data-enjeu="${i}">
    <div class="facteur"><input id="e${i}-nom" data-e="libelle" aria-label="Nom de l'enjeu" value="${e(x.libelle)}">
      <select id="e${i}-type" data-e="type" aria-label="Nature">${options([["nombre", "Un nombre"], ["choix", "Oui ou non"]], x.type)}</select>
      ${x.type === "nombre" ? `<input id="e${i}-unite" data-e="unite" aria-label="Unité" placeholder="EUR/licence/mois" value="${e(x.unite)}" autocapitalize="none" autocorrect="off">` : "<span></span>"}<span></span>
      ${x.type === "nombre" ? `<select id="e${i}-sens" data-e="sens" aria-label="Qui gagne à la hausse" style="grid-column:1/-1">${options([["", "Hausse : sens inconnu"], ["vendeur", "Une hausse avantage le vendeur"], ["acheteur", "Une hausse avantage l'acheteur"]], x.hausseFavorise ?? "")}</select>` : ""}</div>
    ${x.facteurs.map((f, j) => `<div class="facteur" data-facteur="${j}"><span>${e(f.libelle)}</span><input id="e${i}-f${j}" data-e="facteur" type="text" inputmode="decimal" aria-label="${e(f.libelle)}" value="${e(nombre(f.valeur))}"><span>${e(uniteLisible(f.unite, f.valeur))}</span><button data-facteur-oter aria-label="Retirer ${e(f.libelle)}">Retirer</button>
      <small>${f.preuve ? `Tour ${f.preuve.tour} : «\u00a0${dit(f.preuve.texte, langueEchange())}\u00a0»` : "Saisi à la main"}</small></div>`).join("")}
  </div>`;
}

function replique(t: Transcription["tours"][number]): string {
  const marques = analyse.lignes.filter((c) => c.ligne.preuve.tour === t.n).sort((a, b) => a.ligne.preuve.debut - b.ligne.preuve.debut);
  let html = "", i = 0;
  for (const c of marques) {
    const { debut, fin } = c.ligne.preuve;
    if (debut < i) continue;
    html += `${e(t.texte.slice(i, debut))}<mark class="${c.libre ? "libre" : ""}">${e(t.texte.slice(debut, fin))}</mark>`;
    i = fin;
  }
  const role = etat.roles[t.qui];
  const lignes = marques.map((c) => `<button class="lien" data-aller="${e(c.ligne.id)}">${LIBELLES[c.ligne.type]}${c.libre ? " sans contrepartie" : ""}<span class="vu">, tour ${t.n}, voir dans le registre</span></button>`).join("");
  return `<div class="replique" id="tour-${t.n}" data-n="${t.n}" tabindex="-1"><b>${t.n}. ${e(t.qui)}${role ? `, ${role}` : ""}${t.temps !== null ? ` · ${horloge(t.temps)}` : ""}</b><p translate="no" lang="${langueEchange()}">${html}${e(t.texte.slice(i))}</p>${lignes ? `<div class="liens">${lignes}</div>` : ""}${role ? `<button id="ajouter-${t.n}" class="plus" data-ajouter aria-label="Ajouter le tour ${t.n} au registre">+</button>` : ""}</div>`;
}

/** Montre une ligne du registre ou une réplique, où qu'elle soit, et y place le focus. */
function viser(id: string): void {
  const z = document.getElementById(id);
  if (!z) return;
  const dejaLa = vue === "registre";
  montrerVue("registre");
  montrerCote(id.startsWith("tour-") ? "texte" : "registre");
  z.focus({ preventScroll: true });
  z.scrollIntoView({ behavior: calme() || !dejaLa ? "auto" : "smooth", block: "center" });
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
    ouvertes.add(id);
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

const source = $<HTMLTextAreaElement>("#source");
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === "file:";
type ModeSaisie = "ollama" | "copie";
let brouillon: { t: Transcription; roles: Roles; anon: Anonymisation; ajouts: string[]; gardes: string[] } | null = null;
let mode: ModeSaisie = LOCAL && location.protocol !== "file:" ? "ollama" : "copie";
let enCours: AbortController | null = null;

const signaler = (texte: string) => { $("#erreur").textContent = texte; $("#erreur").hidden = !texte; if (texte) $("#erreur").scrollIntoView({ block: "nearest" }); };

const FORMATS: Record<Format, string> = { "e-mails": "Fil d'e-mails reconnu, remis dans l'ordre", WhatsApp: "Discussion WhatsApp reconnue", transcription: "Transcription lue" };
function lireSource(): void {
  const { transcription: t, format } = lireTexte(source.value);
  $("#format").textContent = t.interlocuteurs.length < 2 ? "" : `${FORMATS[format]} : ${pluriel(t.tours.length, format === "transcription" ? "réplique" : "message")}, ${pluriel(t.interlocuteurs.length, "interlocuteur")}.`;
  const memes = brouillon && t.interlocuteurs.join() === brouillon.t.interlocuteurs.join();
  signaler(source.value.trim().length > 40 && t.interlocuteurs.length < 2 ? "Il faut au moins deux interlocuteurs, sous la forme « Nom : texte », une réplique par ligne." : "");
  brouillon = t.interlocuteurs.length < 2 ? null : { t, roles: memes ? brouillon!.roles : devinerRoles(t), anon: anonymiser(t), ajouts: [], gardes: [] };
  afficherSuite();
}

function afficherSuite(): void {
  $("#suite").hidden = !brouillon;
  source.rows = brouillon ? 5 : 8;
  if (!brouillon) return;
  const { t, roles, anon, gardes } = brouillon;
  $("#interlocuteurs").innerHTML = `<legend>Qui est de quel côté ?</legend>` + t.interlocuteurs.map((n, i) => `<label for="qui-${i}"><span>${e(n)}</span><select id="qui-${i}" data-qui="${i}">${options([["vendeur", "Vend"], ["acheteur", "Achète"], ["", "À ignorer"]], roles[n] ?? "")}</select></label>`).join("");
  $("#resume-masques").textContent = `${pluriel(anon.masques.length, "élément")} masqué${anon.masques.length > 1 ? "s" : ""} avant tout envoi${anon.douteux.length ? `, ${anon.douteux.length} à vérifier` : ""}`;
  $("#masques").innerHTML = anon.masques.map((m) => `<button class="puce" aria-pressed="true" data-demasquer="${e(m.original)}">${e(m.original)} <span>${e(m.jeton)}</span></button>`).join("")
    + [...anon.douteux, ...gardes].map((d) => `<button class="puce" aria-pressed="false" data-masquer="${e(d)}">${e(d)} <span>en clair</span></button>`).join("");
  $("#modes").innerHTML = ([["ollama", "Sur mon ordinateur"], ["copie", "Dans mon assistant"]] as [ModeSaisie, string][])
    .map(([m, l]) => `<button id="mode-${m}" data-choix="${m}" aria-pressed="${mode === m}">${l}</button>`).join("");
  for (const z of document.querySelectorAll<HTMLElement>("[data-mode]")) z.hidden = z.dataset["mode"] !== mode;
  const accord = $<HTMLInputElement>("#accord").checked;
  for (const z of document.querySelectorAll<HTMLButtonElement | HTMLTextAreaElement>("[data-accord]")) z.disabled = !accord || (mode === "ollama" && !LOCAL);
  if (mode === "ollama" && $<HTMLDetailsElement>("#bloc-ia").open) void chercherModeles();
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
      ouvrir({ titre: s.titre, date: s.date ?? "", provenance: "Analyse rouverte, citations revérifiées.", t: s.transcription, roles: s.roles, registre: s.registre, mandat: s.mandat, accord: s.accord, exemple: null, ...(s.relecture ? { relecture: s.relecture } : {}) });
    } else if (estNego(v)) chargerNego(v);
    else throw new Error("Fichier non reconnu. Attendu : nego/1 ou une analyse DÉBRIEF.");
  } catch (x) {
    const m = x instanceof Error ? x.message : String(x);
    if (accueil()) signaler(m); else annoncer(m);
  }
}

function chargerNego(v: unknown): void {
  const { nego, avertissements } = lireNego(v);
  if (estJournal(nego) || (accueil() && brouillon && nego.coups.length)) {
    const reel = accueil() && brouillon ? { t: brouillon.t, roles: brouillon.roles } : null;
    const { t, roles, registre } = importerJournal(nego, reel);
    ouvrir({ titre: "Journal MANDAT", date: aujourdhui(), provenance: reel ? "Journal confronté à votre transcription." : "Transcription reconstituée à partir du journal : elle n'a pas été confrontée à l'échange réel.", t, roles, registre, mandat: Object.keys(nego.positions).length ? nego : null, exemple: null });
  } else {
    if (!demarre) throw new Error("C'est un mandat : ouvrez d'abord un échange, puis ajoutez le mandat depuis l'onglet « Suite ».");
    corriger((r) => rattacher(r, nego));
    etat.mandat = nego;
    delete etat.accord;
    afficher();
    montrerVue("resultat");
    montrerEcran(true);
    window.scrollTo({ top: 0 });
    $("#titre-autopsie").tabIndex = -1;
    ($("#bloc-autopsie").hidden ? $("#titre") : $("#titre-autopsie")).focus();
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
  const z = cible(ev, "button, [data-aller], [data-tour], [data-accueil]");
  if (!z) return;
  const d = z.dataset;
  const id = z.closest<HTMLElement>("[data-ligne]")?.dataset["ligne"];
  const critere = z.closest<HTMLElement>("[data-critere]")?.dataset["critere"];
  if (critere && d["note"]) noter(critere, (x) => { if (d["note"] === "auto") delete x.note; else x.note = z.getAttribute("aria-pressed") === "true" ? null : (Number(d["note"]) as Note); });
  else if (critere && "oterCritere" in d) { const r = relecture(), nom = critere.slice(6); r.criteres = r.criteres.filter((x) => x !== nom); for (const c of ROLES) delete r.notes[`${c}:${critere}`]; equipe.criteres = [...r.criteres]; afficher(); $("#ajout-critere").focus(); }
  else if (d["oterMot"]) { const r = relecture(); r.mots = r.mots.filter((x) => x !== d["oterMot"]); equipe.mots = [...r.mots]; afficher(); $("#ajout-mot").focus(); }
  else if ("accueil" in d) { ev.preventDefault(); allerAccueil(); }
  else if (d["vue"]) montrerVue(d["vue"] as Vue);
  else if (d["vers"]) { montrerVue(d["vers"] as Vue); window.scrollTo({ top: 0 }); $(`#onglet-${d["vers"]}`).focus({ preventScroll: true }); }
  else if (d["cote"]) montrerCote(d["cote"] as "registre" | "texte");
  else if ("modifier" in d && id) { if (!ouvertes.delete(id)) ouvertes.add(id); afficher(); if (ouvertes.has(id)) document.getElementById(`type-${id}`)?.focus({ preventScroll: true }); }
  else if (d["exemple"]) { camp = "vendeur"; ouvrir(depuisCas(EXEMPLES.find((x) => x.cas.id === d["exemple"])!)); }
  else if (d["camp"]) { camp = d["camp"] as Role; afficher(); }
  else if (d["aller"]) viser(`ligne-${d["aller"]}`);
  else if (d["tour"]) viser(`tour-${d["tour"]}`);
  else if ("supprimer" in d && id) {
    const rang = etat.registre.lignes.findIndex((l) => l.id === id);
    corriger((r) => { r.lignes = r.lignes.filter((l) => l.id !== id); for (const l of r.lignes) l.contre = l.contre.filter((k) => k !== id); });
    const suivante = etat.registre.lignes[Math.min(rang, etat.registre.lignes.length - 1)];
    (suivante ? $(`#ligne-${CSS.escape(suivante.id)}`) : $("#titre-registre")).focus({ preventScroll: true });
    annoncer("Ligne retirée. « Annuler la dernière correction » la remet.");
  }
  else if ("ajouter" in d) { const t = etat.t.tours[Number(z.closest<HTMLElement>(".replique")!.dataset["n"]) - 1]!; ajouterLigne({ tour: t.n, debut: 0, fin: t.texte.length, texte: t.texte }); }
  else if ("rejets" in d) { rejetsOuverts = !rejetsOuverts; afficherControle(); }
  else if ("tester" in d) {
    const faux = { type: "concession", partie: camp, enjeu: null, mode: "aucune", citation: "Je vous accorde 15 % de remise supplémentaire." };
    rejetsOuverts = true;
    corriger((r) => { const v = verifier({ lignes: [faux] }, etat.t, etat.roles); r.rejets.push(...v.rejets); r.proposees++; });
  }
  else if ("enjeuAjouter" in d) corriger((r) => { creerEnjeu(r, "Nouvel enjeu", "EUR"); });
  else if ("facteurOter" in d) { const i = Number(z.closest<HTMLElement>("[data-enjeu]")!.dataset["enjeu"]), j = Number(z.closest<HTMLElement>("[data-facteur]")!.dataset["facteur"]); corriger((r) => { r.enjeux[i]!.facteurs.splice(j, 1); }); }
  else if ("mandatExemple" in d) chargerNego(fournir(structuredClone(mandatExemple)));
  else if (d["accordOter"]) { const { [d["accordOter"]]: _, ...reste } = etat.accord ?? {}; etat.accord = reste; afficher(); }
  else if (d["export"]) void exporter(d["export"]);
  else if (d["crLangue"]) { langue = d["crLangue"] as Langue; afficherCompteRendu(); }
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
  if ("motCritere" in z.dataset) noter(z.closest<HTMLElement>("[data-critere]")!.dataset["critere"]!, (x) => { if (z.value.trim()) x.mot = z.value.trim(); else delete x.mot; });
  else if (id && z.dataset["champ"]) modifier(id, z.dataset["champ"], z.value);
  else if (id && z.dataset["manque"]) completer(id, Number(z.dataset["manque"]), z.value);
  else if (z.dataset["e"]) modifierEnjeu(z);
  else if (z.dataset["qui"] && brouillon) { brouillon.roles = { ...brouillon.roles, [brouillon.t.interlocuteurs[Number(z.dataset["qui"])]!]: (z.value || null) as Role | null }; afficherSuite(); document.getElementById(z.id)?.focus(); }
  else if (z.id === "nom") { etat.titre = z.value.trim() || "Négociation"; afficher(); }
  else if (z.id === "date") etat.date = z.value;
  else if (z.dataset["accord"]) saisirAccord(Number(z.dataset["accord"]), z.value);
});
document.addEventListener("keydown", (ev) => {
  const z = ev.target as HTMLElement;
  if (ev.key === "Enter" && z.matches("#registre input, #enjeux input")) z.blur();
  if (z.matches("[role=tab]")) {
    const i = VUES.indexOf(vue), n = VUES.length;
    const v = ev.key === "ArrowRight" ? VUES[(i + 1) % n] : ev.key === "ArrowLeft" ? VUES[(i + n - 1) % n] : ev.key === "Home" ? VUES[0] : ev.key === "End" ? VUES[n - 1] : undefined;
    if (v) { ev.preventDefault(); montrerVue(v); $(`#onglet-${v}`).focus(); }
  }
  if (ev.key.toLowerCase() === "z" && (ev.metaKey || ev.ctrlKey) && !ev.shiftKey && !z.matches("input, textarea")) { ev.preventDefault(); annuler(); }
});
document.addEventListener("submit", (ev) => {
  const z = ev.target as HTMLFormElement, quoi = z.dataset["ajout"] as "criteres" | "mots" | undefined;
  if (!quoi) return;
  ev.preventDefault();
  const champ = z.querySelector("input")!, v = champ.value.trim(), r = relecture();
  if (!v) return;
  if (r[quoi].length >= 12) { annoncer("Douze ajouts au plus : retirez-en un d'abord."); return; }
  if (!r[quoi].some((x) => x.toLowerCase() === v.toLowerCase())) r[quoi].push(v);
  equipe[quoi] = [...r[quoi]];
  champ.value = "";
  aGarder ||= !etat.exemple;
  afficher();
  annoncer(quoi === "criteres" ? `Critère ajouté : ${v}.` : `«\u00a0${v}\u00a0» est suivi.`);
});
$("#moments").addEventListener("toggle", (ev) => { const z = ev.target as HTMLDetailsElement, id = z.dataset["rejouer"]; if (id) { if (z.open) rejoues.add(id); else rejoues.delete(id); } }, true);
$("#moments").addEventListener("input", (ev) => {
  const z = ev.target as HTMLTextAreaElement, id = z.closest<HTMLElement>("[data-rejouer]")?.dataset["rejouer"], c = analyse.lignes.find((x) => x.ligne.id === id);
  if (!id || !c) return;
  const r = relecture();
  if (z.value.trim()) r.reprises[id] = z.value; else delete r.reprises[id];
  aGarder ||= !etat.exemple;
  document.getElementById(`controles-${id}`)!.innerHTML = controles(c, z.value);
});
document.addEventListener("selectionchange", lireSelection);
$("#citer").addEventListener("pointerdown", (ev) => { ev.preventDefault(); if (selection) { const s = selection; getSelection()?.removeAllRanges(); ajouterLigne(s); } });
$("#annuler").addEventListener("click", annuler);
$("#compte-rendu").addEventListener("input", relierMessagerie);
$("#copier-cr").addEventListener("click", async () => annoncer((await copier($<HTMLTextAreaElement>("#compte-rendu").value)) ? "Message copié." : "Copie refusée par le navigateur."));

$("#nouvelle").addEventListener("click", allerAccueil);
$("#revenir").addEventListener("click", () => { enCours?.abort(); montrerEcran(true); window.scrollTo({ top: 0 }); $("#titre").focus({ preventScroll: true }); });
$("#bloc-ia").addEventListener("toggle", afficherSuite);
addEventListener("beforeunload", (ev) => { if (aGarder) ev.preventDefault(); });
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
document.addEventListener("drop", (ev) => { ev.preventDefault(); const f = ev.dataTransfer?.files[0]; if (f) void lireFichier(f, false); });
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
$("#regles").addEventListener("click", () => { const b = brouillon!; finir(verifier(reperer(b.t, b.roles), b.t, b.roles, "regles"), langueDe(b.t) === "en" ? "Cet échange semble être en anglais. Le repérage sans IA ne lit que le français : faites-le lire par une IA, ou remplissez le registre." : "Repérage par règles, sans IA : à relire."); });
$("#vide").addEventListener("click", () => finir({ enjeux: [], lignes: [], rejets: [], proposees: 0 }, "Registre tenu à la main."));

const nomFichier = () => etat.titre.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "negociation";
async function exporter(quoi: string): Promise<void> {
  try {
    if (quoi === "md") annoncer((await copier(traduireLignes(enMarkdown(etat.registre, etat.t, etat.mandat, etat.accord)))) ? "Registre copié en Markdown." : "Copie refusée par le navigateur.");
    else if (quoi === "fiche") await enregistrer(`${nomFichier()}-progression.html`, pageProgression({ titre: etat.titre, date: etat.date ? new Date(`${etat.date}T12:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "sans date", verdict: verdict(), a: analyse, t: etat.t, mandat: etat.mandat, role: camp, grille: { criteres: listeCriteres(camp), notes: notesDe(etat.relecture, camp) }, reprises: etat.relecture?.reprises ?? {} }), "text/html");
    else if (quoi === "csv") await enregistrer(`${nomFichier()}-registre.csv`, registreCsv(analyse, etat.t), "text/csv");
    else if (quoi === "nego") await enregistrer("debrief-nego1.json", JSON.stringify(exporterNego(etat.registre, etat.t, etat.mandat), null, 2), "application/json");
    else {
      const s: Session = { schema: "debrief/1", titre: etat.titre, ...(etat.date ? { date: etat.date } : {}), transcription: etat.t, roles: etat.roles, registre: etat.registre, mandat: etat.mandat, accord: etat.accord, ...(etat.relecture ? { relecture: etat.relecture } : {}) };
      await enregistrer(`analyse-debrief-${nomFichier()}.json`, JSON.stringify(s, null, 2), "application/json");
      aGarder = false;
      annoncer("Analyse enregistrée. Rouvrez ce fichier ici ou dans le suivi.");
    }
  } catch { annoncer("Enregistrement annulé."); }
}

let largeur = 0;
const observateur = new ResizeObserver(([z]) => { const l = Math.round(z!.contentRect.width); if (l !== largeur) { largeur = l; tracer(); } });
$("#exemples").innerHTML = EXEMPLES.map((x) => `<button data-exemple="${x.cas.id}"><b>${x.nom}</b><span>${x.accroche}</span></button>`).join("");
installerAide(AIDE);
installerPalette(() => {
  const aller = (nom: string, v: Vue, mots = ""): Commande => ({ nom, mots, groupe: "Aller à", faire: () => { montrerEcran(true); montrerVue(v); window.scrollTo({ top: 0 }); $(`#onglet-${v}`).focus({ preventScroll: true }); } });
  const ici = !accueil();
  return [
    ...(ici ? [
      aller("Résultat", "resultat", "verdict frise coûteux rejouer"), aller("Registre", "registre", "corriger lignes"), aller("Méthode", "methode", "grille critères parole questions sujets"), aller("Message à l'autre partie", "message", "compte rendu récapitulatif"), aller("Enregistrer, préparer la suite", "suite", "export pareto"),
      { nom: `Voir le côté ${camp === "vendeur" ? "acheteur" : "vendeur"}`, mots: "camp", faire: () => { camp = camp === "vendeur" ? "acheteur" : "vendeur"; afficher(); } },
      { nom: "Copier le message", mots: "compte rendu", faire: () => $("#copier-cr").click() }, { nom: "Enregistrer l'analyse", mots: "fichier sauvegarder", faire: () => void exporter("session") }, { nom: "Fiche de progression", mots: "imprimer coaching", faire: () => void exporter("fiche") }, { nom: "Tableau Excel du registre", mots: "csv", faire: () => void exporter("csv") },
      { nom: "Préparer la prochaine négociation", mots: "pareto", faire: () => $("#suivante").click() }, { nom: "Annuler la dernière correction", faire: annuler }, { nom: "Nouvelle analyse", faire: allerAccueil },
    ] as Commande[] : [{ nom: "Ouvrir un fichier", mots: "importer transcription", faire: () => $("#ouvrir").click() }, ...(demarre ? [{ nom: "Revenir à l'analyse en cours", faire: () => $("#revenir").click() }] : [])]),
    { nom: "Suivi de plusieurs négociations", mots: "équipe tableau", groupe: "Aller à", faire: () => { location.href = "suivi.html"; } },
    ...EXEMPLES.map((x): Commande => ({ nom: x.nom, groupe: "Exemples", faire: () => { camp = "vendeur"; ouvrir(depuisCas(x)); } })),
    ...(ici ? etat.t.tours.map((t): Commande => ({ nom: t.texte.length > 90 ? `${t.texte.slice(0, 88)}…` : t.texte, mots: t.texte, telQuel: true, groupe: "Échange", note: `${t.qui}, tour ${t.n}`, faire: () => viser(`tour-${t.n}`) })) : []),
  ];
});
// Un exemple pas encore modifié est rechargé dans l'autre langue ; le travail de la personne, lui, reste tel quel.
addEventListener("langue", () => {
  langue = langueEcran();
  const x = EXEMPLES.find((q) => q.cas.id === etat.exemple);
  if (x && !historique.length && !etat.relecture) etat = depuisCas(x);
  if (demarre) { afficher(); tracer(); }
});
montrerCote("registre");
montrerVue("resultat");
observateur.observe($("#frise"));
if (location.hash === "#journal") chargerNego(structuredClone(journalExemple));
else if (location.hash === "#exemple") ouvrir(depuisCas(EXEMPLES[0]!));
else montrerEcran(false);

/* ---------- D'un outil à l'autre ---------- */

$("#suivante").addEventListener("click", () => {
  if (!enjeuxSuivants(analyse, camp).length) { annoncer("Aucun enjeu n'a bougé : rien à préparer à partir de cet échange."); return; }
  const csv = tableauSuivant(analyse, camp);
  aGarder = false; // la personne quitte la page de son plein gré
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

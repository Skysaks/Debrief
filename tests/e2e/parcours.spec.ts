// Parcours détaillés sur le fichier construit : corrections, chiffrage, saisie, imports, texte hostile. Ollama est simulé.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ACCUEIL = new URL("../../dist/debrief.html", import.meta.url).href, PAGE = `${ACCUEIL}#exemple`;
const cas = JSON.parse(readFileSync(new URL("../../donnees/cas/05-site-web.json", import.meta.url), "utf8")) as { transcription: string[]; extraction: { enjeux: unknown[]; lignes: unknown[] } };
const texte = cas.transcription.join("\n");

let erreurs: string[] = [];
test.beforeEach(async ({ page }) => {
  erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  // Sans Ollama sur la machine, le navigateur consigne la connexion refusée : c'est attendu.
  page.on("console", (m) => { if (m.type() === "error" && !`${m.text()} ${m.location().url}`.includes("127.0.0.1:11434")) erreurs.push(m.text()); });
});
test.afterEach(() => expect(erreurs).toEqual([]));

const titre = async (p: Page) => (await p.locator("#titre").innerText()).replace(/\u00a0/g, " ");
/** Deux adresses qui ne diffèrent que par l'ancre ne rechargent pas la page. */
const aller = async (p: Page, url = PAGE) => { await p.goto("about:blank"); await p.goto(url); };
const exemple = async (p: Page, id: string) => { if (await p.isVisible("#nouvelle")) await p.click("#nouvelle"); await p.click(`[data-exemple='${id}']`); };
const onglet = (p: Page, v: string) => p.click(`#onglet-${v}`);
const saisir = async (p: Page, sel: string, v: string) => { await p.fill(sel, v); await p.press(sel, "Enter"); };

test("corriger une ligne recalcule aussitôt, et s'annule", async ({ page }) => {
  await aller(page);
  const depart = "12 480 € cédés, dont 9 600 € sans rien en retour.";
  expect(await titre(page)).toBe(depart);
  await onglet(page, "registre");
  await page.selectOption("#contre-L2", "L6");
  expect(await titre(page)).toBe("12 480 € cédés, dont 5 280 € sans rien en retour.");
  await expect(page.locator("#vocal")).toContainText("5\u202f280");
  await page.click("#modifier-L4");
  await expect(page.locator("#type-L4")).toBeFocused();
  await page.selectOption("#type-L4", "offre");
  expect(await titre(page)).toBe("10 080 € cédés, dont 2 880 € sans rien en retour.");
  await page.click("#annuler");
  await page.click("#annuler");
  expect(await titre(page)).toBe(depart);
  await page.click("#modifier-L5");
  await saisir(page, "#valeur-L5", "36");
  expect(await titre(page)).toBe("11 040 € cédés, dont 9 600 € sans rien en retour.");
});

test("une donnée manquante est réclamée, puis le coût apparaît", async ({ page }) => {
  await aller(page);
  await exemple(page, "03-transport");
  await onglet(page, "registre");
  await expect(page.locator("#registre .cout.rien")).toHaveCount(3);
  await saisir(page, "#manque-L2-0", "1 200");
  expect(await titre(page)).toBe("4 800 € cédés, sans rien en retour.");
  await saisir(page, "#manque-L6-0", "74 400");
  await saisir(page, "#manque-L6-0", "5");
  expect(await titre(page)).toBe("4 952,88 € cédés, dont 4 800 € sans rien en retour.");
});

test("copier / coller : accord obligatoire, réponse illisible signalée, citation fausse rejetée", async ({ page }) => {
  await aller(page);
  await page.click("#nouvelle");
  await page.fill("#source", texte);
  await page.click("#bloc-ia > summary");
  await page.click("[data-choix=copie]");
  await expect(page.locator("#copier-prompt")).toBeDisabled();
  await page.check("#accord");
  await page.fill("#reponse", "désolé");
  await expect(page.locator("#erreur")).toBeVisible();
  await page.fill("#reponse", JSON.stringify(cas.extraction).replace("On fera comme", "On va faire comme"));
  await expect(page.locator("#controle .rejet")).toHaveCount(1);
  expect(await titre(page)).toBe("360 € cédés, sans rien en retour.");
});

test("Ollama : le prompt part masqué, le registre revient en clair", async ({ page }) => {
  let recu = "";
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  await page.route("http://127.0.0.1:11434/**", async (r) => {
    if (r.request().url().endsWith("/api/tags")) return r.fulfill({ headers: cors, json: { models: [{ name: "gemma4:12b" }] } });
    recu = r.request().postData() ?? "";
    return r.fulfill({ headers: cors, json: { message: { content: JSON.stringify(cas.extraction) } } });
  });
  await aller(page);
  await page.click("#nouvelle");
  await page.fill("#source", texte);
  await page.click("#bloc-ia > summary");
  await page.click("[data-choix=ollama]");
  await page.check("#accord");
  await page.click("#lancer");
  await expect(page.locator("#accueil")).toBeHidden();
  expect(await titre(page)).toBe("960 € cédés, sans rien en retour.");
  expect(recu).toContain("T1 VENDEUR");
  expect(recu).not.toMatch(/Théo|Claire/);
});

test("saisie manuelle seule, avec un texte hostile", async ({ page }) => {
  await aller(page);
  await page.click("#nouvelle");
  await page.fill("#source", 'Anne : <img src=x onerror="document.title=1"> 100 euros & "ok"\nMarc : <script>1</script> oui 90 euros\nAnne : a\nMarc : b');
  await page.click("#vide");
  await onglet(page, "registre");
  if (await page.isVisible("#montrer-texte")) await page.click("#montrer-texte");
  await page.click("#tour-1 [data-ajouter]");
  await expect(page.locator(".entree")).toHaveCount(1);
  await expect(page.locator("main img, main script")).toHaveCount(0);
  await expect(page).toHaveTitle(/DÉBRIEF$/);
});

test("fichiers : analyse rouverte, journal MANDAT, mandat, export commun", async ({ page }) => {
  const fichier = (n: string) => new URL(`../../donnees/nego/${n}`, import.meta.url).pathname;
  await aller(page);
  const enregistre = page.waitForEvent("download");
  await onglet(page, "suite");
  await page.click("[data-export=session]");
  const sortie = join(tmpdir(), `debrief-${test.info().project.name}.json`);
  await (await enregistre).saveAs(sortie);
  await page.click("#nouvelle");
  await page.setInputFiles("#fichier", sortie);
  await expect(page.locator("#provenance")).toContainText("rouverte");
  await page.click("#nouvelle");
  await page.setInputFiles("#fichier", fichier("journal-mandat.json"));
  await expect(page.locator("#titre")).toContainText("tous échangés");
  await exemple(page, "06-traiteur");
  await page.click("#nouvelle");
  await page.setInputFiles("#fichier", fichier("mandat-pareto.json"));
  await expect(page.locator("#faits")).toContainText("points d'utilité");
  await expect(page.locator("#moments")).toContainText("le mandat exigeait en échange");
  const exporte = page.waitForEvent("download");
  await onglet(page, "suite");
  await page.click("[data-export=nego]");
  expect(JSON.parse(readFileSync((await (await exporte).path())!, "utf8")).schema).toBe("nego/1");
});

test("l'accord signé face au mandat : terme corrigé, recalcul, retour à ce qui a été dit", async ({ page }) => {
  await aller(page);
  await expect(page.locator("#titre-autopsie")).toHaveText(/Signé sous votre réserve, alors qu'un accord à 39 existait/);
  await page.selectOption("#accord-1", "36");
  await expect(page.locator("#titre-autopsie")).not.toHaveText(/Signé sous/);
  await expect(page.locator("#autopsie .ecarts")).toHaveCount(0);
  await page.click("[data-accord-oter=duree]");
  await expect(page.locator("#titre-autopsie")).toHaveText(/Signé sous votre réserve/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await exemple(page, "03-transport");
  await expect(page.locator("#bloc-autopsie")).toBeHidden();
});

test("un fil d'e-mails collé donne une analyse, un message à envoyer et une fiche", async ({ page }) => {
  await aller(page);
  await expect(page.locator("#compte-rendu")).toHaveValue(/Ce dont nous avons convenu/);
  await onglet(page, "message");
  await page.click("[data-langue=en]");
  await expect(page.locator("#compte-rendu")).toHaveValue(/What we agreed/);
  await page.click("#nouvelle");
  await page.fill("#source", "D'accord, je signe à 38 euros par licence.\n\nJulien\n\nLe mar. 3 mars 2026 à 10:12, Camille Roux <camille@orvane.example> a écrit :\n\n> Je peux descendre à 40 euros par licence.\n");
  await expect(page.locator("#format")).toContainText("Fil d'e-mails reconnu");
  await aller(page);
  await onglet(page, "suite");
  await page.fill("#nom", "Orvane, renouvellement");
  await page.press("#nom", "Tab");
  const attente = page.waitForEvent("download");
  await page.click("[data-export=fiche]");
  const f = await attente;
  expect(f.suggestedFilename()).toBe("orvane-renouvellement-progression.html");
  await page.goto("about:blank");
  await page.setContent(readFileSync((await f.path())!, "utf8"));
  await expect(page.locator("h1")).toContainText("sans rien en retour");
});

test("une analyse enregistrée s'ouvre dans le suivi, avec sa date", async ({ page }) => {
  await aller(page);
  await onglet(page, "suite");
  await page.fill("#date", "2026-12-24");
  const attente = page.waitForEvent("download");
  await page.click("[data-export=session]");
  const f = await (await attente).path();
  await page.goto(ACCUEIL.replace("debrief.html", "suivi.html"));
  await expect(page.locator(".ligne-nego")).toHaveCount(8);
  await page.setInputFiles("#fichiers", [{ name: "licences.json", mimeType: "application/json", buffer: readFileSync(f) }, { name: "autre.json", mimeType: "application/json", buffer: Buffer.from("{}") }]);
  await expect(page.locator(".ligne-nego")).toHaveCount(1);
  await expect(page.locator(".ligne-nego")).toContainText("24 déc. 2026");
  await expect(page.locator("#erreur")).toContainText("autre.json");
  expect((await page.locator("#titre").innerText()).replace(/\u00a0/g, " ")).toBe("12 480 € cédés, dont 77 % sans rien en retour.");
  await page.click("[data-oter]");
  await expect(page.locator(".ligne-nego")).toHaveCount(0);
});

test("coller un échange, voir l'analyse, préparer la suivante", async ({ page }) => {
  await aller(page);
  await page.click("#nouvelle");
  await page.fill("#source", "Nora : Le contrat est à 900 euros par mois, sur 24 mois.\nPaul : C'est trop.\nNora : Je peux descendre à 850 euros.\nPaul : 850 euros, ça marche. Nous payons à 60 jours.\nNora : Je vous envoie le contrat demain.");
  await page.click("#regles");
  expect(await titre(page)).toBe("1 200 € cédés, sans rien en retour.");
  const attente = page.waitForEvent("download");
  await onglet(page, "suite");
  await page.click("#suivante");
  const csv = readFileSync((await (await attente).path())!, "utf8");
  expect(csv).toContain("Prix;€/mois;900;850;5;;");
});

test("en ligne : reçoit une négociation du copilote, avec son mandat, une seule fois", async ({ page }) => {
  const html = readFileSync(new URL("../../dist/debrief.html", import.meta.url), "utf8");
  await page.route("https://skysaks.github.io/**", (r) => r.fulfill({ contentType: "text/html", body: html }));
  const lire = (f: string) => JSON.parse(readFileSync(new URL(`../../donnees/nego/${f}`, import.meta.url), "utf8")) as unknown;
  await page.goto("https://skysaks.github.io/Debrief/");
  await page.evaluate(([echange, mandat]) => localStorage.setItem("passage/1", JSON.stringify({ pour: "debrief", le: Date.now(), contenu: { titre: "Distrimode", echange, mandat } })), [lire("journal-mandat.json"), lire("mandat-licences.json")]);
  await page.reload();
  await expect(page.locator("#nom")).toHaveValue("Distrimode");
  await expect(page.locator("#etat-mandat")).toContainText("Mandat chargé");
  expect(await page.evaluate(() => localStorage.getItem("passage/1"))).toBeNull();
  await page.reload();
  await expect(page.locator("#nom")).not.toHaveValue("Distrimode");
  // Vers PARETO : dépôt puis navigation, sans rien dans l'adresse.
  await exemple(page, "01-licences");
  await onglet(page, "suite");
  await page.click("#suivante");
  await page.waitForURL("https://skysaks.github.io/Pareto/");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("passage/1")!).pour)).toBe("pareto");
});

test("méthode : grille corrigée, critère et mot ajoutés, moment rejoué, tout revient du fichier et va dans le suivi", async ({ page }) => {
  await aller(page);
  await onglet(page, "methode");
  await expect(page.locator("#titre-parole")).toContainText("% des mots");
  const l = page.locator("[data-critere=contrepartie]");
  await expect(l.locator("[data-note='0']")).toHaveAttribute("aria-pressed", "true");
  await l.locator("[data-note='1']").click();
  await expect(l.locator("[data-note='1']")).toHaveAttribute("aria-pressed", "true");
  await expect(l.locator("[data-note='1']")).toBeFocused();
  await expect(l).toContainText("Reprendre la proposition : à travailler");
  await l.locator("summary").click();
  await saisir(page, "[data-critere=contrepartie] input", "Le client partait");
  await saisir(page, "#ajout-critere", "Citer une référence");
  await expect(page.locator("#grille li")).toHaveCount(9);
  await saisir(page, "#ajout-mot", "formation");
  await expect(page.locator("#sujets")).toContainText("formation");
  await page.locator("#sujets [data-tour]").first().click();
  await expect(page.locator("#vue-registre")).toBeVisible();

  await onglet(page, "resultat");
  await page.locator(".rejouer summary").first().click();
  await page.locator(".rejouer textarea").first().fill("Bon, 38 euros.");
  await expect(page.locator(".controles").first()).toContainText("Aucune condition");
  await expect(page.locator(".controles").first()).toContainText("Vous cédez plus qu'à l'époque");
  await page.locator(".rejouer textarea").first().fill("Si vous passez à 24 mois, je peux aller à 41 euros.");
  await expect(page.locator(".controles").first()).toContainText("La condition vient avant le chiffre");

  await onglet(page, "suite");
  const garder = async (quoi: string) => { const [f] = await Promise.all([page.waitForEvent("download"), page.click(`[data-export=${quoi}]`)]); return (await f.path())!; };
  const fiche = readFileSync(await garder("fiche"), "utf8"), session = readFileSync(await garder("session"));
  expect(fiche).toContain("Le client partait");
  expect(fiche).toContain("Si vous passez à 24 mois");
  await aller(page, ACCUEIL);
  await page.setInputFiles("#fichier", { name: "a.json", mimeType: "application/json", buffer: session });
  await expect(page.locator(".rejouer summary").first()).toContainText("Votre nouvelle réponse");
  await onglet(page, "methode");
  await expect(page.locator("[data-critere=contrepartie] input")).toHaveValue("Le client partait");
  await expect(page.locator("#grille li")).toHaveCount(9);
  await page.goto(new URL("../../dist/suivi.html", import.meta.url).href);
  await page.setInputFiles("#fichiers", { name: "a.json", mimeType: "application/json", buffer: session });
  await expect(page.locator("#methode .constat")).toHaveCount(8); // le critère ajouté n'a pas de note : il n'y compte pas
  await expect(page.locator("#methode .constat", { hasText: "Échanger ce qui est cédé" })).toContainText("0 sur 1");
});

test("Ctrl + K : aller à un onglet, retrouver une phrase de l'échange", async ({ page }) => {
  await aller(page);
  await page.keyboard.press("ControlOrMeta+k");
  await page.keyboard.type("budget vote");
  await expect(page.locator("#palette [aria-selected=true]")).toContainText("Julien, tour 14");
  await page.keyboard.press("Enter");
  await expect(page.locator("#tour-14")).toBeFocused();
  await page.keyboard.press("ControlOrMeta+k");
  await page.keyboard.type("grille");
  await page.keyboard.press("Enter");
  await expect(page.locator("#vue-methode")).toBeVisible();
});

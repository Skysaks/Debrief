// Chaque écran, dans trois modes d'affichage, puis au clavier seul.
import { expect, test, type Page } from "@playwright/test";
import { controlerPages, parcourirAuClavier } from "./a11y.mjs";
import { controlerAnglais } from "./anglais.mjs";

const page_ = (n: string) => new URL(`../../dist/${n}.html`, import.meta.url).href;
const ACCUEIL = page_("debrief"), EXEMPLE = `${ACCUEIL}#exemple`;
const coller = (p: Page) => p.fill("#source", "Nora : Le contrat est à 900 euros par mois, sur 24 mois.\nPaul : Trop cher.\nNora : Je peux descendre à 850 euros.");
const onglet = (v: string) => (p: Page) => p.click(`#onglet-${v}`);

const ETATS: Parameters<typeof controlerPages>[0] = {
  "accueil": { url: ACCUEIL },
  "échange collé, IA dépliée": { url: ACCUEIL, faire: async (p: Page) => { await coller(p); await p.click("#bloc-ia > summary"); } },
  "résultat et frise en tableau": { url: EXEMPLE, faire: (p: Page) => p.click("#bloc-tableau summary") },
  "registre, une ligne ouverte": { url: EXEMPLE, faire: async (p: Page) => { await onglet("registre")(p); await p.click("#modifier-L2"); await p.click("#tester"); } },
  "méthode, note changée et critère ajouté": { saisi: ["Citer une référence"], url: EXEMPLE, faire: async (p: Page) => { await onglet("methode")(p); await p.click("#bloc-questions summary"); await p.click("#note-0-0"); await p.click("#grille details summary"); await p.fill("#ajout-critere", "Citer une référence"); await p.press("#ajout-critere", "Enter"); await p.fill("#ajout-mot", "formation"); await p.press("#ajout-mot", "Enter"); } },
  "moment rejoué": { sansRetour: true, url: EXEMPLE, faire: async (p: Page) => { await p.click(".rejouer summary"); await p.fill(".rejouer textarea", "Bon, je descends à 38 euros."); await p.click(".exemple summary"); } },
  "recherche": { url: EXEMPLE, faire: async (p: Page) => { await p.keyboard.press("ControlOrMeta+k"); await p.keyboard.type("prix"); } },
  "message": { url: EXEMPLE, faire: onglet("message") },
  "suite": { url: EXEMPLE, faire: onglet("suite") },
  "affichage et aide": { url: EXEMPLE, faire: (p: Page) => p.click("[data-aide]") },
  "définition": { url: EXEMPLE, faire: (p: Page) => p.click(".mot") },
  "suivi": { url: page_("suivi") },
};
controlerPages(ETATS);
controlerAnglais(ETATS);

test("au clavier seul : coller, analyser, corriger, changer d'onglet", async ({ page }) => {
  await page.goto(ACCUEIL);
  await page.keyboard.press("Tab");
  await expect(page.locator(".passer")).toBeFocused();
  await page.focus("#source");
  await page.keyboard.insertText("Nora : Le contrat est à 900 euros par mois, sur 24 mois.\nPaul : Trop cher.\nNora : Je peux descendre à 850 euros.");
  await page.focus("#regles");
  await page.keyboard.press("Enter");
  await expect(page.locator("#titre")).toBeFocused();
  await page.focus("#onglet-resultat");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#onglet-registre")).toBeFocused();
  await expect(page.locator("#vue-registre")).toBeVisible();
  await page.focus("#onglet-registre");
  await page.keyboard.press("End");
  await expect(page.locator("#vue-suite")).toBeVisible();
});

test("chaque arrêt de la touche Tab est visible, avec un repère", async ({ page }) => {
  await page.goto(EXEMPLE);
  await page.click("#onglet-registre");
  const vus = await parcourirAuClavier(page);
  expect(vus.length).toBeGreaterThan(20);
  expect(vus.filter((z: { visible: boolean; repere: boolean }) => !z.visible || !z.repere)).toEqual([]);
});

test("les réglages d'affichage tiennent d'une visite à l'autre", async ({ page }) => {
  await page.goto(EXEMPLE);
  const taille = () => page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
  const avant = await taille();
  await page.click("[data-aide]");
  await page.check("[name=taille][value=grande]", { force: true });
  await page.check("[name=theme][value=dark]", { force: true });
  expect(await taille()).toBeCloseTo(avant * 1.2, 1);
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-aide]")).toBeFocused();
  await page.reload();
  expect(await taille()).toBeCloseTo(avant * 1.2, 1);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("dark");
});

test("la frise dit la même chose en tableau, et mène au registre", async ({ page }) => {
  await page.goto(EXEMPLE);
  await page.click("#bloc-tableau summary");
  await expect(page.locator("#tableau-frise tbody tr")).toHaveCount(8);
  await page.click("#tableau-frise [data-aller=L4]");
  await expect(page.locator("#ligne-L4")).toBeFocused();
  await expect(page.locator("#ligne-L4")).toBeInViewport();
});

test("couleurs imposées par le système : les passages cités restent lisibles", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto(EXEMPLE);
  await page.click("#onglet-registre");
  if (await page.isVisible("#montrer-texte")) await page.click("#montrer-texte");
  const illisibles = await page.evaluate(() => [...document.querySelectorAll("mark")].filter((m) => { const s = getComputedStyle(m); return s.color === s.backgroundColor; }).length);
  expect(illisibles).toBe(0);
});

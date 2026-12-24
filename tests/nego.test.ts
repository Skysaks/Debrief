import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { analyser, utilite } from "../src/calcul.ts";
import { transcriptionDuCas, type Cas } from "../src/cas.ts";
import { enjeuxDe, estJournal, exporterNego, importerJournal, lireNego, rattacher } from "../src/nego.ts";
import { proposerPiste } from "../src/pistes.ts";
import { devinerRoles, lireTranscription } from "../src/texte.ts";
import type { Nego } from "../src/types.ts";
import { verifier } from "../src/verifier.ts";

const lire = (f: string) => JSON.parse(readFileSync(new URL(`../donnees/${f}`, import.meta.url), "utf8")) as unknown;
const mandat = () => lireNego(lire("nego/mandat-pareto.json")).nego;
const journal = () => lireNego(lire("nego/journal-mandat.json")).nego;
const traiteur = lire("cas/06-traiteur.json") as Cas;

test("utilités : interpolation linéaire, bornes, choix", () => {
  const u: [number, number][] = [[40, 0], [48, 100]];
  assert.equal(utilite(u, 44), 50);
  assert.equal(utilite(u, 30), 0);
  assert.equal(utilite(u, 60), 100);
  assert.equal(utilite([["lundi", 0], ["le soir même", 100]], "lundi"), 0);
  assert.equal(utilite(u, null), null);
});

test("un mandat PARETO ajoute un coût en points et des pistes tirées du mandat", () => {
  const t = transcriptionDuCas(traiteur), n = mandat();
  const reg = verifier(traiteur.extraction, t, traiteur.roles);
  rattacher(reg, n);
  const a = analyser(reg, t, n);
  // Prix : poids 0,6 ; 48 € vaut 100, 40 € vaut 0. Céder 4 € net coûte 0,6 × 50 = 30 points.
  assert.equal(a.bilans.vendeur.points, 30);
  assert.equal(a.bilans.vendeur.total, 800);
  assert.ok(a.lignes.find((l) => l.ligne.valeur === 43)!.alertes.some((x) => /limite/.test(x)));
  const piste = proposerPiste(a.moments.vendeur[0]!, a, n, new Set());
  assert.equal(piste.source, "mandat");
  assert.equal(piste.texte, "À ce niveau, le mandat exigeait en échange « Retour de la vaisselle : le soir même ».");
  assert.match(proposerPiste(a.moments.vendeur[1]!, a, n, new Set()).texte, /exigée par le mandat, et obtenue/);
});

test("un journal MANDAT devient un registre vérifié", () => {
  const n = journal();
  const { t, registre } = importerJournal(n);
  assert.deepEqual(registre.rejets.map((r) => r.code), ["citation_absente"]);
  const a = analyser(registre, t, n);
  assert.deepEqual(a.lignes.map((l) => [l.ligne.preuve.tour, l.ligne.partie, l.ligne.type, l.ligne.enjeu]), [
    [1, "vendeur", "offre", "prix"], [2, "acheteur", "offre", "prix"], [3, "vendeur", "concession", "prix"], [3, "vendeur", "offre", "acompte"],
    [4, "acheteur", "concession", "prix"], [4, "acheteur", "engagement", "acompte"],
  ]);
  // L'acceptation nue du client l'amène de 9 000 à 9 500 : la concession est retrouvée par le code.
  assert.equal(a.bilans.vendeur.total, 500);
  assert.equal(a.bilans.vendeur.sansContrepartie, 0);
  assert.equal(a.bilans.acheteur.total, 500);
});

test("journal confronté à une transcription : une citation absente est rejetée", () => {
  const n = journal();
  const { registre } = importerJournal(n, { t: transcriptionDuCas(traiteur), roles: traiteur.roles });
  assert.equal(registre.lignes.length, 0);
  assert.ok(registre.rejets.length >= 5);
});

test("fichier PARETO réel : plages, unités abrégées, séries d'offres sans citation", () => {
  const { nego: n } = lireNego({
    schema: "nego/1", devise: "EUR", parties: [{ id: "moi", role: "vendeur" }, { id: "autre", role: "acheteur" }],
    enjeux: [
      { id: "prix", libelle: "Prix par licence", type: "nombre", unite: "€/mois", domaine: [44, 53, 62] },
      { id: "duree", libelle: "Engagement", type: "nombre", unite: "mois", domaine: [12, 24, 36] },
      { id: "paiement", libelle: "Paiement", type: "choix", unite: "", domaine: ["Annuel d'avance", "Mensuel"] },
    ],
    positions: {
      moi: { source: "declare", poids: { prix: 0.5, duree: 0.3, paiement: 0.2 }, utilites: { prix: [[44, 0], [62, 100]], duree: [[12, 0], [36, 100]], paiement: [["Annuel d'avance", 100], ["Mensuel", 0]] }, limites: { prix: { min: 44, max: null } }, reserve: 35 },
      autre: { source: "estime", poids: { prix: 1 }, utilites: { prix: [[44, 100], [62, 0]] }, limites: {}, reserve: 40 },
    },
    contreparties: [{ si: { paiement: "Mensuel" }, alors: { duree: { min: 24 } } }],
    coups: [{ n: 1, partie: "moi", type: "offre", termes: { prix: 62 }, citation: "" }],
  });
  assert.equal(estJournal(n), false);
  assert.equal(enjeuxDe(n)[0]!.unite, "€/licence/mois");
  const t = lireTranscription("Vendeur : On règle à l'année, d'avance.\nClient : Non, au mois.\nVendeur : D'accord, au mois.\nClient : Merci.");
  const reg = verifier({
    enjeux: [{ id: "paiement", libelle: "Paiement", famille: "paiement", type: "choix", depart: "Annuel d'avance", facteurs: [] }],
    lignes: [{ id: "L1", tour: 3, partie: "vendeur", type: "concession", enjeu: "paiement", mode: "vaut", valeur: "Mensuel", citation: "D'accord, au mois." }],
  }, t, devinerRoles(t));
  rattacher(reg, n);
  const a = analyser(reg, t, n);
  assert.equal(a.lignes[0]!.points, 20);
  assert.equal(proposerPiste(a.lignes[0]!, a, n, new Set()).texte, "À ce niveau, le mandat exigeait en échange « Engagement : au moins 24\u00a0mois ».");
});

test("journal MANDAT réel : ses propres coups n'ont pas de citation, le code la cherche dans l'échange", () => {
  const n = journal();
  n.coups = [
    { n: 1, partie: "prestataire", type: "offre", termes: { prix: 10000, acompte: 40 }, citation: "" },
    { n: 2, partie: "client", type: "offre", termes: { prix: 9000, acompte: 20 }, citation: "Je propose 9 000 euros et 20 % d'acompte." },
    { n: 3, partie: "prestataire", type: "concession", termes: { prix: 9500, acompte: 40 }, citation: "" },
    { n: 4, partie: "prestataire", type: "concession", termes: { prix: 9200, acompte: 40 }, citation: "" },
    { n: 5, partie: "prestataire", type: "retrait", termes: {}, citation: "" },
  ];
  // Sans transcription, seules les phrases du client sont prouvées.
  assert.deepEqual(importerJournal(structuredClone(n)).registre.lignes.map((l) => l.partie), ["acheteur", "acheteur"]);
  const t = lireTranscription("Agent : Voici notre offre. Prix : 10 000 €, acompte : 40 %.\nClient : Je propose 9 000 euros et 20 % d'acompte.\nAgent : Nous pouvons aller à 9 500 €.\nClient : Encore un effort.");
  const { registre } = importerJournal(n, { t, roles: { Agent: "vendeur", Client: "acheteur" } });
  const vendeur = registre.lignes.filter((l) => l.partie === "vendeur");
  assert.deepEqual(vendeur.map((l) => [l.preuve.tour, l.type, l.enjeu]), [[1, "offre", "prix"], [1, "offre", "acompte"], [3, "concession", "prix"]]);
  assert.equal(registre.rejets.length, 2); // 9 200 n'a jamais été dit ; la rupture n'a pas de phrase
  assert.equal(analyser(registre, t, n).bilans.vendeur.total, 500);
});

test("export : format respecté, rien d'inventé, relecture possible", () => {
  const t = transcriptionDuCas(traiteur);
  const reg = verifier(traiteur.extraction, t, traiteur.roles);
  const x = exporterNego(reg, t);
  assert.deepEqual(Object.keys(x), ["schema", "devise", "parties", "enjeux", "positions", "contreparties", "coups"]);
  assert.deepEqual(x.positions, {});
  assert.deepEqual(x.coups.map((c) => c.n), x.coups.map((_, i) => i + 1));
  for (const c of x.coups) {
    assert.deepEqual(Object.keys(c), ["n", "partie", "type", "termes", "citation"]);
    assert.ok(t.tours.some((y) => y.texte.includes(c.citation)));
  }
  assert.deepEqual(x.contreparties[0], { si: { prix: 44 }, alors: { vaisselle: "le soir même" } });
  const relu = importerJournal(lireNego(JSON.parse(JSON.stringify(x)) as Nego).nego);
  assert.equal(relu.registre.rejets.length, 0);
});

test("fichiers refusés avec un message clair", () => {
  assert.throws(() => lireNego({ schema: "nego/2" }), /nego\/1/);
  assert.throws(() => lireNego({ schema: "nego/1", devise: "USD" }), /USD/);
  const n = { ...mandat() };
  n.positions["traiteur"]!.poids = { prix: 0.6, vaisselle: 0.6 };
  assert.match(lireNego(n).avertissements[0]!, /1\.200/);
});

test("chaîne complète : mandat PARETO, négocié par MANDAT, relu par DÉBRIEF", async () => {
  const { autopsier } = await import("../src/autopsie.ts");
  const n = lireNego(lire("nego/chaine-complete.json")).nego;
  assert.ok(estJournal(n));
  const { t, registre } = importerJournal(n);
  assert.equal(registre.rejets.length, 0, "chaque coup de MANDAT porte son message");
  const signe = n.coups.at(-1)!;
  assert.equal(signe.type, "acceptation");
  assert.deepEqual(registre.accord, signe.termes);
  // Le client a choisi la deuxième option : ses termes, pas la dernière position de chacun.
  const x = autopsier(analyser(registre, t, n), n, {}, registre.accord)!;
  assert.deepEqual(Object.fromEntries(x.termes.map((y) => [y.enjeu, y.valeur])), signe.termes);
  assert.deepEqual(x.ecarts, [], "MANDAT ne signe jamais hors mandat");
  assert.ok(x.moi! >= x.reserve);
});

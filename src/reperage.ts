import { nombresDans } from "./nombres.ts";
import { sansAccent } from "./texte.ts";
import type { Famille, Role, Roles, Transcription, TypeLigne } from "./types.ts";

/**
 * Repérage par règles, sans IA. Deux usages : un brouillon immédiat et hors ligne, et un plancher de comparaison pour le
 * banc d'essai. La sortie passe par le même contrôle que celle d'un modèle.
 *
 * Idée : suivre la position de chaque partie, enjeu par enjeu. Un chiffre qui bouge vers l'autre est une concession,
 * un chiffre qui revient en arrière est une reprise, un chiffre de l'autre accompagné d'un refus n'est pas une position.
 */

/** `\b` ignore les lettres accentuées : ces bornes les comptent. */
const mots = (motif: string) => new RegExp(`(?<![\\p{L}])(?:${motif})(?![\\p{L}])`, "iu");
const FLOU = mots("devrait|devrions|pourrais|pourrait|pourrions|en principe|éventuellement|à voir|on verra|a priori|peut-être|je regarde avec");
const ACCORD = mots("d'accord|ok|oui|ça me va|ça nous va|ça me convient|ça nous convient|pas de problème|aucun souci|sans problème|pas de souci|c'est faisable|entendu|c'est bon|on peut l'accepter|j'accepte|nous acceptons|vendu|marché conclu|adjugé|va pour|très bien|ça marche|banco|je prends|en principe");
const REFUS = mots("non|impossible|je ne peux (?:pas|plus)|nous ne pouvons pas|on ne peut pas|pas possible|je refuse|trop (?:cher|long|court|bas|élevé|haut|tard)|je perds de l'argent|n'y arriverai pas|n'irai pas|je maintiens|nous maintenons|je reste à|nous restons à|n'est pas reconductible");
const NEGATIF_FORT = /^(?:[\p{L}\d\s€%'’]{0,28},\s*)?(?:non|impossible)\b|ne (?:peux|pouvons|peut|sera) (?:pas|plus)|n'y arriverai pas|trop (?:cher|long|court|bas|élevé|haut)|perds de l'argent/iu;
const RETOUR = mots("je reviens|on revient|je remonte|nous remontons|on repart|je ne peux plus|je ne peux pas maintenir");
const CADEAU = mots("(?:je|nous|on) vous (?:l')?(?:offre|offrons|l'offre)|cadeau|offerte?s?|gratuit(?:e|s|es|ement)?|à ma charge|à notre charge|je (?:vous )?l[ae]s? (?:donne|laisse|inclus|garde pour moi)|je (?:vous )?l'inclus|je vous l[ae]s? mets dedans|au tarif de jour|sans supplément|(?:n'ajouterai|n'ajouterons|ne facturerai|ne facturerons|n'aurez rien à payer)|on fera (?:pareil|comme vous)");
const DEJA = mots("compris(?:e|es)?|inclus(?:e|es)? dans|déjà dans");
/** Un chiffre rapporté n'est la position de personne : prix d'un concurrent, d'hier, d'un catalogue. */
const RAPPORTE = mots("confrère|concurrents?|ailleurs|l'an dernier|l'année dernière|la dernière fois|c'était|vous (?:m'|nous )?aviez|dans votre message");
const TARIF = mots("en plus|de plus|supplément|supplémentaires?|facturée?s?|vendue?s?|coûte|coûtent|il y en a pour|première année|en temps normal|normalement");
const CONDITION = /(?:^|[^\p{L}])si vous\b/iu;
const SUITE = /^(?:bon,? |ok,? |très bien,? )?(?:alors|dans ce cas|là|du coup|pour un|pour une)(?!\p{L})/iu;
const ENGAGEMENT = /(?:^|[^\p{L}])(?:je|nous|on) (?:vous |le |la |les |l')*(?:envoie|envoyons|adresse|adressons|signe|signerons|signerai|confirme|confirmons|rappelle|rappelons|retourne|retournons|renvoie|renvoyons|transmets|transmettons|bloque|bloquons|vire|fais (?:suivre|parvenir|le virement))(?!\p{L})|je m'y engage|nous nous y engageons/iu;

const CHIFFRE = String.raw`(?:\d{1,3}(?:[ \u00a0\u202f.]\d{3})+(?!\d)|\d+)(?:,\d+)?(?:\s*(?:k€|k|mille|millions?)(?!\p{L}))?`;
const EN_LETTRES = String.raw`(?:(?:un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|quatre-vingts?|cent)(?:[- ](?:et[- ])?(?:un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|quinze))?)`;
const PAR = String.raw`(?:\s+(?:hors taxes|ht|ttc|bruts?|nets?))?(?:\s*(?:\/|par|la|le|l')\s*(\p{L}+))?(?:\s*(?:\/|et par|par)\s*(\p{L}+))?`;
const MONTANT = new RegExp(String.raw`(?<![\p{L}\d])(${CHIFFRE})\s*(?:€|euros?)(?!\p{L})${PAR}`, "giu");
const MESURE = new RegExp(String.raw`(?<![\p{L}\d])(${CHIFFRE}|${EN_LETTRES})\s*(%|\p{L}+)`, "giu");
const NU = new RegExp(String.raw`(?<![\p{L}\d.,])(${CHIFFRE})(?!\s*(?:%|€|\p{L}*\d))(?=\s*(?:[,.!?;]|$|\p{L}))`, "giu");

const phrases = (s: string) => s.match(/.+?(?:[.!?…]+(?=\s|$)|$)/gsu)?.map((p) => p.trim()).filter(Boolean) ?? [];
const singulier = (m: string) => { const s = m.toLowerCase(); return s === "mois" || s === "fois" ? s : s.replace(/(?<=\p{L}{2})[sx]$/u, ""); };
const autre = (r: Role): Role => (r === "vendeur" ? "acheteur" : "vendeur");

interface Theme { id: string; libelle: string; famille: Famille; unite: string; hausse: Role }
const THEMES = {
  paiement: { libelle: "Délai de règlement", famille: "paiement", unite: "jour", hausse: "acheteur" },
  acompte: { libelle: "Acompte", famille: "paiement", unite: "%", hausse: "vendeur" },
  remise: { libelle: "Remise", famille: "remise", unite: "%", hausse: "acheteur" },
  duree: { libelle: "Durée d'engagement", famille: "duree", unite: "mois", hausse: "vendeur" },
  garantie: { libelle: "Durée de garantie", famille: "garantie", unite: "an", hausse: "acheteur" },
  delai: { libelle: "Délai", famille: "delai", unite: "semaine", hausse: "vendeur" },
  volume: { libelle: "Volume", famille: "volume", unite: "", hausse: "vendeur" },
} satisfies Record<string, Omit<Theme, "id">>;

interface Mention { theme: string; valeur: number; unite: string; debut: number; phrase: string }
interface Ligne {
  id: string; tour: number; partie: Role; type: TypeLigne; enjeu: string | null; mode: "vaut" | "aucune"; valeur: number | string | null; unite: string;
  citation: string; citation_valeur?: string; ferme: boolean; implicite: boolean; contre: string[];
}
interface Facteur { libelle: string; valeur: number; unite: string; citation: string }

export function reperer(t: Transcription, roles: Roles): { enjeux: unknown[]; lignes: unknown[] } {
  const lignes: Ligne[] = [];
  const themes = new Map<string, Theme>();
  const position: Record<Role, Map<string, number>> = { vendeur: new Map(), acheteur: new Map() };
  const quantites: Facteur[] = [], tarifs: (Facteur & { tour: number; objet: string; partie: Role })[] = [];
  const gestes = new Map<string, { libelle: string; facteurs: Facteur[] }>();
  let unitePrix = "EUR", sujet = "", enAttente: { ligne: Ligne; avant: number | undefined } | null = null;
  let question: { tour: number; partie: Role; mentions: Mention[]; texte: string; proposition: boolean } | null = null;
  const compris: { tour: number; partie: Role; texte: string }[] = [];

  const ajouter = (l: Pick<Ligne, "tour" | "partie" | "type" | "citation"> & Partial<Ligne>): Ligne => {
    const x: Ligne = { id: `R${lignes.length + 1}`, enjeu: null, mode: "aucune", valeur: null, unite: "", ferme: true, implicite: false, contre: [], ...l };
    lignes.push(x);
    return x;
  };
  const connaitre = (id: string, unite: string) => { if (!themes.has(id)) themes.set(id, id === "prix" ? { id, libelle: "Prix", famille: "prix", unite, hausse: "vendeur" } : { id, ...THEMES[id as keyof typeof THEMES], unite }); };

  /** Les chiffres d'une phrase, chacun rattaché à un enjeu d'après son unité et les mots qui l'entourent. */
  function lire(p: string, role: Role, tour: number): Mention[] {
    const l: Mention[] = [], pris: [number, number][] = [];
    const libre = (a: number, b: number) => !pris.some(([x, y]) => a < y && b > x);
    const remplace = (i: number) => /(?:au lieu d[eu']|contre)\s*$/iu.test(p.slice(Math.max(0, i - 14), i));
    const prix = [...position.vendeur, ...position.acheteur].filter(([k]) => k === "prix").map(([, v]) => v);
    const proche = (v: number) => prix.some((x) => v >= x * 0.6 && v <= x * 1.4);
    for (const m of p.matchAll(MONTANT)) {
      const v = nombresDans(m[1]!)[0];
      pris.push([m.index, m.index + m[0].length]);
      if (v === undefined || remplace(m.index)) continue;
      const den = [m[2], m[3]].filter((x): x is string => !!x && !/^(?:tout|hors|première?|au|si|pour|et|de|lieu)$/iu.test(x) && !(m[2] === x && /\s(?:la|le|l')\s*$/iu.test(m[0].slice(0, m[0].lastIndexOf(x))) && /première/iu.test(p))).map(singulier).map((x) => (x === "année" ? "an" : x));
      const unite = ["EUR", ...den].join("/");
      if (prix.length && (!proche(v) || TARIF.test(p))) { tarifs.push({ libelle: "tarif cité", valeur: v, unite, citation: p, tour, objet: objetDe(p), partie: role }); continue; }
      if (!prix.length && TARIF.test(p)) { tarifs.push({ libelle: "tarif cité", valeur: v, unite, citation: p, tour, objet: objetDe(p), partie: role }); continue; }
      if (!prix.length && !themes.has("prix")) unitePrix = unite;
      l.push({ theme: "prix", valeur: v, unite: unitePrix, debut: m.index, phrase: p });
    }
    for (const m of p.matchAll(MESURE)) {
      if (!libre(m.index, m.index + m[0].length)) continue;
      const v = nombresDans(m[1]!)[0], u = singulier(m[2]!);
      if (v === undefined || (v === 1 && !/^\d/.test(m[1]!) && !/^an(?:née)?$/.test(u))) continue;
      let theme = "";
      if (u === "%") theme = /acompte|commande/iu.test(p) ? "acompte" : "remise";
      else if (u === "jour") theme = /r[èe]gl|pa[iy]|factur|fin de mois|comptab/iu.test(p) || sujet === "paiement" || (question?.mentions.some((x) => x.theme === "paiement") ?? false) ? "paiement" : /livr|délai|interven/iu.test(p) ? "delai" : "";
      else if (u === "semaine") theme = "delai";
      else if (/^(?:mois|an|année|saison)$/.test(u)) theme = /garanti/iu.test(p) ? "garantie" : "duree";
      if (theme) {
        pris.push([m.index, m.index + m[0].length]);
        const unite = u === "année" ? "an" : u;
        if (!remplace(m.index)) l.push({ theme, valeur: v, unite, debut: m.index, phrase: p });
        if (theme === "duree") quantites.push({ libelle: "durée", valeur: v, unite, citation: p });
      } else if (u !== "h" && !/^(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|heure|fois|vers|pour|et|en|au|de|à|sur|si|c|ça|pas|dans|comme|mètre|brut|net|plus)$/u.test(u) && /^\d/.test(m[1]!) && !remplace(m.index)) {
        if (!proche(v)) { quantites.push({ libelle: u, valeur: v, unite: u, citation: p }); pris.push([m.index, m.index + m[0].length]); }
        if (/(?:je|on|nous) (?:prends|prend|prenons|commande|commandons)/iu.test(p)) l.push({ theme: "volume", valeur: v, unite: u, debut: m.index, phrase: p });
      }
    }
    if (prix.length && !l.some((x) => x.theme === "prix")) for (const m of p.matchAll(NU)) {
      const v = nombresDans(m[1]!)[0];
      if (v === undefined || !libre(m.index, m.index + m[0].length) || remplace(m.index) || !proche(v) || v < 20) continue;
      l.push({ theme: "prix", valeur: v, unite: unitePrix, debut: m.index, phrase: p });
      break;
    }
    return l;
  }

  /** De quoi parle-t-on : « Les vitres sont en supplément » → vitres. */
  function objetDe(p: string): string {
    const m = /(?:^|[\s(])(?:les?|la|l'|vos|votre|une?|des)\s?(\p{L}{4,}(?: (?:imprimée?s?|supplémentaires?|de \p{L}{4,}))?)/iu.exec(p.replace(/^(?:normalement|bon|allez|alors|et|mais),?\s/iu, ""));
    return m ? m[1]!.toLowerCase() : "";
  }
  function nommerGeste(p: string, i: number, tour: string[], precedent: string): string {
    const direct = /(?:offre|offrons|offerte?s?|gratuit\p{L}*|inclus|charge|tarif de jour)\s+(?:aussi |également )?(?:les?|la|l'|vos|votre|une?|des)\s?(?:deux |trois )?(\p{L}{4,})/iu.exec(p) ?? /(?:ligne pour|facturerai pas|frais de|pas d['e] ?)\s*(?:l'|la |le |les )?(\p{L}{4,})/iu.exec(p);
    if (direct) return direct[1]!.toLowerCase();
    for (let k = i; k >= 0; k--) { const o = objetDe(tour[k]!); if (o) return o; }
    return objetDe(precedent) || "";
  }

  t.tours.forEach((tour, rangTour) => {
    const partie = roles[tour.qui];
    if (!partie) return;
    const eux = autre(partie), l = phrases(tour.texte), avantDuTour = lignes.length;
    const precedent = t.tours[rangTour - 1]?.texte ?? "";
    const reponse = question && question.partie === eux && question.tour === rangTour ? question : null;
    let refuse = false, accepteCondition = false;
    question = null;

    l.forEach((p, i) => {
      const flou = FLOU.test(p), accord = ACCORD.test(p), base = { tour: tour.n, partie, citation: p, ferme: !flou };
      if (DEJA.test(p)) compris.push({ tour: tour.n, partie, texte: sansAccent(p) });
      if (p.endsWith("?")) {
        const proposition = /^(?:et )?si (?:on|je|nous)(?!\p{L})/iu.test(p);
        question = { tour: rangTour + 1, partie, mentions: lire(p, partie, tour.n), texte: p, proposition };
        if (question.mentions[0]) sujet = question.mentions[0].theme;
        else if (/r[èe]glement|paiement|payez/iu.test(p)) sujet = "paiement";
        return;
      }
      if (/r[èe]glement|paiement|nous payons|je règle|factures/iu.test(p)) sujet = "paiement";
      if (RAPPORTE.test(p) && !/je (?:peux|passe|descends|monte)/iu.test(p)) { if (REFUS.test(p) && /remise/iu.test(p + precedent)) ajouter({ ...base, type: "refus" }); return; }

      const mentions = lire(p, partie, tour.n);
      const deLui = mentions.filter((m) => position[eux].get(m.theme) === m.valeur || (reponse?.mentions.some((q) => q.theme === m.theme && q.valeur === m.valeur) ?? false) || (enAttente?.ligne.partie === eux && m.theme === "duree"));
      // « 40 euros, non » : c'est son chiffre, et un refus.
      if (NEGATIF_FORT.test(p) && !RETOUR.test(p) && !CONDITION.test(p) && (deLui.length || !mentions.length || /^non\b/iu.test(p))) {
        const info = /^non\b/iu.test(p) && !mentions.length && tarifs.at(-1)?.citation === p; // « Non, c'est 360 euros » : un renseignement
        if (!info) {
          ajouter({ ...base, ferme: true, type: "refus" });
          refuse = true;
          for (const m of mentions) if (!deLui.includes(m)) { connaitre(m.theme, m.unite); position[partie].set(m.theme, m.valeur); }
        }
        return;
      }

      // Réponse à une proposition conditionnelle de l'autre.
      if (enAttente && enAttente.ligne.partie === eux && accord && !accepteCondition) {
        accepteCondition = true;
        const meme = mentions.some((m) => m.theme === enAttente!.ligne.enjeu);
        if (!meme) {
          const m = mentions[0], x = ajouter({ ...base, ferme: true, type: "contrepartie", ...(m ? (connaitre(m.theme, m.unite), { enjeu: m.theme, mode: "vaut" as const, valeur: m.valeur, unite: m.unite }) : {}) });
          enAttente.ligne.contre = [x.id];
          return;
        }
      }
      // « Vous la portez à 3 ans ? — En principe, oui. »
      if (reponse?.mentions.length && accord && !mentions.length && !lignes.slice(avantDuTour).some((x) => x.type === "concession")) {
        const q = reponse.mentions[0]!;
        const avant = position[partie].get(q.theme);
        if (avant !== undefined && avant !== q.valeur) {
          ajouter({ ...base, type: "concession", enjeu: q.theme, mode: "vaut", valeur: q.valeur, unite: q.unite, citation_valeur: q.phrase, implicite: true });
          if (!flou) position[partie].set(q.theme, q.valeur);
          return;
        }
      }

      let vu = false;
      // « si vous versez 50 % d'acompte » : ce qui est demandé à l'autre n'est pas une position de celui qui parle.
      const si = /(?:^|[^\p{L}])si vous\b[^,]*/iu.exec(p);
      const demande = (m: Mention) => !!si && m.theme !== "prix" && m.debut >= si.index && m.debut < si.index + si[0].length;
      for (const m of mentions) {
        connaitre(m.theme, m.unite);
        sujet = m.theme;
        if (demande(m)) continue;
        const th = themes.get(m.theme)!, avant = position[partie].get(m.theme), sien = position[eux].get(m.theme);
        const morceau = mentions.length > 1 ? decouper(p, m, mentions) : p;
        const commun = { ...base, citation: morceau, enjeu: m.theme, mode: "vaut" as const, valeur: m.valeur, unite: m.unite };
        if (avant === m.valeur) { if (REFUS.test(p) && !vu) { ajouter({ ...base, ferme: true, type: "refus", enjeu: m.theme }); vu = true; } else if (ENGAGEMENT.test(p)) break; continue; }
        if (avant === undefined) {
          if (/m'y engage|nous y engageons/iu.test(p)) break;
          if (sien === m.valeur && ENGAGEMENT.test(p)) break;
          const rendu = CONDITION.test(p) || accord || m.theme === "volume";
          const x = ajouter({ ...commun, type: sien !== undefined && rendu ? "contrepartie" : m.theme === "volume" ? "contrepartie" : "offre" });
          if (x.ferme) position[partie].set(m.theme, m.valeur);
          vu = true;
          continue;
        }
        const cede = th.hausse === partie ? m.valeur < avant : m.valeur > avant;
        if (!cede && !RETOUR.test(p) && !/je (?:passe|remonte)/iu.test(p)) continue;
        const x = ajouter({ ...commun, type: cede ? "concession" : "retrait" });
        vu = true;
        if (cede) {
          // Il rejoint la position de l'autre : c'est la réponse à son dernier geste.
          const geste = lignes.findLast((y) => y !== x && y.partie === eux && y.enjeu === m.theme && y.type === "concession" && y.valeur === m.valeur);
          if (geste) { x.contre.push(geste.id); if (!geste.contre.length && geste.tour === tour.n - 1 && enAttente?.ligne !== geste) geste.contre.push(x.id); }
          else if (SUITE.test(p) || reponse?.proposition) {
            let y = lignes.findLast((z) => z.partie === eux && z.tour >= tour.n - 1 && (z.type === "contrepartie" || z.type === "concession"));
            if (!y && precedent) {
              const pp = phrases(precedent).at(-1)!, tourEux = t.tours[rangTour - 1]!;
              if (roles[tourEux.qui] === eux && (reponse?.proposition || /(?:on|je|nous) vous\b|va pour/iu.test(pp))) {
                y = ajouter({ tour: tourEux.n, partie: eux, type: "contrepartie", citation: pp });
              }
            }
            if (y) x.contre.push(y.id);
          }
          if (CONDITION.test(p) && !x.contre.length) enAttente = { ligne: x, avant };
        }
        if (x.ferme) position[partie].set(m.theme, m.valeur);
      }
      if (vu && !(CADEAU.test(p) && !mentions.some((m) => m.theme === "prix"))) return;
      if (mentions.length && !CADEAU.test(p) && !ENGAGEMENT.test(p)) return;

      if (CADEAU.test(p) && !DEJA.test(p)) {
        const nom = nommerGeste(p, i, l, precedent), cle = `geste_${sansAccent(nom || String(gestes.size + 1)).replace(/[^a-z0-9]+/g, "_")}`;
        // Offrir ce qui était déjà compris n'est pas une concession.
        if (nom && compris.some((c) => c.partie === partie && c.texte.includes(sansAccent(nom)))) return;
        if (gestes.has(cle)) return;
        const tarif = tarifs.findLast((f) => f.tour >= tour.n - 6 && (f.tour === tour.n || !nom || sansAccent(f.citation).includes(sansAccent(nom).slice(0, 6)) || (f.tour >= tour.n - 2)));
        gestes.set(cle, { libelle: nom ? nom[0]!.toUpperCase() + nom.slice(1) : `Geste ${gestes.size + 1}, à nommer`, facteurs: tarif ? [{ libelle: `tarif : ${nom || "geste"}`, valeur: tarif.valeur, unite: tarif.unite, citation: tarif.citation }] : [] });
        const x = ajouter({ ...base, type: "concession", enjeu: cle, mode: "vaut", valeur: "accordé", implicite: /on fera|n'ajouterai/iu.test(p) });
        if (CONDITION.test(p)) enAttente = { ligne: x, avant: undefined };
      } else if (ENGAGEMENT.test(p)) ajouter({ ...base, type: "engagement" });
      else if (REFUS.test(p) && !accord && !RETOUR.test(p)) { ajouter({ ...base, ferme: true, type: "refus" }); refuse = true; }
      else if (/^(?:bon,? |alors,? )*va pour\b/iu.test(p) && lignes.at(-1)?.type === "retrait") ajouter({ ...base, type: "contrepartie" });
    });

    // Une proposition conditionnelle que l'autre n'a pas prise reste une offre.
    if (enAttente && enAttente.ligne.partie === eux) {
      if (refuse || (!accepteCondition && !enAttente.ligne.contre.length)) {
        const { ligne, avant } = enAttente;
        ligne.type = "offre";
        if (ligne.enjeu && avant !== undefined) position[eux].set(ligne.enjeu, avant);
        if (ligne.enjeu?.startsWith("geste_")) { ligne.enjeu = null; ligne.mode = "aucune"; ligne.valeur = null; }
      }
      enAttente = null;
    }
  });

  // « Je vous offre les places — Si, vous avez raison, elles sont comprises. » : le cadeau n'en était pas un.
  const retires = new Set(lignes.filter((x) => x.enjeu?.startsWith("geste_") && compris.some((c) => c.partie === x.partie && c.tour > x.tour && c.tour <= x.tour + 3)).map((x) => x.id));
  const restantes = lignes.filter((x) => !retires.has(x.id));

  const completer = (unite: string): Facteur[] => unite.split("/").slice(1).flatMap((den) => {
    const f = quantites.findLast((q) => q.unite === den || (den === "mois" && q.unite === "mois"));
    return f ? [{ ...f, libelle: den === "mois" ? "durée" : f.libelle }] : [];
  });
  return {
    enjeux: [
      ...[...themes.values()].map((e) => ({ id: e.id, libelle: e.libelle, famille: e.famille, type: "nombre", unite: e.unite, hausse_favorise: e.hausse, depart: e.id === "remise" ? 0 : null, facteurs: e.id === "prix" ? completer(e.unite) : [] })),
      ...[...gestes].filter(([id]) => restantes.some((x) => x.enjeu === id)).map(([id, g]) => ({ id, libelle: g.libelle, famille: "service", type: "choix", unite: "", hausse_favorise: null, depart: null, facteurs: g.facteurs.flatMap((f) => [f, ...completer(f.unite)]) })),
    ],
    lignes: restantes,
  };
}

/** Deux chiffres dans une phrase : chacun garde le morceau qui l'entoure. */
function decouper(p: string, m: Mention, tous: Mention[]): string {
  const l = [...tous].sort((a, b) => a.debut - b.debut), k = l.indexOf(m);
  const coupe = (a: number, b: number) => { const s = p.slice(a, b), j = Math.max(s.lastIndexOf(","), s.lastIndexOf(" et "), s.lastIndexOf(" avec ")); return j < 0 ? null : a + j; };
  const debut = k > 0 ? coupe(l[k - 1]!.debut, m.debut) : 0;
  const fin = k < l.length - 1 ? coupe(m.debut, l[k + 1]!.debut) : p.length;
  if (debut === null || fin === null) return p;
  return p.slice(debut, fin).replace(/^[\s,]+(?:et |avec )?|[\s,]+$/g, "");
}

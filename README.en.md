# DÉBRIEF — a post-mortem for negotiations

[![CI](https://github.com/Skysaks/Debrief/actions/workflows/ci.yml/badge.svg)](https://github.com/Skysaks/Debrief/actions/workflows/ci.yml)

Version française : [README.md](README.md). The interface and the test cases are in French.

**Demo**: [skysaks.github.io/Debrief](https://skysaks.github.io/Debrief/) · standalone file: [`dist/debrief.html`](dist/debrief.html) (download and open, offline, no install).

![DÉBRIEF on desktop: €12,480 given up, €9,600 of it for nothing](docs/captures/index-bureau.png)

> © 2026 Florian Iglesias — All rights reserved. Public repository for portfolio purposes only: no licence is granted. See [LICENSE](LICENSE).

## The idea

A transcript goes in, a concession ledger comes out: who gave up what, when, in exchange for what, and at what cost.

Call-analysis tools score the salesperson. DÉBRIEF prices what was given away for nothing, and refuses to show what it cannot prove.

- **AI spots, code checks and calculates.** Every line needs a quote found word for word in the transcript, spoken by the right party. Otherwise it is rejected and reported.
- **No estimates.** Missing data? The line reads "non chiffrable" (cannot be priced) and says what is missing.
- **Was there a better deal?** With a [PARETO](https://github.com/Skysaks/Pareto) mandate, the tool compares the signed deal with every deal that was allowed.
- **Every line can be corrected in one step**, with instant recalculation and undo.

| Desktop | Phone |
|---|---|
| ![Ledger and transcript side by side](docs/captures/registre.png) | <img src="docs/captures/index-mobile.png" alt="DÉBRIEF on a phone" width="260"> |

![The signed deal is worth 23, below the reserve of 30; a deal worth 39 was possible](docs/captures/autopsie.png)

## Try it

The demo holds three fictional negotiations. Examples, manual entry and all calculations work offline.

For extraction with a local model, using [Ollama](https://ollama.com):

```bash
ollama pull gemma4:12b     # 8 GB; gemma4:e4b (6.6 GB) if memory runs short
npm ci
npm run dev                # http://localhost:5173
```

The online version cannot reach Ollama. Its copy/paste mode prepares the masked prompt and accepts the answer of any assistant, with no API key.

Command line: `npm run extraire -- call.txt --modele gemma4:12b`

## How it works

| Step | Who | File |
| --- | --- | --- |
| Read the transcript (text, WebVTT, SRT), assign roles | code | `src/texte.ts` |
| Mask names, emails, phone numbers, accounts, addresses | code | `src/anonymiser.ts` |
| Spot offers, concessions, counterparts, refusals, commitments, withdrawals | model | `src/prompt.ts` |
| Check quotes, speakers and numbers | code | `src/verifier.ts` |
| Check that units reduce to euros | code | `src/unites.ts` |
| Compute costs, take-backs, unreciprocated share, speed, size | code | `src/calcul.ts` |
| Suggest a counterpart that could have been asked for | rules | `src/pistes.ts` |
| Compare the signed deal with the deals the mandate allowed | code | `src/autopsie.ts` |

**Quote check.** Only typing differences are tolerated: apostrophe, quotation mark and dash shapes, number of spaces. Case, accents, punctuation and words must match. The displayed text is cut from the transcript, never copied from the model's answer. A number missing from the quote is erased.

**Cost of a concession.** Gap from the same party's previous position, times factors that are quoted or typed in: €3 × 120 licences × 12 months = €4,320. If the product does not come out in euros, no amount is shown.

**A step back** first takes back the latest concession on the same issue.

**What a counterpart is worth.** What was obtained is counted in the same unit as what was given up: points if a mandate allows it, euros otherwise. Below a quarter of the value given up, the counterpart is flagged as token.

**The deal autopsy.** Each signed term is read from the exchange, with its quote, or typed in. The code then lists every deal the mandate allowed and keeps those worth more to you without being worth less to the other side. Since their priorities are an estimate, each candidate is replayed on 200 variants of those priorities: the tool picks the one whose gain holds up best, and shows in what share of the variants it still suited them.

## Results

### Extraction

Twelve fictional transcripts, each with a reference ledger. Eight for tuning, four held out until the final test.

| Engine | Set | Precision, concessions | Recall, concessions | Precision, all lines | Recall, all lines | Rejected quotes | Exact costs |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Rules, no AI | tuning (8) | 86% (12/14) | 63% (12/19) | 89% | 69% | 0% | 1 case of 8 |
| Rules, no AI | test (4) | 75% (3/4) | 38% (3/8) | 88% | 54% | 0% | 1 case of 4 |
| `gemma4:12b` | both | **not measured** | | | | | |

**No language model has been measured yet.** The development environment had no access to Ollama. The rules are the floor: a model that does not beat them is useless. Their 0% of rejected quotes proves nothing, since they copy the transcript. To fill in the missing row:

```bash
npm ci
npm run banc -- --modele gemma4:12b               # tuning set, repeat at will
npm run banc -- --modele gemma4:12b --lot test    # once, with the prompt frozen
```

Details, error by error, go to `resultats/`. An ambiguous concession read as firm counts as an error. Defensible readings, listed in each case before any run (`toleres`), count neither way.

### Checks and calculation

| Check | Result |
| --- | --- |
| Falsified reference quotes (word altered, removed or added, number changed) | 302 rejected of 302 |
| Lines attributed to the wrong party | all rejected |
| Totals of the 12 cases, worked out without the code | 12 matched of 12 |
| Better deal, compared with a separately written enumeration | same list of allowed deals, same values |
| Full chain: PARETO mandate, negotiated by MANDAT, read back here | signed terms recovered |

`npm test` replays everything.

## Observed failures

Those of the rules, on the trap cases:

- **False concession**: "I'll throw in the travel", already included in the price, is counted as a gift (case 04), and so are the gala seats (case 09).
- **Implicit concession**: "We'll do it the way you're used to" (05) and "Then we'll do the same" (10) go unnoticed.
- **Step back**: "I can't hold 8,800, let's go back to 9,200" is read as a refusal (10).
- **Costs**: almost always wrong, since the rules pick up neither quantities nor durations.

One bug found by the reference totals: the share left after a take-back was rounded before multiplying, giving €979.9998 instead of €980. Fixed.

## Limits

- **Fictional transcripts are cleaner than real calls.** No hesitations, interruptions, overlapping speech or speech-recognition errors. Expect worse results on real calls.
- **Twelve cases is a small sample.** On the test set, a single concession moves recall by 12 points.
- **Cases, prompt and rules share one source.** The test set is therefore less independent than it looks. A review of the ledgers by a second person is still missing.
- **An exact quote does not prove the reading.** The check guarantees that the sentence exists and who said it, not that it is a concession. Hence manual correction.
- **Cost is not lost margin.** It starts from the opening position: opening higher inflates the amounts given up.
- **Costs are computed one at a time.** If volume changes along the way, the total may differ from the final contract.
- **The concession/counterpart link is still binary in the totals.** A token counterpart still takes a concession out of the "for nothing" share, but it is flagged whenever its value can be computed.
- **"A better deal existed" does not mean "they would have accepted it".** The calculation rests on your mandate and an estimate of the other side. Without that estimate in the mandate, the tool claims nothing.
- **Suggestions are negotiation practice**, not predictions.
- **Length**: about 26,000 characters locally, or half an hour of conversation. Beyond that, the tool refuses rather than truncates.
- **Euros only.**
- **Automated tests run on Chromium** (desktop and emulated mobile); Safari and Firefox are not covered by CI.

## Data and GDPR

- No real call in this repository or the demo. `.gitignore` keeps transcript files out.
- The page saves nothing. Its security policy allows a single address: the machine's own Ollama.
- Masking is **pseudonymisation**. The content of a negotiation can be enough to recognise a deal: masked text remains personal data.
- It relies on rules: a name at the start of a sentence can slip through. The interface lists doubtful words before sending.
- In copy/paste mode, the masked transcript goes to the assistant you choose.
- **Before analysing a real call**, tell participants about the recording, the transcript, the analysis, their purpose and how long they are kept, and let them object. In a company, staff representatives are consulted first. See the French regulator, [CNIL](https://www.cnil.fr/fr/lecoute-et-lenregistrement-des-appels-sur-le-lieu-de-travail). This is not legal advice.

## nego/1 format

DÉBRIEF reads and writes the format shared with MANDAT (negotiation agent) and PARETO (offer designer), with no added key.

- A **PARETO mandate** adds a cost in utility points, limit breaches, the counterparts the mandate required, and the deal autopsy.
- A **MANDAT log** becomes a ledger. Since version 1.1, MANDAT includes its own messages. With an older log, paste the transcript too: the code finds the sentences there, otherwise those lines are rejected.

How open points are read, and what the format does not carry: [docs/FORMAT.md](docs/FORMAT.md) (in French).

## Build and test

Node 22.18 or later (see `.nvmrc`). No runtime dependency; TypeScript, esbuild and Playwright are for development only.

```bash
npm ci
npm run dev        # http://localhost:5173, rebuilt on every change in src/
npm run build      # src/ → dist/debrief.html (single file, embedded font)
npm run verify     # no external resource, size budget, no personal data
npm test           # types, quotes, calculation, format, desktop and mobile journeys
npm run banc       # benchmark; optional --modele and --lot
```

CI replays everything on each push except the benchmark. Modules and calculation: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (in French).

## Licence

© 2026 Florian Iglesias — All rights reserved ([LICENSE](LICENSE)). The Inter font remains under the SIL Open Font License 1.1 ([docs/licences/](docs/licences/)). Vulnerability reports: [SECURITY.md](SECURITY.md).

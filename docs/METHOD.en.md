# Method, results and failures

What the code does, what the model does, and what was measured. French version: [METHODE.md](METHODE.md).

## How it works

| Step | Who | File |
| --- | --- | --- |
| Recognise an email thread, a WhatsApp chat, a .docx or .eml file | code | `src/formats.ts` |
| Read the transcript (text, WebVTT, SRT), assign roles | code | `src/texte.ts` |
| Mask names, emails, phone numbers, accounts, addresses | code | `src/anonymiser.ts` |
| Spot offers, concessions, counterparts, refusals, commitments, withdrawals | model | `src/prompt.ts` |
| Check quotes, speakers and numbers | code | `src/verifier.ts` |
| Check that units reduce to euros | code | `src/unites.ts` |
| Compute costs, take-backs, unreciprocated share, speed, size | code | `src/calcul.ts` |
| Suggest a counterpart that could have been asked for | rules | `src/pistes.ts` |
| Compare the signed deal with the deals the mandate allowed | code | `src/autopsie.ts` |
| Write the message to the other side, list habits, combine several analyses | code | `src/compte-rendu.ts`, `src/habitudes.ts`, `src/suivi.ts` |

**Quote check.** Only typing differences are tolerated: apostrophe, quotation mark and dash shapes, number of spaces. Case, accents, punctuation and words must match. The displayed text is cut from the transcript, never copied from the model's answer. A number missing from the quote is erased.

**Cost of a concession.** Gap from the same party's previous position, times factors that are quoted or typed in: €3 × 120 licences × 12 months = €4,320. If the product does not come out in euros, no amount is shown.

**A step back** first takes back the latest concession on the same issue.

**What a counterpart is worth.** What was obtained is counted in the same unit as what was given up: points if a mandate allows it, euros otherwise. Below a quarter of the value given up, the counterpart is flagged as token.

**The deal autopsy.** Each signed term is read from the exchange, with its quote, or typed in. The code then lists every deal the mandate allowed and keeps those worth more to you without being worth less to the other side. Since their priorities are an estimate, each candidate is replayed on 200 variants of those priorities: the tool picks the one whose gain holds up best, and shows in what share of the variants it still suited them.

## Habits

The coaching sheet and the tracker rely on readable rules, counted in the ledger:

| Finding | Rule |
|---|---|
| Concedes without asking | at least one firm concession with no linked counterpart |
| Concedes early | first concession within the first quarter of the exchange |
| Concedes several times in a row | at least two concessions with no move from the other side in between |
| Moves that do not shrink | growing concessions on one issue, or at least three of the same size |
| Accepts a token counterpart | worth less than a quarter of what was given up |
| Leaves vague promises | at least one concession marked ambiguous |

The thresholds are choices drawn from negotiation practice, not measurements. None predicts an outcome.

## The message to the other side

A term is announced as **agreed** if both sides stated the same value, if it was firm and traded for something, or if you confirmed it by hand in the deal autopsy. Everything else is **to be confirmed**. The module receives neither costs nor analysis: a test checks, on the twelve cases and in both languages, that every number in the message comes from a term or a quote.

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

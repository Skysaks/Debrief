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

## Talk share, grid and replayed sentence

**Talk share** counts words on each side, not seconds. A question is recognised by its question mark, or by how the sentence starts when the transcript has none.

**Grid.** Each of the eight suggestions comes from a rule listed in [METHODE.md](METHODE.md#parole-grille-et-phrase-rejouée) (French). When the situation did not arise, nothing is suggested. The reviewer's own rating always wins.

**The 57 % marker** comes from [Gong](https://www.gong.io/resources/labs/talk-to-listen-conversion-ratio/), which in 2025 reported an average seller talk time of 57 % in won deals and 62 % in lost ones. It is a vendor's measurement on its customers' calls, the gap is small, and it is not about price negotiations.

**Replayed sentence.** Five checks on form: a condition is stated, it comes before the figure, the move is smaller than the original one, no apologetic word, 45 words at most. The meaning is not understood and the other side's reaction is not predicted.

## The message to the other side

A term is announced as **agreed** if both sides stated the same value, if it was firm and traded for something, or if you confirmed it by hand in the deal autopsy. Everything else is **to be confirmed**. The module receives neither costs nor analysis: a test checks, on the eighteen cases and in both languages, that every number in the message comes from a term or a quote.

## Results

### Extraction

Eighteen fictional transcripts, each with a reference ledger. Twelve were used to tune the rules, four of which had judged the previous ones. Six form the witness set: written and committed before the rules were rewritten, run once, with nothing changed afterwards.

| Engine | Set | Precision, concessions | Recall, concessions | Precision, all lines | Recall, all lines | Rejected quotes | Exact costs |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Rules 1.3** | **witness (6)** | **100% (15/15)** | **83% (15/18)** | 96% | 86% | 0% | 4 cases of 6 |
| Rules 1.0 to 1.2 | witness (6) | 90% (9/10) | 50% (9/18) | 88% | 42% | 0% | 0 cases of 6 |
| Rules 1.3 | tuning (12) | 100% (27/27) | 100% (27/27) | 96% | 96% | 0% | 11 cases of 12 |
| `gemma4:12b` | all | **not measured** | | | | | |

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
| Falsified reference quotes (word altered, removed or added, number changed) | 490 rejected of 490 |
| Lines attributed to the wrong party | all rejected |
| Totals of the 18 cases, worked out without the code | 18 matched of 18 |
| Better deal, compared with a separately written enumeration | same list of allowed deals, same values |
| Full chain: PARETO mandate, negotiated by MANDAT, read back here | signed terms recovered |

`npm test` replays everything.

## Observed failures

Only the witness set means anything: 100% on the tuning set mostly shows that the rules have learned those twelve cases. On the witness set they missed:

- **An issue they do not know**: remote-work days (case 16), the insurance excess (17). These lines must be added by hand.
- **A deal with a condition in the same sentence**: "44,000 euros, sold, if you start on 1 February" is read as an offer (16).

And on the tuning set, "we always do 4", with no unit, stays invisible (05).

The six witness cases come from the same hand as the rules, and the rules were already sketched when they were written. A real call, with its hesitations and broken sentences, will do worse.

One bug found by the reference totals: the share left after a take-back was rounded before multiplying, giving €979.9998 instead of €980. Fixed.

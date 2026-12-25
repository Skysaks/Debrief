# DÉBRIEF — what you gave up, when, and in exchange for what

[![CI](https://github.com/Skysaks/Debrief/actions/workflows/ci.yml/badge.svg)](https://github.com/Skysaks/Debrief/actions/workflows/ci.yml)

> Version française : [README.md](README.md). Interface in English and French, following your browser, examples included. **Reading without AI only works on French exchanges**; for English ones, use an AI model or fill in the register.

| | |
|---|---|
| **[Analyse an exchange](https://skysaks.github.io/Debrief/?lang=en)** | Standalone file: [`dist/debrief.html`](dist/debrief.html), download and open offline |
| **[Track several negotiations](https://skysaks.github.io/Debrief/suivi.html?lang=en)** | What keeps coming back from one deal to the next. File: [`dist/suivi.html`](dist/suivi.html) |

[Method, results and failures](docs/METHOD.en.md) · **[User guide](docs/GUIDE.en.md)** · [Changelog](CHANGELOG.md) and [accessibility](docs/ACCESSIBILITE.md) (French)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/captures/index-bureau-en.png">
  <img src="docs/captures/demo-en.webp" alt="DÉBRIEF in action: €12,480 conceded, €9,600 of it for nothing, the timeline, the register and its quotes, the message to send" width="100%">
</picture>

<!-- suite -->
Four tools that follow each other, and each work on their own:

| Prepare | Negotiate | Analyse | Accept |
|:--:|:--:|:--:|:--:|
| [PARETO](https://github.com/Skysaks/Pareto/blob/main/README.en.md)<br>three offers worth the same to you | [MANDAT](https://github.com/Skysaks/Mandat/blob/main/README.en.md)<br>without exceeding what was authorised | **DÉBRIEF**<br>what was conceded, with quotes | [RECETTE](https://github.com/Skysaks/Recette/blob/main/README.en.md)<br>the AI agent before trusting it with the exchange |
<!-- /suite -->

> © 2026 Florian Iglesias — All rights reserved. Public for portfolio purposes only: no licence is granted. See [LICENSE](LICENSE).

## What it is for

After a negotiation you remember the signed price. You forget the training you threw in on the eleventh turn, and the two discounts in a row. DÉBRIEF finds them, prices them and quotes the sentence.

| You want to | You get |
|---|---|
| **Understand a negotiation** | Every concession, its cost, what it was traded for if anything, and its quote |
| **Write the recap** | A message ready to send: what is agreed, what is still to confirm, next steps |
| **Prepare the next one** | What you asked for becomes the goal, what you signed becomes the limit |
| **Improve, or help someone improve** | A review grid pre-filled with the facts, which you correct; a printable sheet |
| **Find a better answer** | The costliest moments to replay: rewrite your sentence, the page checks it |
| **See your habits** | Several negotiations side by side: what you give up, on what, and what keeps coming back |
| **Know whether a better deal existed** | The signed deal compared with every deal your [PARETO](https://github.com/Skysaks/Pareto) mandate allowed |

**What it accepts**: Teams or Google Meet transcripts (.docx, .vtt), a pasted email thread or .eml file, an exported WhatsApp chat, .srt, plain text, a [MANDAT](https://github.com/Skysaks/Mandat) log.

| The message to send | The tracker |
|---|---|
| ![Recap message, without any cost](docs/captures/message-en.png) | ![Eight fictional negotiations side by side](docs/captures/suivi-bureau-en.png) |

| The review grid | Replaying a moment |
|---|---|
| ![Talk share, questions, and eight criteria with their facts](docs/captures/methode-en.png) | ![The rewritten sentence and its five checks](docs/captures/rejouer-en.png) |

## Start in three minutes

1. **Open [DÉBRIEF](https://skysaks.github.io/Debrief/?lang=en)** and look through the three fictional examples.
2. **Paste your exchange**, or drop the file. Check who sells and who buys.
3. **"Voir l'analyse"** (see the analysis): immediate, no AI, and nothing leaves the page.
4. **Review the ledger** ("Registre"). Say what each concession was traded for, "Modifier" for the rest. Everything is recomputed and can be undone.
5. **Send the message, keep the analysis**, and prepare the next negotiation: your issues move to [PARETO](https://github.com/Skysaks/Pareto) in one click.

For a long or tangled exchange, a model can do the spotting instead of the rules: *Ollama* on your machine, or *copy / paste* into any assistant, with names masked. The checks are the same.

**With a local model** ([Ollama](https://ollama.com)), from this repository:

```bash
ollama pull gemma4:12b     # 8 GB; gemma4:e4b (6.6 GB) on a tight machine
npm ci && npm run dev      # http://localhost:5173
```

**A whole folder at once**: one analysis, one spreadsheet ledger and one message per exchange, plus a tracking table.

```bash
npm run lot -- calls/ --modele gemma4:12b
npm run lot -- calls/ --sans-ia            # rule-based, immediate, to be reviewed
```

## Why you can trust it, and how far

- **AI spots, code checks and computes.** Every line carries a quote found word for word in the exchange, said by the right party. Otherwise it is rejected and flagged.
- **No estimates.** Missing data? The line says it cannot be priced, and what is missing.
- **490 falsified quotes out of 490 are rejected**, and the totals of the eighteen cases, worked out by hand, are matched.
- **Without AI, the rules found 15 concessions out of 18** on six fictional exchanges kept aside, and invented none. The previous version found 9. These exchanges are cleaner than a real call: always review.
- **No language model has been measured yet.** The development environment had no access to Ollama. To measure: `npm run banc -- --modele gemma4:12b`.

![The signed deal is worth 23, below the reserve of 30; a deal at 39 was possible](docs/captures/autopsie-en.png)

Computation, tables and observed failures: [docs/METHOD.en.md](docs/METHOD.en.md).

## For everyone

The **Aa** button sets text up to 145%, spacing, stronger contrast, light or dark, and no animation. Everything works from the keyboard, and the timeline is also available as a table. CI checks every screen with axe-core, down to 320 px wide.

No real screen reader has been tried yet, so no conformance is claimed. Details (French): [docs/ACCESSIBILITE.md](docs/ACCESSIBILITE.md).

## Limits

- **Fictional exchanges are cleaner than real calls.** No hesitations, interruptions or speech-recognition errors. Expect worse results on real ones. Email threads and chats were tested on examples written for these tests.
- **An exact quote does not prove the reading.** The check guarantees that the sentence exists and who said it, not that it is a concession. Hence the manual correction.
- **Cost is not lost margin.** It starts from the opening position: opening higher inflates what you "gave up". Compare yourself with yourself, not with a colleague who opens differently.
- **"A better deal existed" does not mean "they would have taken it".** The computation relies on your mandate and on an estimate of the other side. Without an estimate, the tool claims nothing.
- **Suggestions and habits are negotiation practice**, not predictions, and not a score.
- **The message can miss a term** the analysis did not pick up. Read it before sending.
- **Length**: about 26,000 characters with a local model, or half an hour of talk. Beyond that the tool refuses rather than truncate.
- **Euros only.**
- **Automated tests run on Chromium** (desktop and emulated mobile); Safari and Firefox are not covered by CI.

## Personal data

- **The page stores nothing.** Its security policy allows a single address: the machine's own Ollama. Closing the page erases everything. One exception, at your request: moving to PARETO, or arriving from the copilot, leaves the exchange in this browser for the time it takes to open the other page, which erases it at once. The files you save contain the full exchange: store them accordingly.
- **Masking is pseudonymisation.** The content of a negotiation can be enough to recognise a deal, and a name can slip through: the interface lists doubtful words before anything is sent. In copy / paste mode, the masked text goes to the assistant you choose.
- **Before analysing a real call**, tell participants about the recording, the transcript, the analysis, its purpose and retention period, and let them object.
- **Tracking an employee** adds obligations, which vary by country: prior notice, staff representatives, a defined purpose and duration. The sheet describes an exchange, not a person. It is not meant to support an evaluation or a sanction.

No real exchange appears in this repository or in the demo. These reminders are not legal advice. Vulnerability reports: [SECURITY.md](SECURITY.md).

## Development

Node 22.18 or later (see `.nvmrc`). No runtime dependency; TypeScript, esbuild and Playwright are for development only.

```bash
npm ci
npm run dev        # http://localhost:5173, rebuilt on every change in src/
npm run build      # src/ → dist/debrief.html and dist/suivi.html, standalone
npm run verify     # no external resource, size budget, no personal data
npm test           # types, quotes, calculation, formats, message, tracker, desktop and mobile journeys, accessibility
npm run extraire -- call.docx   # one exchange, ledger in Markdown
npm run lot -- calls/           # a whole folder
npm run banc       # benchmark; --modele and --lot are optional
```

CI replays everything on each push except the benchmark. Modules: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (French). Format shared by the three tools: [docs/FORMAT.md](docs/FORMAT.md) (French).

## Licence

© 2026 Florian Iglesias — All rights reserved ([LICENSE](LICENSE)). The Inter font remains under the SIL Open Font License 1.1 ([docs/licences/](docs/licences/)).

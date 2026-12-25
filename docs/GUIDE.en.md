# User guide

French version: [GUIDE.md](GUIDE.md).

- [1. Get the exchange](#1-get-the-exchange)
- [2. Run the analysis](#2-run-the-analysis)
- [3. Check and correct](#3-check-and-correct)
- [4. Send the recap](#4-send-the-recap)
- [5. Review the method](#5-review-the-method)
- [6. Make something of it](#6-make-something-of-it)
- [7. Prepare the next one, track them all](#7-prepare-the-next-one-track-them-all)
- [8. Compare with what was possible](#8-compare-with-what-was-possible)
- [Process a whole folder](#process-a-whole-folder)
- [Before analysing a real exchange](#before-analysing-a-real-exchange)
- [Questions](#questions)

**Language.** The page opens in English when your browser does not ask for French; the **FR / EN** button switches at any time, examples included. One limit matters: **reading without AI only works on French exchanges.** For an English one, have an AI read it, or fill in the register by hand. Every check and every computation then works the same.

## 1. Get the exchange

| Source | How | Recognised |
|---|---|---|
| **E-mails** | Copy the last message with the quoted history below it, or save it as `.eml` | Messages are split and put back in order; signatures and repeated quotes are removed |
| **Teams** | Meeting recap, transcript, download as `.docx` or `.vtt` | Names and turns |
| **Google Meet** | The transcript document, downloaded as `.docx` | Names and turns |
| **WhatsApp** | Chat, export, without media | Authors and multi-line messages; system messages are dropped |
| **Another transcript** | `.srt`, `.vtt`, or "Name: text" | Names and turns |
| **Nothing written** | Note it from memory, one line per turn, right after the call | "Me: 42 euros.", "Client: too expensive." |

After a long discussion, keep the part where the negotiation happens. A local model refuses beyond about half an hour of conversation.

## 2. Run the analysis

![The home page: paste an exchange or see an example](captures/accueil-en.png)

Paste or drop the exchange. The page says what it recognised. Check **who sells and who buys**: the whole computation depends on it.

- **Without AI.** "See the analysis": rules follow each side's position, issue by issue. Immediate, nothing gets out. French only.
- **"On my computer".** An Ollama model. Nothing gets out. Start the tool from the repository (`npm run dev`): the online version is not allowed to reach your machine.
- **"In my assistant".** The page masks names, e-mails, phone numbers and accounts. Review the masked and doubtful words, copy the prompt, paste it into your assistant, bring back its answer. It goes through the same checks.

## 3. Check and correct

![The register and the exchange side by side](captures/registre-en.png)

**Register** tab. Start with the most expensive lines. For each one:

1. **Is it really a concession?** Offering what was already included is not.
2. **In exchange for what?** Link it to what the other side granted, if anything.
3. **Is the amount right?** If a figure is missing (number of licences, length), the line asks for it.

A line is missing? Select the sentence in the exchange, "Add this passage". Rejected lines stay visible, with the reason. Everything can be undone.

## 4. Send the recap

![The message to send](captures/message-en.png)

**Message** tab. It separates what is **agreed** from what is **to be confirmed**, then recalls commitments in each person's own words. It contains no cost and no analysis. A term stated by one side only is "to be confirmed". Edit it freely, then copy it. Send it the same day: a disagreement is easier to settle while it is fresh.

## 5. Review the method

![The review grid](captures/methode-en.png)

**Method** tab, once the register is corrected: the grid relies on it.

- **Who spoke**: share of words, questions, those asked before the first concession.
- **The grid**: eight gestures. For each, a suggestion, the fact behind it and the turns concerned. You disagree? Change the rating, comment.
- **Your criteria**: "quote a reference", "confirm the decision-maker"… They travel in the saved file.
- **Topics**: where competition, budget or the decision-maker came up. Add your own words; a star accepts any ending, `terminat*`.

### Replay a moment

![A moment replayed](captures/rejouer-en.png)

Under each costly moment in the **Result** tab, "Replay this moment" recalls what the other side had just said. Write today's answer. The page checks five things: a condition, before the figure; a smaller move; no apologetic word; one or two sentences.

## 6. Make something of it

**Next** tab. **"Progress sheet"** produces a page to print: what worked, what can change with the sentences concerned, the three most costly moments with your rewritten sentences, the grid, and a blank line: *one single thing to change next time*.

For a one-to-one, let the person read the sheet first and choose that line themselves. Compare someone with themselves, never with another: amounts depend on the opening position.

## 7. Prepare the next one, track them all

**"Prepare the next negotiation"** opens PARETO with your issues filled in: your first request becomes the target, what you signed becomes the limit. Correct both, then set the importance of each issue.

![Tracking](captures/suivi-bureau-en.png)

Give each analysis a name and a date, save it, then open the files together in the tracking page: what was conceded in each deal, which habits recur, what you concede on, and the method criterion by criterion. The page saves nothing: keep the files. Fewer than five negotiations say nothing about a habit.

## 8. Compare with what was possible

Prepare the negotiation in [PARETO](https://github.com/Skysaks/Pareto), export it, then "Add a PARETO mandate" in the Next tab. DÉBRIEF compares the signed deal with all those the mandate allowed, and keeps a better one for you with no estimated loss for the other side, if there is one.

## Process a whole folder

```bash
npm run lot -- calls/ --modele gemma4:12b --vendeur "Camille Roux"
```

For each file: the analysis (`.debrief.json`), the register for Excel (`.registre.csv`) and the message (`.message.txt`), plus one tracking table.

| Option | Effect |
|---|---|
| `--sans-ia` | rule-based reading, no model (French only) |
| `--vendeur "Name"` | who sells, repeatable; otherwise guessed |
| `--cote acheteur` | summarise the buyer's side |
| `--sortie folder/` | another destination |
| `--refaire` | redo analyses already done |

## Before analysing a real exchange

- [ ] Participants know the exchange is recorded, transcribed and analysed, why, and for how long you keep it.
- [ ] They can object.
- [ ] In a company: the information was given beforehand, and staff representatives consulted if there are any.
- [ ] You know where the files will be stored, and when you will delete them.
- [ ] In "In my assistant" mode, you are allowed to send this content to the chosen assistant.

A working reminder, not legal advice.

## Questions

**The amounts look huge.** The cost starts from your opening. If you open at 50 aiming for 40, ten points "conceded" were planned. Look at the share without a trade-off instead.

**"Cannot be costed": what now?** The line says which figure is missing: enter it. Some concessions have no obvious price, and the tool prefers to say nothing.

**A line was rejected although the sentence exists.** A word, an accent or a number differs. Add it by hand from the exchange.

**Can I use it as a buyer?** Yes, in the analysis and in the tracking page.

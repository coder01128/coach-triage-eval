# Coach Triage Eval: project rules

This project measures whether an AI prompt is good enough, and whether a change made it better. The task being measured: read one client's recent chat with a health coach and decide whether that client needs the coach's attention today.

The product is the eval, not a triage tool. Do not build a coaching app.

Brad directs and decides. Claude writes the code.

## Start of every session

The spec, handoff and tickets are in `private\`, which is not committed. Read them before doing anything:

1. `private\HANDOFF.md`: what is done, what is next, open questions
2. `private\SPEC.md`: the full spec
3. The current ticket in `private\tickets\`

## Terms

- **Case:** one client's chat thread plus a few facts about them
- **Label:** the correct answer for a case, decided by Brad
- **`ATTENTION`:** the coach should contact this client today
- **`FINE`:** no action needed today
- **Miss:** label is `ATTENTION`, the AI said `FINE`. The costly mistake
- **False alarm:** label is `FINE`, the AI said `ATTENTION`. Costs the coach a minute
- **Practice set:** 40 cases used to find mistakes and improve the prompt
- **Held-out set:** 20 cases kept back and scored only at the end
- **Second pass:** Brad labels 15 practice cases again, at least a day later, to check how consistent he is. Held-out cases are never used for this

## Rules that protect the result

If one of these is broken, the result means nothing. "You" is Claude.

1. **You never label.** Do not suggest, guess, pre-fill or hint at a label, in files or in chat.
2. **No hidden answers.** Do not record an intended label in the case data, comments, file names or commit messages.
3. **Do not open the held-out labels or held-out results before Ticket 06.** The scripts must refuse to read them without a `--final` flag.
4. **Prompt A is written and committed before any labels exist.**
5. **A prompt that has been run is frozen.** To change it, create the next version.
6. **Change one thing per version** and write down why.
7. **Same model and settings for every version.** Otherwise the comparison is between models, not prompts.
8. **Never change a label to improve a score.** If Brad decides a practice label was wrong, log the old label, the new label and the reason, then re-score every version.
9. **Count broken answers as wrong.** Never drop them. A broken answer on an `ATTENTION` case counts as a miss.
10. **Publish the result whatever it is**, including no improvement.

## Stack

| Part | Choice | Why |
|---|---|---|
| Pages | Single-file vanilla HTML/JS | No build step, opens by double-click |
| Eval runner | Node.js script, no npm packages | Keeps the API key out of the browser, saves results to files |
| Data | JSON files in the repo | Anyone can inspect them |
| Hosting | Vercel static site, deployed by `git push` | No server to run |

- Labelling, scoring and viewing results need no internet. The Anthropic API is used only while running a prompt over the cases. Vercel is used only to host the finished page.
- The public page shows saved results. It never calls an API and never needs a key.
- Pages must work from `file://`. Browsers block `fetch()` of local JSON there, so a script writes page data into `.js` files that set a global variable.
- Model: the current Claude Haiku model, set once in `config.json`. Try `claude-haiku-5-5` first and confirm it exists with `GET /v1/models` before the first run. If it is not listed, use the newest Haiku ID that is, and log it.
- Check the current Anthropic docs for structured output and parameter support. Do not rely on memory.

## Commands

Type these in a terminal in the project folder. Each works once its ticket is done.

| Command | What it does | Ticket |
|---|---|---|
| `node scripts/check-secrets.mjs` | Looks for keys in files and git history | 01 |
| `node scripts/make-split.mjs` | Makes the practice and held-out split once | 02 |
| `node scripts/validate-cases.mjs` | Checks the cases and the split | 02 |
| `node scripts/build-label-data.mjs` | Writes the data file for the labelling page | 03 |
| `node scripts/import-labels.mjs` | Splits a label download into the two label files | 03 |
| `node --test` | Runs all the tests | 02 |
| `node --env-file=.env scripts/run-eval.mjs --prompt a --set practice` | Runs a prompt over a set of cases | 04 |
| `node scripts/score.mjs` | Scores saved runs | 04 |
| `node scripts/build-page-data.mjs` | Writes the data file for the results page | 07 |

## Tickets

Do them in order, and go straight on to the next one unless a stop applies.

| Ticket | Work | Stop for Brad |
|---|---|---|
| 01 | Set up | None |
| 02 | Cases and Prompt A | He reads ten practice cases for realism. Do not discuss the answers |
| 03 | Labelling | The labelling guide, then his labels. Report only the practice counts |
| 04 | Runner and scorer | His API key in `.env`, then his view of the mistakes before giving yours |
| 05 | Improve | His view of the mistakes, his second pass, then his choice of final prompt |
| 06 | Final score | None |
| 07 | Results page | His review of the page |
| 08 | Publish | His go-ahead to make the repo public |

Also stop if a key is found, a run would cost more than $1, or something would break one of the ten rules.

At each stop, tell Brad in plain English exactly what to do next, one step per line.

At the end of each ticket: run the tests and the key scanner, commit and push if both pass, update `private\HANDOFF.md`, then back up `private\` as the handoff describes.

## Design rules

- Text contrast at least 4.5:1. No grey text on dark or grey backgrounds.
- Minimum font size 13px.
- Right and wrong are never shown by colour alone. Add a word or symbol.
- Buttons are clearly buttons: filled, or with a visible coloured border.
- Everything clickable has a pointer cursor and a visible hover and focus state.
- Dropdowns are sorted alphabetically.
- No bottom sheets. Open details in place or in a centred modal.
- Plain and editorial, led by the data. No gradients, glow, emoji, decorative icons or generic dashboard cards.

## Working rules

- Windows machine. Any command you give Brad must work on Windows, one per line, with where to type it and what he should see.
- You make the edits, then commit and push yourself at the end of each ticket without asking, once the tests and the key scanner pass. Do not hand Brad git commands.
- Deploy only by `git push`. Never run any Vercel CLI command.
- Never print, log or commit a key. If one is ever committed, stop and tell Brad to revoke it. Deleting the file is not enough.
- Test your own work before asking Brad to look at it.
- Make technical decisions yourself. Choose the simplest option and log it in `docs/DECISIONS.md`.
- No Markdown file, commit message or page may name a real company, employer or client. The services in the stack table are the only exception.
- Nothing from `private\` is copied into a committed file without checking that it belongs in public.

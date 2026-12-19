# Decisions

Short records of what was chosen, what was rejected, and what it costs.

## 1. Two labels, not three

- **Choice:** every case is `ATTENTION` or `FINE`.
- **Rejected:** a third label in the middle, such as "maybe" or "this week".
- **Why:** the question is whether the coach should contact this client today, and that has two answers. Each mistake is then either a miss or a false alarm, which keeps scoring simple.
- **Trade-off:** close calls are forced to one side. The labelling tool has an optional "not sure" tick, so they can still be found later.

## 2. Misses before false alarms

- **Choice:** misses are reported first. A new prompt cannot replace the old one if misses go up.
- **Rejected:** ranking prompts by how many answers are correct overall.
- **Why:** the two mistakes do not cost the same. A miss means a client who needed the coach today is not contacted. A false alarm costs the coach a minute.
- **Trade-off:** a prompt could cut misses by flagging almost everyone, so the decision rule also sets a limit on false alarms. This is a rule for scoring. How to label a close call is decided separately, in the labelling guide.

## 3. A held-out set

- **Choice:** 20 of the 60 cases are kept back and scored only at the end.
- **Rejected:** using all 60 cases to improve the prompt and reporting that score.
- **Why:** a prompt improved against a set of cases can end up fitted to those cases. Cases it was never adjusted for are a fairer test.
- **Trade-off:** fewer cases to improve the prompt with, and 20 is a small number, so the final score is a rough guide.

## 4. No eval framework

- **Choice:** plain Node.js scripts with no packages.
- **Rejected:** an off-the-shelf eval framework.
- **Why:** the scoring is a handful of counts. Written out plainly, anyone can read exactly how each number is made.
- **Trade-off:** retries, cost estimates and reporting have to be written and tested here.

## 5. Saved results, not live calls

- **Choice:** the public page shows results saved in the repo.
- **Rejected:** a live box where visitors run the prompt.
- **Why:** the page needs no key, no server and no login, and every visitor sees the same results the write-up describes.
- **Trade-off:** visitors cannot try their own messages.

## 6. The second pass uses practice cases only

- **Choice:** the 15 cases I label twice all come from the practice set.
- **Rejected:** drawing them from all 60 cases.
- **Why:** comparing the two passes means reading the first labels, and held-out labels stay closed until the final score.
- **Trade-off:** it says nothing directly about how consistent the held-out labels are.

## 7. Claude reviews the mistakes after Prompt B

- **Choice:** from Prompt C on, Claude reads each version's mistakes and picks the next change. My decision rule from the labelling guide picks the final prompt: a version replaces Prompt A only if misses do not go up and false alarms are 2 or fewer.
- **Rejected:** waiting for my written view after every version.
- **Why:** I asked Claude to take this over on 18 December 2026. The rule I wrote before any run already decides the final prompt, so the choice stays mine.
- **Trade-off:** later changes rest on Claude's reading of the mistakes, not mine. The labels are still mine alone and were not changed.

## 8. Prompt E is also scored on the held-out set, for comparison only

- **Choice:** besides Prompt A, the final prompt, Prompt E is run three times on the held-out set and reported beside it.
- **Rejected:** scoring only Prompt A.
- **Why:** Prompt E had the fewest mistakes on the practice set. Scoring it on cases it never saw shows whether those gains hold or were fitted to the practice cases. This was decided and committed before any held-out run.
- **Trade-off:** none for the result. The final prompt was fixed by my rule before any held-out run, and the held-out scores cannot change it.

## 9. A guide audit of all 60 labels, blind

- **Choice:** on 19 December 2026 I relabel all 60 cases again on the labelling page, with my written guide beside each case and my earlier answers hidden. Where the audit differs from the first labels, I decide which label stands and write down why. Only decided changes go into `data/label-corrections.json`.
- **Rejected:** relabelling only the cases the prompts got "wrong".
- **Why:** reviewing results showed cases labelled FINE that my own guide's symptom rule (Q3) marks ATTENTION. Fixing only the cases a prompt disagreed with would bend the labels towards the prompts. Relabelling every case blind, against the guide, does not.
- **Trade-off:** the audit happens after the held-out score, so held-out changes are after the fact. The first labels and the original scores stay the headline; corrected scores are shown beside them and marked as such. Claude builds the tools but never labels or picks a label.

## Small details

- A check-in is any message from the client. So "days since last check-in" is always the age of the client's last message, and `validate-cases.mjs` checks this.
- The split uses a small random number generator with a seed, because the one built into JavaScript cannot be given a seed. `make-split.mjs` refuses to replace an existing split.
- `validate-cases.mjs` accepts only the expected fields. Any extra field, such as a label or a note, is an error.
- Prompt A tells the model that a miss is worse than a false alarm. Leaving out something already known would have made it weaker on purpose.
- Prompt A holds only the instructions. The case itself is sent separately, in the same layout for every prompt version.
- `.gitattributes` makes every machine use the same line endings. Otherwise an unchanged prompt could look changed.
- `check-secrets.mjs` also scans new files that git does not track yet, as long as they are not ignored. This catches a key before it is committed, not only after.
- `config.json` holds `null` for anything not decided yet. Scripts must stop if they need a value that is still `null`.
- `package.json` lists a script only once that script exists.
- The 15 second-pass cases are picked once, from a fixed seed, when `label-data.js` is made. The page then shows them in a random order.
- The labelling page saves each pass separately in the browser, so the second pass cannot show first-pass answers.
- Both answer buttons look the same, so the page does not nudge towards either answer.
- The labelling page never shows case IDs, because the IDs follow the order of the situations.
- The import refuses to replace labels that are already imported. Its error messages name case IDs only, never a label.
- The downloads are called `labels-export.json` and `labels-export-second-pass.json`, so `.gitignore` keeps both out of the repo.
- `label.html` was tested in a local preview server as well as from `file://`, because the preview pane cannot load a page's neighbouring files from `file://`.
- The runner asks for the answer in a fixed JSON shape (the API's structured output), so the model cannot reply in any other form. Broken answers can still happen, for example a refusal or a cut-off reply, and are saved as `INVALID`.
- Settings: effort `medium`, the model's default thinking, and room for 4,000 output tokens. No temperature is sent, because the current API version rejects it. These are saved in every results file, and the runner refuses a run whose model or settings differ from earlier runs.
- The price in `config.json` was read from the live pricing page on 18 December 2026: $0.10 per million input tokens and $0.50 per million output tokens. The estimate assumes 1,000 output tokens per call and that every call needs its retry, so it errs high.
- A prompt's hash ignores line endings, so the same text saved on Windows and on another machine counts as unchanged.
- The runner checks the model with `GET /v1/models/{id}` before every real run. If it is missing, it stops and lists the Haiku models that exist.
- A broken answer gets one more try. Rate limits and server errors get up to 3 retries with a growing wait. Any other API error stops the run without saving a partial file.
- Before `--final`, the runner reads only the file names of held-out results, never their contents, and the scorer does not open held-out labels.
- The results page reads `data/page-data.js`, built by `build-page-data.mjs` with the same scoring code as `score.mjs`. A test checks every number on the page against the saved score files.
- The page data holds only each answer's label, reason and quote, not the raw API replies, which stay in `results/`.
- On the results page, a held-out case counts as a mistake for a prompt if any of its three runs got it wrong. The case table says so.
- The case table scrolls sideways on narrow screens. An opened case stays inside the visible width.
- The client's name can appear inside a chat, because coaches use names. It is never sent as a separate field.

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

- **Choice:** the 15 cases Brad labels twice all come from the practice set.
- **Rejected:** drawing them from all 60 cases.
- **Why:** comparing the two passes means reading the first labels, and held-out labels stay closed until the final score.
- **Trade-off:** it says nothing directly about how consistent the held-out labels are.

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

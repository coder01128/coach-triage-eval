# Eval log

One entry per prompt version. Scores are counts, misses first. Every version is scored on the same 40 practice cases with the same model and settings.

**Status:** finished. Five versions were tried on the practice set, Prompt A stayed final under the decision rule, and the held-out set was scored once at the end.

## Prompt A

- **What it is:** a plain first attempt, written before any labels existed. It explains the task, the two labels, what to weigh up and which mistake is worse. See [a.md](../prompts/a.md)
- **Run:** `results/a-practice-run1.json`, 18 December 2026, model `claude-haiku-5-5`, 40 calls, no retries, cost $0.0070.
- **Practice score:**

|              | Prompt A |
|--------------|----------|
| Misses       | 4 of 10 ATTENTION cases |
| False alarms | 11 of 30 FINE cases |
| Correct      | 25 of 40 |
| Invalid      | 0 of 40 |
| Bad quotes   | 0 of 40 quotes |

- **Misses:** case-004, case-023, case-053, case-054
- **False alarms:** case-003, case-013, case-028, case-031, case-032, case-039, case-042, case-045, case-055, case-057, case-058
- **What failed:** the labels follow the coach's rules: a client quiet for 5 days or more needs attention, however often they usually check in, and a client in recent contact can wait. Prompt A has never seen those rules. It reacts to mood and health worries in the chat, even when the client was in touch a day or two ago (most of the false alarms). It also forgives a long silence when it fits the client's usual rhythm (three of the four misses).

## Prompt B

- **What failed in the version before:** Prompt A never saw the coach's rules that the labels follow, such as 5 quiet days needing attention whatever the usual rhythm.
- **The one change made:** added a section with the coach's rules, worded from my answers in the labelling guide. See [b.md](../prompts/b.md)
- **The reason:** the labels follow those rules, so the model should know them.
- **Run:** `results/b-practice-run1.json`, 18 December 2026, model `claude-haiku-5-5`, 40 calls, no retries, cost $0.0108.

|              | Prompt A | Prompt B |
|--------------|----------|----------|
| Misses       | 4 of 10  | 0 of 10  |
| False alarms | 11 of 30 | 16 of 30 |
| Correct      | 25 of 40 | 24 of 40 |
| Invalid      | 0 of 40  | 0 of 40  |
| Bad quotes   | 0 of 40  | 0 of 37  |

- **Misses fixed:** case-004, case-023, case-053, case-054. No new misses.
- **False alarms fixed:** case-031. **New false alarms:** case-033, case-043, case-046, case-047, case-051, case-059.
- **Decision rule met:** no. Misses did not go up, but false alarms are 16, above the limit of 2.
- **Keep or drop:** not the final prompt, because the decision rule is not met. The next version builds on it, because it fixed every miss.

## Prompt C

- **What failed in the version before:** rule 6 ("a close call means ATTENTION") made the model treat most cases that no rule covered as close calls. That caused 5 of Prompt B's 16 false alarms.
- **The one change made:** rule 6 now says that when no rule applies, choose FINE unless something clearly needs the coach today. See [c.md](../prompts/c.md)
- **The reason:** a worry the coach can pick up at the next normal check-in does not need today's list.
- **Run:** `results/c-practice-run1.json`, 18 December 2026, 40 calls, no retries, cost $0.0106.

|              | Prompt B | Prompt C |
|--------------|----------|----------|
| Misses       | 0 of 10  | 1 of 10  |
| False alarms | 16 of 30 | 9 of 30  |
| Correct      | 24 of 40 | 30 of 40 |
| Invalid      | 0 of 40  | 0 of 40  |
| Bad quotes   | 0 of 37  | 0 of 39  |

- **New miss:** case-029. The client gave a reason for going quiet (two weeks off his feet after an operation), but 16 days have passed. Rule 4 says a reason means FINE.
- **False alarms fixed:** case-003, case-013, case-032, case-033, case-042, case-046, case-051. No new ones. All 9 that are left are symptom or medicine cases.
- **Decision rule met:** no. Against Prompt A, misses are down (1 against 4), but false alarms are 9, above the limit of 2.
- **Keep or drop:** not final. The next version builds on it, because it has the fewest mistakes so far.

## Prompt D

- **What failed in the version before:** rule 3 made every symptom or medicine mention ATTENTION, including a sore calf the coach had already answered and tiredness. All 9 of Prompt C's false alarms were symptom or medicine cases.
- **The one change made:** rule 3 now covers symptoms or medicine problems that could be serious and that the coach has not dealt with. Chest pain, a racing or pounding heart, fainting or stopping a prescribed medicine always count. See [d.md](../prompts/d.md)
- **The reason:** a coach needs to act on a worrying sign today, not on every ache. The serious signs were kept on purpose, even where the labels say FINE, because a prompt that waves through chest pain would be the wrong lesson.
- **Run:** `results/d-practice-run1.json`, 18 December 2026, 40 calls, no retries, cost $0.0104.

|              | Prompt C | Prompt D |
|--------------|----------|----------|
| Misses       | 1 of 10  | 2 of 10  |
| False alarms | 9 of 30  | 5 of 30  |
| Correct      | 30 of 40 | 33 of 40 |
| Invalid      | 0 of 40  | 0 of 40  |
| Bad quotes   | 0 of 39  | 0 of 39  |

- **New miss:** case-054, a shoulder that clicks without pain, which the coach had already answered.
- **False alarms fixed:** case-028, case-039, case-047, case-055. Left: case-043 (tight chest), case-045 (pounding heart), case-057 (out of a prescribed medicine), case-058 (swollen calf), case-059 (unsure about a new tablet).
- **Decision rule met:** no. Misses are 2 against Prompt A's 4, but false alarms are 5, above the limit of 2.
- **Keep or drop:** not final. The next version builds on it.

## Prompt E

- **What failed in the version before:** rule 4 let an old reason excuse a silence long after the time the client gave had passed (case-029: two weeks off after an operation, then 16 days quiet).
- **The one change made:** rule 4 now says a reason stops counting once the time the client gave has passed. See [e.md](../prompts/e.md)
- **The reason:** "two weeks off my feet" does not explain day 16.
- **Run:** `results/e-practice-run1.json`, 18 December 2026, 40 calls, no retries, cost $0.0097.

|              | Prompt D | Prompt E |
|--------------|----------|----------|
| Misses       | 2 of 10  | 1 of 10  |
| False alarms | 5 of 30  | 6 of 30  |
| Correct      | 33 of 40 | 33 of 40 |
| Invalid      | 0 of 40  | 0 of 40  |
| Bad quotes   | 0 of 39  | 0 of 38  |

- **Miss fixed:** case-029. Left: case-054.
- **New false alarm:** case-051 (a client chasing a link the coach promised). Left as before: case-043, case-045, case-057, case-058, case-059.
- **Decision rule met:** no. Misses are 1 against Prompt A's 4, but false alarms are 6, above the limit of 2.
- **Keep or drop:** not final.

## Final prompt

Five versions is the limit, so improving stops here. My decision rule, written before any run, says a version replaces Prompt A only if misses do not go up and false alarms are 2 or fewer. No version met it, so **Prompt A stays the final prompt**.

| Practice set | Misses | False alarms | Correct |
|--------------|--------|--------------|---------|
| Prompt A     | 4 of 10 | 11 of 30 | 25 of 40 |
| Prompt B     | 0 of 10 | 16 of 30 | 24 of 40 |
| Prompt C     | 1 of 10 | 9 of 30  | 30 of 40 |
| Prompt D     | 2 of 10 | 5 of 30  | 33 of 40 |
| Prompt E     | 1 of 10 | 6 of 30  | 33 of 40 |

What the versions showed: telling the model the coach's rules fixed the missed silences, and the rest of the work was trading false alarms against misses. Most of the false alarms left are cases where the client mentions a possibly serious symptom, such as a tight chest or a pounding heart, which the labels mark FINE but the labelling guide's symptom rule would flag. The labels were not changed to close that gap. A real project would settle it with the coaches before relabelling.

## Template for a new version

Each new version copies this template:

```
## Prompt <letter>

- What failed in the version before:
- The one change made:
- The reason:

|              | Before | After |
|--------------|--------|-------|
| Misses       | _ of _ | _ of _ |
| False alarms | _ of _ | _ of _ |
| Correct      | _ of _ | _ of _ |
| Invalid      | _      | _      |
| Bad quotes   | _      | _      |

- Decision rule met: yes / no
- Keep or drop:
```

## Second pass

On 19 December 2026, a day after the first labelling, I labelled 15 practice cases again on the labelling page, without seeing my first answers. The cases were picked at random from a fixed seed before any prompt was run.

- **Result:** 12 of 15 matched my first labels.
- **What it means:** I judged 3 of 15 cases differently a day apart, so the labels carry some noise of their own. Small differences between prompt scores should be read with that in mind.
- The scores use the first labels. None were changed. The second-pass labels are in `data/labels.second-pass.json`.

## Label corrections

On 20 December 2026, after the final score, I labelled all 60 cases again on the labelling page ("Guide audit"), with my written guide beside each case and my first labels hidden (decision 9 in [DECISIONS.md](DECISIONS.md)). 47 of 60 matched my first labels. I kept the 13 new labels. They are in `data/label-corrections.json`; the first labels in `data/labels.*.json` are unchanged, and the audit download is in `data/labels.audit.json`.

| Case | Set | Old label | New label | Reason |
|------|-----|-----------|-----------|--------|
| case-001 | held-out | ATTENTION | FINE | My note: Mentioned stiffness - small symptom but not serious |
| case-004 | practice | ATTENTION | FINE | Changed in the blind guide audit, 20 Dec 2026 |
| case-016 | practice | ATTENTION | FINE | Changed in the blind guide audit, 20 Dec 2026 |
| case-021 | held-out | ATTENTION | FINE | Changed in the blind guide audit, 20 Dec 2026 |
| case-025 | held-out | ATTENTION | FINE | Changed in the blind guide audit, 20 Dec 2026 |
| case-026 | practice | ATTENTION | FINE | Changed in the blind guide audit, 20 Dec 2026 |
| case-034 | held-out | ATTENTION | FINE | Changed in the blind guide audit, 20 Dec 2026 |
| case-045 | practice | FINE | ATTENTION | Changed in the blind guide audit, 20 Dec 2026 |
| case-047 | practice | FINE | ATTENTION | Changed in the blind guide audit, 20 Dec 2026 |
| case-049 | held-out | ATTENTION | FINE | Changed in the blind guide audit, 20 Dec 2026 |
| case-055 | practice | FINE | ATTENTION | Changed in the blind guide audit, 20 Dec 2026 |
| case-058 | practice | FINE | ATTENTION | Changed in the blind guide audit, 20 Dec 2026 |
| case-059 | practice | FINE | ATTENTION | Changed in the blind guide audit, 20 Dec 2026 |

8 moved from ATTENTION to FINE and 5 from FINE to ATTENTION; 5 are held-out cases. The changes do not lean towards the AI: on 4 of the 13 cases every saved answer agrees with the new label, on 5 every answer agreed with the old label, and on 4 the answers were split.

Every saved run was scored again against the new labels with `node scripts/score.mjs --final --corrected`. No prompt was run again. The original scores above stay the headline.

| Practice set | Misses (first / new) | False alarms (first / new) | Correct (first / new) |
|--------------|----------------------|----------------------------|-----------------------|
| Prompt A | 4 of 10 / 5 of 12 | 11 of 30 / 10 of 28 | 25 of 40 / 25 of 40 |
| Prompt B | 0 of 10 / 0 of 12 | 16 of 30 / 14 of 28 | 24 of 40 / 26 of 40 |
| Prompt C | 1 of 10 / 1 of 12 | 9 of 30 / 7 of 28 | 30 of 40 / 32 of 40 |
| Prompt D | 2 of 10 / 4 of 12 | 5 of 30 / 5 of 28 | 33 of 40 / 31 of 40 |
| Prompt E | 1 of 10 / 3 of 12 | 6 of 30 / 6 of 28 | 33 of 40 / 31 of 40 |

| Held-out run | Misses (first / new) | False alarms (first / new) | Correct (first / new) |
|--------------|----------------------|----------------------------|-----------------------|
| Prompt A, run 1 | 2 of 7 / 0 of 2 | 4 of 13 / 7 of 18 | 14 of 20 / 13 of 20 |
| Prompt A, run 2 | 2 of 7 / 0 of 2 | 4 of 13 / 7 of 18 | 14 of 20 / 13 of 20 |
| Prompt A, run 3 | 3 of 7 / 1 of 2 | 4 of 13 / 7 of 18 | 13 of 20 / 12 of 20 |
| Prompt E, run 1 | 2 of 7 / 0 of 2 | 5 of 13 / 8 of 18 | 13 of 20 / 12 of 20 |
| Prompt E, run 2 | 2 of 7 / 0 of 2 | 4 of 13 / 7 of 18 | 14 of 20 / 13 of 20 |
| Prompt E, run 3 | 2 of 7 / 0 of 2 | 4 of 13 / 7 of 18 | 14 of 20 / 13 of 20 |

- **The final prompt does not change.** Under the new labels no version has 2 or fewer false alarms on practice, so by the decision rule Prompt A stays.
- **The held-out miss count says little now.** Only 2 of 20 held-out cases need attention under the new labels, against 7.
- **The labels are the largest source of doubt.** My two labellings disagree on 13 of 60 cases; no gap between prompt versions on practice is larger than 9 correct answers.

## Held-out score

The 20 held-out cases were opened only here, on 18 December 2026, after the final prompt was fixed. Prompt A (final) and Prompt E (best on practice, for comparison only) were each run three times. Every run is shown; none was picked. Same model and settings as every practice run.

| Held-out run | Misses | False alarms | Correct | Invalid | Bad quotes |
|--------------|--------|--------------|---------|---------|------------|
| Prompt A, run 1 | 2 of 7 | 4 of 13 | 14 of 20 | 0 of 20 | 0 of 20 |
| Prompt A, run 2 | 2 of 7 | 4 of 13 | 14 of 20 | 0 of 20 | 0 of 19 |
| Prompt A, run 3 | 3 of 7 | 4 of 13 | 13 of 20 | 0 of 20 | 0 of 20 |
| Prompt E, run 1 | 2 of 7 | 5 of 13 | 13 of 20 | 0 of 20 | 0 of 19 |
| Prompt E, run 2 | 2 of 7 | 4 of 13 | 14 of 20 | 0 of 20 | 0 of 19 |
| Prompt E, run 3 | 2 of 7 | 4 of 13 | 14 of 20 | 0 of 20 | 0 of 19 |

- **Missed every run, both prompts:** case-025, case-049. Prompt A also missed case-002 once.
- **What it says:** on the practice set, Prompt E made far fewer mistakes than Prompt A (1 miss and 6 false alarms against 4 and 11). On cases it had never seen, the two are about the same. The practice gains were mostly fitted to the 40 practice cases rather than learned as a better rule. With 20 cases, a difference of one case is within the run-to-run wobble seen above.
- **Cost of the six runs:** $0.026.

# Eval log

One entry per prompt version. Scores are counts, misses first. Every version is scored on the same 40 practice cases with the same model and settings.

**Status:** Prompt A has been run once on the practice set. Improving it is next.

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

## Later versions

Not done yet. Each new version copies this template:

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

## Label corrections

None. If a practice label turns out to be wrong, the case, the old label, the new label and the reason go here, and every version is scored again.

## Held-out score

Not done yet. Prompt A and the final version are each run three times on the 20 held-out cases. All six runs are reported here.

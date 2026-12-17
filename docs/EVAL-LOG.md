# Eval log

One entry per prompt version. Scores are counts, misses first. Every version is scored on the same 40 practice cases with the same model and settings.

**Status:** Prompt A is written. No prompt has been run yet.

## Prompt A

- **What it is:** a plain first attempt, written before any labels existed. It explains the task, the two labels, what to weigh up and which mistake is worse. See [a.md](../prompts/a.md)
- **Practice score:** Not done yet
- **What failed:** Not done yet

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

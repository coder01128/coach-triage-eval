# Coach Triage Eval

How do you know whether an AI prompt is good enough, and whether a change made it better? This project answers that for one small task, with every case and every answer open to inspection.

**Status:** finished, apart from Brad's second labelling pass (see Limits). **Results page:** [coach-triage-eval.vercel.app](https://coach-triage-eval.vercel.app/). The same page is [index.html](index.html) in this repo, which also opens by double-click.

## What it measures

A health coach looks after about 200 clients over chat. An AI reads one client's recent messages and decides whether that client needs the coach's attention today.

Each case gets one of two answers:

- `ATTENTION`: the coach should contact this client today
- `FINE`: no action needed today

The AI can be wrong in two ways:

- **Miss:** the client needed attention and the AI said `FINE`. This is the costly mistake, so it is always reported first.
- **False alarm:** the client was fine and the AI said `ATTENTION`. This costs the coach a minute.

This is an eval, not a working triage tool.

## How it is done

This is the method. The status line above says how far it has got.

1. Write 60 made-up chat threads across 10 kinds of situation.
2. Split them at random into 40 practice cases and 20 held-out cases, before labelling.
3. Write and commit the first prompt before any labels exist.
4. Brad labels all 60 cases, using a written guide.
5. Run the first prompt on the practice cases and study its mistakes.
6. Change one thing at a time, and score every version on the same 40 cases with the same model and settings.
7. Score the first and final prompts on the 20 held-out cases, three times each, and report every run.

Answers that cannot be read count as wrong. They are never dropped.

More detail: [labelling guide](docs/LABELLING-GUIDE.md), [eval log](docs/EVAL-LOG.md), [decisions](docs/DECISIONS.md).

## Results

Five prompt versions were tried on the 40 practice cases (10 needing attention, 30 fine). Before any run, Brad set the bar for replacing the first prompt: misses must not go up, and false alarms must be 2 or fewer. No version cleared it, so Prompt A stayed final.

| Practice set | Misses | False alarms | Correct |
|--------------|--------|--------------|---------|
| Prompt A (final) | 4 of 10 | 11 of 30 | 25 of 40 |
| Prompt B | 0 of 10 | 16 of 30 | 24 of 40 |
| Prompt C | 1 of 10 | 9 of 30 | 30 of 40 |
| Prompt D | 2 of 10 | 5 of 30 | 33 of 40 |
| Prompt E | 1 of 10 | 6 of 30 | 33 of 40 |

Then the 20 held-out cases (7 needing attention, 13 fine) were scored for the first time. Prompt A ran three times, and so did Prompt E, the best on practice, for comparison. Every run is shown.

| Held-out set | Misses | False alarms | Correct |
|--------------|--------|--------------|---------|
| Prompt A, run 1 | 2 of 7 | 4 of 13 | 14 of 20 |
| Prompt A, run 2 | 2 of 7 | 4 of 13 | 14 of 20 |
| Prompt A, run 3 | 3 of 7 | 4 of 13 | 13 of 20 |
| Prompt E, run 1 | 2 of 7 | 5 of 13 | 13 of 20 |
| Prompt E, run 2 | 2 of 7 | 4 of 13 | 14 of 20 |
| Prompt E, run 3 | 2 of 7 | 4 of 13 | 14 of 20 |

No answer was unreadable in any run.

What it shows:

- Giving the model the coach's rules (Prompt B) fixed every missed long silence on the practice set. The later versions traded misses against false alarms.
- On the practice set, Prompt E looked much better than Prompt A. On cases it had never seen, the two were about the same. The gains were mostly fitted to the practice cases. Without a held-out set, Prompt E would have looked like a clear win.
- Most false alarms left are clients who mention a possibly serious symptom. Brad's labelling guide says any symptom needs attention, yet he labelled several of these cases fine. The labels were not changed to suit any prompt.

Model: `claude-haiku-5-5`, with the same settings for every run. All 11 runs cost $0.07 in total.

## Limits

- The messages are made up. They do not come from real clients.
- Brad labelled the cases. No coach or clinician did.
- The score does not predict how such a tool would perform in a real coaching business.
- The tool is not in use anywhere.
- It does not give health advice. It only decides who a person should look at.
- The sets are small, so results are shown as counts, not percentages.
- Brad's written rules and his labels do not always agree, as described above.
- Brad's second labelling pass, relabelling 15 practice cases a day later to measure his own consistency, is still to come. Its result will be added here.

In a real project, the same method would use anonymised real conversations, labelled by the coaches.

## How to run it

You need Node.js 20.6 or later. There are no packages to install.

Check the files and git history for keys:

```
node scripts/check-secrets.mjs
```

Check the cases and the split:

```
node scripts/validate-cases.mjs
```

Run the tests:

```
node --test
```

The labelling page, `label.html`, opens by double-click. Its answers stay in your browser until you download them.

Run a prompt over the practice cases. This needs an Anthropic API key in a file called `.env` (see `.env.example`):

```
node --env-file=.env scripts/run-eval.mjs --prompt a --set practice
```

Add `--dry-run` to see the number of calls and the estimated cost without sending anything.

Score every saved run:

```
node scripts/score.mjs
```

Rebuild the data for the results page after new runs:

```
node scripts/build-page-data.mjs
```

# Coach Triage Eval

How do you know whether an AI prompt is good enough, and whether a change made it better? This project answers that for one small task, with every case and every answer open to inspection.

**Status:** in progress. All 60 cases are labelled. Prompt A has been scored on the 40 practice cases; improving it is next.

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

Not done yet.

## Limits

- The messages are made up. They do not come from real clients.
- Brad labelled the cases. No coach or clinician did.
- The score does not predict how such a tool would perform in a real coaching business.
- The tool is not in use anywhere.
- It does not give health advice. It only decides who a person should look at.
- The sets are small, so results are shown as counts, not percentages.
- How consistently Brad labels the same case twice: not done yet.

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

Building the results page: not done yet.

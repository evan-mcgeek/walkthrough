---
description: Open the list of this repo's walkthroughs, remove one, or set after how many days one is removed. Use when the person runs /walkthrough:list, asks which walkthroughs they have, or wants to find, remove or keep one.
argument-hint: [remove <name> | keep <days>]
allowed-tools: Bash(walkthrough *)
---

# The walkthroughs in this repo

What the person asked for: $ARGUMENTS
Run each `walkthrough` command on its own, never chained, in the repo.

- **Nothing, or to find one:** run `walkthrough list`, which opens the list in their browser, and say so in one line.
  `walkthrough stop --list` ends that page.
- **To remove one or more:** run `walkthrough list --print` and match what they named.
  Ask once with your question tool, naming each walkthrough and how many unsent comments would be lost; removing cannot be undone.
  On their yes, run `walkthrough prune '<id>'` for each, with the id printed before the colon, and say in one line what is gone.
  Never run `walkthrough prune` without an id here: it removes every one that is over.
- **To change how long they stay:** run `walkthrough keep <days>`, or `walkthrough keep forever`, and say in one line what it printed.
  `walkthrough keep` alone prints what is set; it holds for every repo.
  For fewer days than before, say first that older walkthroughs go at the next daily cleanup, and run it on their yes.

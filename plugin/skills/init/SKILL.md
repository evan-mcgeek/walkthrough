---
description: Set up Walkthrough before a first review, in a few short questions, with the person's review policy, the code host's sign-in and the voice of the comments that go out. Use when the person runs /walkthrough:init or asks to set up Walkthrough, their review policy or rules for one repo.
argument-hint: [for this repo]
allowed-tools: Bash(walkthrough *)
---

# Setting up Walkthrough

The person sets up how they review, before a first walkthrough or whenever they want to go through it again.
Go through the steps below in order, one question at a time.
When a review skill sent you here, stop after step 4 and go on with its review; when it already asked step 1's question, take that answer.

Never read or edit the policy file itself; the `walkthrough policy` commands are how you reach it.
Every policy change in the steps below writes the whole policy, from `walkthrough policy show`, to a file in the inbox `walkthrough policy` printed, and saves it with `walkthrough policy save --file <file>`.

## For this repo only

When the person asks for rules for this repo, do only this: ask once what should differ here, and write just those lines, each under the policy's section it changes, to a file in the inbox `walkthrough policy` printed.
Save it with `walkthrough policy save --repo --file <file>`; when the repo has rules already, start from `walkthrough policy show --repo`, since saving replaces them.
They win over the policy in this repo; the policy itself stays as it is.

## 1. Their own agent or rules

Run `walkthrough policy`; its first line names the policy's state and path.
When it is `yours`, say so in one line and offer to go through it again: on yes go to step 2, on no to step 3.
Otherwise ask with your question tool: "Do you already have a review agent or review rules?"

- "Yes, use mine": they give its name or path with the answer; ask for it only when they did not.
- "No, set it up with me": go on to step 2.
- "No, use the defaults": the template applies as it is; save nothing, and end the setup in one line.

On "Yes, use mine", save the policy with one change:

- An agent: name it in the "Reviewer agent" line.
- Rules: point to them, never copy them, with one line above "Shared rules": "My own rules are at `<path>`; where they and this policy disagree, they win."

With both, make both changes.
Ask nothing more: skip steps 2 and 4, check the sign-in of step 3 without asking, saying something only when they need to log in, and end with step 5's line, or go on with the review that sent you here.

## 2. The review policy

The person's policy lives outside every project, and starts as a copy of the template the plugin ships.

1. With no policy yet, run `walkthrough policy init` to copy the template there.
2. Read it with `walkthrough policy show`, and go through its sections in order.
   For each, sum up its defaults in a line and ask one short question about how they actually review that part.
   Before asking the next question, write the whole policy with that answer applied to a file in the inbox `walkthrough policy` printed, and save it with `walkthrough policy save --file <file>`; "keep" leaves the section as it is.
   The save uses up the file, so for the next answer write the whole policy again, from the version you last saved, to a new file.
3. The interview is done when every section is asked or they say enough; go on to step 3.

## 3. The code host

Ask in one line whether they review pull requests in this repo; when they say no, go on to step 4.
When they say yes, check that the code host's command-line tool the policy names is signed in, with its read-only status command; when the policy names none, use the tool for the code host the repo's remote points to.
When it is not signed in, give its login command for the person to run with `!` in the prompt.
Never ask for a password or a token.

## 4. The voice of your comments

Offer this at most once, and skip it when the policy already has the line "Never offer the voice plugin." or a line about writing in their voice.

- When the person has a VOICE.md (the project root, then `~/.claude/VOICE.md`), ask one short question: write the comments that go out in that voice?
  Yes adds the voice line below to the policy's Comments section; no adds "Never offer the voice plugin.".
- Otherwise offer it in these words: "Your [AI] comments go out under your name; the voice plugin makes them read like you. Want it?"
- Yes: with the person's go, run `claude plugin marketplace add evan-mcgeek/skills` and `claude plugin install voice@evan-mcgeek-skills`, skipping what `claude plugin marketplace list` and `claude plugin list` show is there already.
  Tell them to run `/reload-plugins` and then `/voice:init` to build their VOICE.md, and add to the policy's Comments section: "Write the comments that go out in my voice, from my VOICE.md."
- No: add "Never offer the voice plugin." to the policy's Comments section, and say nothing more about it.

## 5. Done

Finish with one line: run `/walkthrough` for your branch, or `/walkthrough:pr <number or link>` for a pull request.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/design/brand/banner/banner-dark.svg">
    <img alt="Walkthrough" src="docs/design/brand/banner/banner-light.svg" width="100%">
  </picture>
</p>

A pull request review page on your laptop, made better by AI.
It's a Claude Code plugin.

You get what you know from your code host: files, diffs, Viewed, comments, threads and one review at the end.
As well, your Claude Code session walks you through the change step by step, says what to look at in each step, comments where it matters and answers your questions on the lines.

I use it for two things:

1. reviewing what my agent wrote, before colleagues see it
2. reviewing a colleague's pull request

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/main-dark.png">
  <img alt="A walkthrough: the steps on the left, the open step with its explanation and diff on the right" src="docs/images/main-light.png">
</picture>

## Install

You need Claude Code, git and Node.js 22 or later.

```sh
claude plugin marketplace add evan-mcgeek/walkthrough
claude plugin install walkthrough@walkthrough
```

To run it from a clone:

```sh
git clone https://github.com/evan-mcgeek/walkthrough.git
cd walkthrough && npm install && npm run build
cd /path/to/the/repo/to/review
claude --plugin-dir /path/to/walkthrough/plugin
```

## Use

```text
/walkthrough:init     set up your review policy, once
/walkthrough          your current branch
/walkthrough:pr 123   a pull request, by number or link
/walkthrough:update   review the new commits, such as the fixes
/walkthrough:list     your walkthroughs in this repo
```

For another branch or a range of commits, just say so in the chat.
Nothing is ever checked out, and uncommitted edits are left out with a warning.

1. The session asks how well you know the feature, from "I know it well" to "It's new to me", and explains only as much as you need.
   It also asks for extra context for the reviewers, which you can skip: a conversation, an email, a link to a ticket or a document. It stays off the page.
2. The AI splits the change into steps and reviews it against the ticket.
   The page opens when the review is nearly done and shows the whole walkthrough once it is ready.
   Meanwhile the tab shows Walky reading and its title starts with "Reviewing", and you can ask the session to open it earlier.
3. Each step has "Look at:" links to the lines that matter and a sentence or two of explanation.
   The AI's comments are on the lines, marked `[AI]`. Colleagues' threads show on their lines as well.
4. You read, mark files Viewed in the file or the step list, comment, edit or delete the AI's comments, reply and resolve.
   For a question, use Ask AI in a thread or on picked lines: it opens a conversation of its own on the lines, and nothing in it is kept or goes out.
   An answer can carry one action, with Undo: Reply or Add comment on a pull request, Add to fix list on your own branch, or Delete comment when the AI agrees its own comment was wrong.
5. The Summary shows every comment that will go out, the threads and files left, and the acceptance criteria as the AI checked them, each gap linked to the comment that closes it.
   On your own branch the page says "Self-review" from the first screen: every comment is an item "To fix", and the Summary is the fix list.
   On a pull request, pick Comment, Approve or Request changes and submit; on one you opened, it goes out as a comment, as on GitHub.

While the AI finishes its review, the page shows it at its desk:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/opening-dark.gif">
  <img alt="The Opening: the AI at its desk, and the changed files, while the review is not ready" src="docs/images/opening-light.gif">
</picture>

### Steps, each with what to look at

> The AI splits the change into steps in an order that makes sense; each "Look at:" link takes you to the lines that matter.

<img alt="Opening a step and clicking a Look at link, which lands on its lines" src="docs/images/steps.gif">

### The AI's comments

> They sit on the lines, marked `[AI]` and pending; a short fix comes as a suggested change. Edit or delete any of them before anything goes out.

<img alt="An AI comment with its suggested change on the lines it replaces" src="docs/images/ai-comment.gif">

### Ask the AI about the lines

> Ask about any line and the session answers in a conversation of its own; press its one action to keep a reply or a comment from it.

<img alt="Asking the AI in a colleague's thread, its answer, and Reply adding the AI's pending reply" src="docs/images/ask-ai.gif">

### Finish on the Summary

> Every comment that will go out, the acceptance criteria with what is missing and where, then Submit review or Send to agent.

<img alt="The fix list on your own change: every item to fix and the criteria, a note to the agent, then Send to agent" src="docs/images/summary.gif">

On a pull request, Submit review posts one review with your summary and comments.
On your own change, the Summary is the fix list: every item to fix, a note to the agent, and Send to agent, which hands the list back to the agent to fix in your conversation.
So, nothing leaves before you submit.

When new commits arrive, such as the fixes, `/walkthrough:update` goes on with the same walkthrough; the fix list ends by asking the agent to run it.
It asks whether to review only what changed, with whether each comment was addressed, or the whole change again, and a file you viewed opens again as "Changed since last view".

Ask the session to export a walkthrough and you get one read-only HTML file, and `/walkthrough:list` opens the list of your walkthroughs in the repo; the mark at the top left of a walkthrough goes there too.

A walkthrough is removed once its change is merged into its base branch, its branch is gone, or 30 days after its last change, even with unsent comments.
A squash merge leaves nothing git can see, so those wait for the 30 days.
Change the days with `/walkthrough:list keep 60`, or `keep forever`; remove one with `/walkthrough:list remove PR 123`.

![An exported walkthrough](docs/images/export.png)

![The list of walkthroughs](docs/images/list.png)

## Your rules

How it reviews comes from two places:

1. **Your review policy**, `~/.config/walkthrough/REVIEW.md`, outside every project.
   It starts as a copy of [the template](plugin/skills/walkthrough/REVIEW.md), and `/walkthrough:init` makes it yours in a few short questions; the first review offers that too.
   Already have a review agent or review rules? Name them in its first question and the setup ends there.
   For rules that hold in one repo only, run `/walkthrough:init for this repo`; they live in `~/.config/walkthrough/repos/` and win over the policy there.
   `/walkthrough:init` also checks you are signed in to your code host, and offers to write the AI's comments in your voice.
   It covers how much to explain, how to split the steps, which reviewers run, when to comment and where the review goes.
2. **The project's instructions for agents**: `CLAUDE.md`, `AGENTS.md` and the files they point to.

The tool itself has no rules: nothing about your language, tracker, code host or team is hardcoded ([ADR 0005](docs/adr/0005-nothing-specific-in-the-tool.md)).

## How it works

The session drives the `walkthrough` CLI; you rarely type it yourself.
It writes what it records to files in the walkthrough's inbox and passes them with `--file`.
`walkthrough listen` waits in the background, so the chat stays free, and only Ask AI and the submitted review wake it ([ADR 0004](docs/adr/0004-no-mcp.md)).

Code on the page takes GitHub's light and dark syntax colours.
The CLI downloads a language's grammar from jsDelivr the first time a change needs it, checks it against a hash recorded at build and keeps it in its state folder; without the network that code stays plain.

The plugin's hook approves only `walkthrough` commands and the session's writes to its inbox; everything else goes through your usual permissions ([ADR 0006](docs/adr/0006-a-plugin-hook-approves-the-cli.md)).

| Command | What it does |
| --- | --- |
| `start` | Starts or resumes a walkthrough and serves its page; `--pr <number>` makes it a pull request, `--yours` one you opened. |
| `files` | Lists the changed files. |
| `steps`, `comment`, `threads`, `criteria`, `description` | Record the steps, the AI's comments, colleagues' threads, the acceptance criteria and a pull request's description. |
| `open`, `ready` | Open the page; show the whole walkthrough once the review is done. |
| `listen`, `say` | Wait for Ask AI and the submit; answer in Ask AI's conversation, with at most one comment to add or one of the AI's to delete. |
| `comments`, `posted`, `resolve` | Print what goes out; record that it went out, and where; resolve the AI's own comment once the code fixes it. |
| `policy` | Shows, creates or saves your review policy; with `--repo`, the rules for this repo. |
| `export`, `list` | Write a read-only HTML file; open the list of walkthroughs, or print it with `--print`. |
| `stop`, `prune`, `keep` | End the page; remove walkthroughs that are over; set after how many days one is removed. |

`walkthrough guide` prints the exact formats.

## Development

```sh
npm install
npx playwright install chromium
npm test        # CLI and page tests, Chromium, 4 workers
npm run lint    # type check and ESLint
```

`npm run test:browsers` runs Firefox and WebKit as well, only when needed.
Rules for working on the code are in [`AGENTS.md`](AGENTS.md), the design in [`docs/design/`](docs/design/), the decisions in [`docs/adr/`](docs/adr/).

To release, label a pull request to `main` with `release`.
When it merges, CI tests it, builds it onto the `release` branch the marketplace installs from, and tags it with a GitHub Release.
More in [`docs/releasing.md`](docs/releasing.md).

## License

[MIT](LICENSE)

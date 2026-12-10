# Walkthrough

A review page, shaped like a code host's pull request review, where an agent session walks the person through a code change step by step, comments on it and answers their questions, following the person's own review rules.
The tool knows only git, its own state and the page; every rule comes from the person or the project.

## Language

### What is reviewed

**Change**:
The code under review: everything between a base commit and a head commit.
_Avoid_: Diff, PR (a pull request is one place a change can come from)

**Walkthrough**:
One review of one change that a person goes through on the page, kept until it is pruned.
_Avoid_: Review session, tour

**Kind of walkthrough**:
Whose change a walkthrough is for, which the session sets and the page shows as its mode: self-review, the person's own change (`/walkthrough`), which ends in Send to agent, or PR review, any pull request (`/walkthrough:pr`), one they opened included, which ends in Submit review.
Self-review has no review on a code host, so the page uses none of its review words there: the header says "Self-review", a comment is "To fix" rather than "Pending", and the Summary is the fix list.
Each kind has its own part of the review policy.
_Avoid_: flow

**Pull request**:
A change someone asked the person to review, named by its number or link on the code host.
_Avoid_: Review request

**Description**:
What a pull request's author wrote about it, in Markdown, which the session records exactly as written with its author and when it was opened.
The person's own change has none, so its commits stand in, as they also do after an empty description.
_Avoid_: Summary, PR body

**Step**:
A part of the change the agent recorded, made of whole files, in reading order, with a title, Look at pointers and a short explanation.
_Avoid_: Hunk, chunk

**Look at**:
One or two pointers in a step to the lines to read first, each with a label of a few words.

**Folded file**:
A file the agent marked as not worth reading line by line, such as a generated one; it arrives folded with the agent's one-line reason.
_Avoid_: Mechanical file, files to skim

**Opening**:
What the page shows until you start the walkthrough: the AI at its desk, "AI reviewing" in the header, the change's description or commits, and the changed files.
On `walkthrough ready` the step list fills in where you read and the status offers Start review; the walkthrough shows once you start it.
_Avoid_: Being checked, loading screen

### Comments and threads

**Comment**:
Words on lines of the change, or on a whole file, from the person, the agent or a colleague, all shown the same way.
A comment on a whole file sits above the file's diff and stays there while the file is in the change.
The person's and the agent's new comments are pending until the review is submitted, tagged "Pending" in PR review and "To fix" in self-review; the agent's carry `[AI]`.
_Avoid_: Note, finding, draft

**Thread**:
A comment with its replies; colleagues' existing threads come from the code host through the session, and the person can reply to them and resolve them.

**Outdated**:
A thread whose lines changed since it was written; it sits at the top of its file with the code it was written on, and on the Summary.
_Avoid_: Stale, detached

**Resolved conversations**:
The Summary's list of the threads the AI resolved because the new code fixes its comment; on a pull request each resolve goes out with the next review, and on the person's own change it stays on the page.
_Avoid_: Fixed comments, closed threads

**Ask AI**:
A question the person asks the agent on picked lines or in a thread.
It opens a conversation of its own on those lines, which the page holds and never keeps: questions and answers never go into a thread, and never go out.
An answer carries at most one action, by what was asked about: from a thread, "Reply" adds the AI's pending reply there; from picked lines, "Add comment" adds the AI's pending comment there; on the person's own change both are "Add to fix list".
When the person asked about the AI's own pending comment and the answer agrees it was wrong, the action is "Delete comment".
Each action has Undo while the conversation is open; the AI never rewrites a comment, and after the review is sent an answer carries no action.
_Avoid_: Accept, Ignore, edit comment

**Viewed**:
The person's mark on a file they have read, which folds it; it clears when new commits change the file.

### The end of a review

**Summary**:
The page's last entry, the code host's "Finish your review" made visible: every pending comment that goes out, the unresolved threads and files not viewed as counts, the acceptance criteria, and the review box.
In self-review it is the fix list, and the page names it so: every item "To fix", the files not viewed, the acceptance criteria, and a box with the note to the agent and Send to agent.
Once sent, the same items stand under "Sent to the agent", and the farewell says the agent is fixing them in the conversation.

**Review**:
What the person submits from the Summary: a summary and every pending comment, and on a pull request a type (Comment, Approve or Request changes).
On a pull request the session posts it to the code host as one finished review; on the person's own change it goes to the agent as a fix list, with no type.
_Avoid_: Verdict, decision

**Acceptance criteria**:
The ticket's criteria as the agent checked them against the change, each met, partly met, not met or not checked; read-only on the page.
_Avoid_: Checklist, AC map

### Whose rules

**Review policy**:
The person's own rules for how their walkthroughs are reviewed, written for agents and kept outside any project: shared rules and a part for each kind of walkthrough.
_Avoid_: Reviewer config, settings

**Repo rules**:
The person's own rules for one repo, kept beside the review policy, which they win over there.
_Avoid_: Repo policy, repo config

**Project instructions**:
The rules a project gives its agents in its own files, which the session reads for every walkthrough of that project.
_Avoid_: Repo config

### Who is involved

**Session**:
The agent session that drives a walkthrough: it records steps, comments, threads, criteria and a pull request's description, answers the person's questions and sends the review on.

**Author session**:
The agent session that wrote the change; never a source of evidence in its own walkthrough.

**Reviewer**:
An agent the review policy asks the session to run on the change: the person's own reviewer agent when the policy names one, or else an agent with a fresh context.
_Avoid_: Checker, critic

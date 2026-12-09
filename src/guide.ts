// What `walkthrough guide` prints: the format of every command the session records with or reads from.
const steps = [
  {
    title: 'Parse due dates in the API',
    explanation: 'Both handlers accept an optional dueDate and store it as a date or null.\n\nThe rest of the detail, shown behind More.',
    files: ['src/api/tasks.ts', { path: 'src/api/generated/client.ts', folded: 'Generated from the schema' }],
    look: [{ file: 'src/api/tasks.ts', start: 26, end: 29, label: 'parseDueDate' }],
  },
];
const comments = [
  { file: 'src/api/tasks.ts', lines: [29, 29], body: 'A typo in the date becomes null and clears it. Return 400 with the field name.' },
  { file: 'src/api/tasks.ts', body: 'Most of this file is the date parsing; a module of its own would keep the handlers short.' },
];
const threads = [
  {
    id: '1042',
    file: 'src/api/tasks.ts',
    lines: [22, 22],
    author: 'dana-k',
    at: '2026-11-23T09:30:00Z',
    body: 'Does a PATCH without dueDate wipe the date?',
    replies: [{ author: 'ryo-t', at: '2026-11-24T10:00:00Z', body: 'Yes. Fixing it in this PR.' }],
  },
];
const criteria = [
  { text: 'Invalid dates rejected with a clear error', status: 'not-met', comment: '48f3f82c', missing: 'An invalid date becomes null and clears the field.' },
  { text: 'Date picker works on phones', status: 'not-checked', reason: 'Needs the running app.' },
  { text: 'Optional due date on create and edit', status: 'met', file: 'src/api/tasks.ts', lines: [19, 22] },
];
const description = {
  author: 'ryo-t',
  at: '2026-11-21T14:05:00Z',
  body: '## Why\n\nTasks need a due date so the list can show what is overdue.\n\n- [x] Create and edit\n- [ ] Date picker on phones',
};

export const GUIDE = `walkthrough start [--target <branch> | --base <rev> --head <rev> --label <text>] [--pr <number> [--title <text>] [--yours]]
  Starts or resumes a walkthrough and serves its page without opening it; nothing is checked out.
  With no options it is of the current branch against origin/<target>, or the local <target> when the remote has none, and the remote's default branch unless given.
  With --base and --head it is of that range, named by its --label.
  --pr makes it a pull request: the page shows "#<number> <title>" and ends with Submit review; without it, the change is the person's own and ends with Send to agent.
  --yours says the person opened the pull request: its author can only comment, so the page offers no review type and the review goes out as a comment.
  Every command below finds the walkthrough from the same source options start was given, so pass them to each.
  When the head moved, each step keeps the files that still change and its Look at pointers still in its diff; start prints the files no step has yet; record the steps again with those.
  A new head makes the walkthrough not ready again, so the page shows the AI at work until ready.
  Comments on lines that changed stay in the review, detached from the diff.
  It prints the walkthrough's inbox, the folder for the files the session records from.
  Resuming a ready walkthrough at the same head, it prints "Already reviewed at this head: N comments pending.",
  or "in the submitted review" or "sent to the agent" in place of "pending", from what it saved.

Recording from files
  steps, comment, threads, criteria, description and policy save read the file --file names, or standard input without it; say takes its text on the command line or from --file.
  Write each file with your file tool into the inbox start printed, then pass its path; the command removes it once it records, and leaves a refused one to fix and pass again.
  Lines are numbered as in the file at the head, and must be in the step's diff; leave "lines" out of a comment or thread on the whole file.
  Text is Markdown, shown without raw HTML or images.

walkthrough files
  Prints every changed file, one path per line.

walkthrough steps --file <file>
  Records the steps in reading order, replacing those recorded before, and prints each step's id and title.
  Every changed file must be in exactly one step; otherwise nothing is recorded and every problem is named.
  A file is a path, or {"path": path, "folded": reason} for a generated or copied file, which arrives folded with its one-line reason.
  "look" holds one or two pointers to what to read first, each {"file": path, "start": line, "end": line, "label": 1 to 4 words}.
  "screenshot" puts the author's screenshot of the change under the explanation: {"file": path, "alt": the author's alt text}.
  Download it into the inbox first; it must be a PNG, JPEG, GIF or WebP image of at most 5 MB. Recording copies it and removes the inbox file.
  Recorded again, a step that keeps its id keeps its screenshot unless given a new one, or "screenshot": null to remove it.
  A step keeps its id while it keeps most of its files, so the person's Viewed marks and comments follow it.
  On a large change it can take minutes, as it searches the repo for copied code; wait for it.
${JSON.stringify(steps, null, 2)}

walkthrough open
  Opens the page in the browser. Until the walkthrough is ready it shows the AI at work and the changed files, not the steps.

walkthrough ready
  Marks the review ready, once every changed file is in a step: the page shows the whole walkthrough at once,
  with every step, comment, thread and criterion recorded so far. Opens the page too if it was never opened.
  Comments recorded after this land on the page while the person reads.

walkthrough comment --file <file>
  Adds the AI's pending comments on lines, or on a whole file without "lines", and prints their ids. They show as [AI] ("To fix" in self-review) and go out with the review or the fix list unless the person deletes them;
  the person can edit them. Write the body without the [AI] prefix.
  A fix may follow the sentence as a \`\`\`suggestion block whose lines replace exactly the comment's lines.
${JSON.stringify(comments, null, 2)}

walkthrough threads --file <file>
  Records colleagues' existing threads on lines or on a whole file, replacing those recorded before. "id" is yours, such as the code host's thread id;
  replies and resolves the person adds come back with it. "resolved" may be given as true.
${JSON.stringify(threads, null, 2)}

walkthrough criteria --file <file>
  Records the acceptance criteria as checked, replacing those before; read-only on the page, gaps first. status: met, partly, not-met or not-checked.
  partly and not-met need comment, the id walkthrough comment printed for your comment that closes the gap, and missing: what is missing, in 12 words, never the fix.
  met needs the file and lines that meet it, in a step's diff; the page opens them as a Look at pointer does. not-checked needs reason: why, in 8 words.
${JSON.stringify(criteria, null, 2)}

walkthrough description --file <file>
  Records a pull request's description, replacing the one before: "author" is the handle of who opened it, "at" when they opened it,
  "body" their Markdown exactly as they wrote it, never rewritten, cut or summarised, and "" when they wrote none.
  Record it before walkthrough open, as the page opens on it. Your own change has no description:
  the page shows its commits from base to head, from git, as it does under an empty one.
${JSON.stringify(description, null, 2)}

walkthrough listen
  Waits for the person, then prints one JSON line per thing they sent and exits. Only these wake it:
    {"kind": "ask", "id": string, "text": string, "file": path, "lines": [first, last], "thread": [{"id": string, "by": "you" | "ai" | handle, "body": string}, ...], "conversation": [{"by": "you" | "ai", "body": string}, ...]}
      Ask AI, on picked lines, on a whole file ("subject": "file" in place of "lines") or in a thread, whose comments "thread" holds ([] with none).
      It is asked in Ask AI's conversation, which the page holds and nothing keeps: "conversation" is what was asked and answered in it before,
      oldest first, and [] for its first question. Answer with say --answer.
    {"kind": "submit", "id": string, "type": "comment" | "approve" | "request-changes", "summary": string}
      Submit review or Send to agent; "summary" is the person's note to the agent on their own change; "type" only on a pull request, as your own change has none.
      Read what goes out with walkthrough comments, act on it, then run walkthrough posted.
    {"kind": "stopped"}   the page was stopped; nothing more will come
  Comments, replies, edits, deletions, Resolve and Viewed never wake it.
  Exit code 3: another walkthrough listen took over.
  Until ready, the page says the session stopped once a listen ran and none has run for 15 seconds, so start it again at once.

walkthrough say --answer <ask id> (<text> | --file <file>) [--add <comment> | --delete <comment id>]
  Answers an ask in its conversation, in two sentences, the first answering directly; the answer stays there and never goes out.
  An answer carries at most one action, which the person presses or not, and only when it changes something:
  --add <comment> proposes one comment, written without the [AI] prefix, added as yours where they asked: a reply in their thread,
  or a new comment on their lines; on the person's own change an item on the fix list, worded as an instruction to the agent that fixes it.
  --delete <comment id> proposes deleting your own pending comment in the thread they asked in, when the answer agrees it was wrong.
  Never propose rewriting a comment: a better wording is a reply or a new comment. Once the person sent the review, carry no action.

walkthrough comments [--all]
  Prints what goes out, one JSON line each: the review submitted and not yet posted, or else what is pending.
  With --all, every comment and reply you and the person made, pending or sent, and every thread resolved,
  then each comment of yours the person deleted, with "deleted": true; one of yours they reworded carries "wrote", what you wrote.
    {"kind": "comment", "id": string, "by": "you" | "ai", "file": path, "lines": [first, last], "body": string, "outdated": true}
      a new thread; "outdated" only when its lines changed since or its file left the change.
      On a whole file, "subject": "file" in place of "lines", here and in the lines below.
    {"kind": "reply", "id": string, "by": "you" | "ai", "thread": id, "body": string}   in a colleague's thread or after a comment above
    {"kind": "resolve", "thread": id}   the person resolved a colleague's thread
    {"kind": "resolve", "thread": id, "by": "ai", "file": path, "lines": [first, last], "body": string}
      you resolved the thread of your comment with walkthrough resolve; find it on the code host by its file, lines and body.
      On the person's own change these never go out, so only --all lists them.
  An AI comment's body starts with [AI].

walkthrough resolve <comment id>
  On a new head, resolves the thread of one of your comments that went out with an earlier review once the new code fixes it; reply nothing.
  The id is the comment's, from walkthrough comments --all. It refuses a comment that is not yours, was deleted, is still pending or is already resolved.
  The resolve goes out with the next review, as the person's do; the person can take it back on the page until then.

walkthrough posted [--address <url>]
  Records that the submitted review went out, and where; the page then links View review to the address.

walkthrough export [--out <file>]
  Writes the walkthrough to one read-only HTML file: steps, explanations, diffs, comments and criteria.

walkthrough policy [show [--repo] | init | save [--repo] --file <file>]
  The person's review policy, and with --repo this repo's own rules; this compares and copies their bytes and never reads their rules.
  With no action it prints its state (none, template or yours) and path, then the inbox to write a new version to.

walkthrough stop | list | stop --list | prune [<branch> | <id>]
  stop ends the page; list opens the repo's walkthroughs; prune removes walkthroughs that are over, or the one named.
`;

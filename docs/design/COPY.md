# Copy: every string on the page

Every string the page shows. GitHub's word wherever GitHub has one (marked **GH**). `<…>` is a value the page fills in; N and M are numbers. Any string on the existing page that is not listed here is removed.

## Header and menu

| String | Where | Note |
|---|---|---|
| `<branch>` / `#<N> <title>` | header label | branch in mono; number in secondary ink, title in sans |
| `<branch>` · Walkthrough / `#<N> <title>` · Walkthrough | browser tab title | tells open walkthroughs apart; "Reviewing · " before it during the Opening |
| N / M files viewed | header progress | **GH** |
| Finish review | header, primary | **GH** ("Finish your review"); tooltip "Go to the Summary (G S)"; not shown during the Opening, ready included, until Start review (decision 45) |
| Theme | menu | System, Light, Dark |
| Colorblind | menu, checkbox in the Theme group | **GH** (GitHub's "colorblind" themes, spelt as GitHub spells it); decision 22; replaces "Colour-blind diff" |
| End session | menu | |
| Steps and files | phone header button, accessible name | |

## Step list

| String | Where | Note |
|---|---|---|
| `<N>` `<step title>` | step row | |
| `<file name>` | file row | tooltip: full path |
| Viewed | file row mark: a checkbox, accessible name and tooltip, described by the file name; checked or not | **GH**; decision 37; was "Viewed / Not viewed" on an icon |
| N comment(s): go to the first | file row count, tooltip; accessible name "N comment(s) on `<file>`: go to the first" | decision 37; Tooltip, 12 |
| N of M viewed · M files | under a folded step | decision 37; Chip, 4; "1 file" when one |
| Show files / Hide files | step chevron, accessible name and tooltip | decision 37; Button, 3 |
| Resize the step list | the step list's right edge, separator accessible name and tooltip | decision 37; Tooltip, 12 |
| Summary | last row | |

## A step

| String | Where | Note |
|---|---|---|
| Look at: | before the pointers | |
| `<file>` `<lines>` `<2–4 words>` | each pointer | written by the AI |
| More | after the explanation | |
| `<previous step title>` / `<next step title>` | step-to-step links | |

## Files

| String | Where | Note |
|---|---|---|
| `<path>` +N −N | file header | **GH** |
| N comments | tooltip on the count | **GH** |
| Viewed | checkbox | **GH** |
| Collapse / Expand `<path>` | chevron, accessible name | |
| Generated from the schema | folded generated file | written by the session (the reason), one line |
| Comment on line N | line number button, accessible name | **GH** |
| Comment on this file | file header icon button, accessible name and tooltip; the file composer's accessible name | **GH**; built in 0.1.5, kept (decision 25); Tooltip cap, 12 |
| Diff / Preview | image file, switch | **GH** |
| Before / After | image preview, under each side | |
| Preview failed. | image preview, when an image does not load | |

## Comments and threads

| String | Where | Note |
|---|---|---|
| Suggested change | header row of a suggestion block in a comment; tag on its Summary row | **GH**; decision 21; no Apply or Commit button |
| You | your name on your comments | |
| AI | the AI's name | |
| `[AI]` | prefix of the AI's pending comments, and of every comment or reply it drafted from Ask AI (VISION.md principle 6) | |
| `<handle>` | a colleague | from the code host |
| Pending | tag on a pending comment | **GH**; PR review only (self-review: "To fix", decision 46) |
| `<time>` (now, 2 days ago) | comment header | **GH** |
| Edit | icon button | **GH** |
| Delete | icon button | **GH** |
| Comment deleted. | the line a deleted pending comment leaves in its place, in a step and on the Summary (after its `file:line` there) | decision 41; Notice, 12; a polite live region |
| Undo | text button after it | decision 41; Button, 3; focus lands on it |
| Reply… | thread reply field placeholder | **GH** |
| Resolve | colleagues' threads | **GH** ("Resolve conversation") |
| Ask AI | in a thread's foot and in the composer; opens the conversation in both modes (decision 50) | |
| Ask AI: `<question>` | retired (decision 50): questions and answers no longer go into threads | |
| Answering… | beside the spinner while the AI writes its reply | |
| AI is answering | dots, accessible name | |
| Leave a comment | composer placeholder, on lines and on a file | **GH** |
| Cancel | composer | **GH** |
| Update comment | composer, primary, when editing a pending comment | **GH** |
| Add comment | composer, primary | **GH** ("Add single comment" / "Start a review": one button, the review is always pending) |
| 1 new comment above / N new comments above | pill | |

## Summary

| String | Where | Note |
|---|---|---|
| Summary | title and step-list row | PR review (self-review: "Fix list") |
| Going out | heading over pending comments | PR review (self-review: "To fix") |
| Sent | same heading after submitting | |
| N unresolved thread(s) | count link | **GH** |
| N files not viewed | count link | **GH** ("viewed") |
| Acceptance criteria | heading | |
| checked by the AI | after the heading | |
| Met / Partly met / Not met / Not checked | criterion status | |
| `<file>:<line>` · `<file>` · `<file>:<start>–<end>` | link under a criterion: to the AI comment (partly or not met; `<file>` alone for a comment on the whole file), or to the lines that meet it (met) | decision 35; mono accent, as the Summary's other links; tooltip "`<path>` line N: go to the comment" or "`<path>` lines N–M: go to the lines" (Tooltip, 12) |
| `<what is missing>` | after the link, under a partly or not met criterion | decision 35; written by the session; 12 words; the gap, never the fix (the fix is the comment's) |
| `<why not checked>` | under a not checked criterion | decision 35; written by the session; 8 words, e.g. "Needs the running app." |
| Finish your review | review box title | **GH**; PR review only |
| Comment / Approve / Request changes | review type | **GH**; none on a pull request you opened: its author can only comment, so it goes out as a Comment |
| Submit review | pull request | **GH** |
| Send to agent | self-review, the fix list's button | no review type; disabled with nothing to fix (decisions 11, 47); no **GH** word |
| Add a comment to send the list. | under a disabled Send to agent | decision 47 (was "Add a comment to send it."); Hint, 8 |
| No comments. Add one on a line. | Going out, when empty | PR review (self-review: "Nothing to fix. Comment on a line.") |
| Changed since last view | file header, after new commits touch a file you marked Viewed | GitHub’s words |
| Review submitted | after submitting | no code host named (decision 6) |
| `<type>`, with N comments, on #N. | after submitting | |
| View review | after submitting, and on the farewell | opens the posted review |
| End session | quiet button after submitting or sending; also in the menu | no confirm |
| Sent to the agent | self-review, after sending: the fix list's heading (with N) and its box | decision 47 |
| N items. The agent is fixing them now. | self-review, after sending (fix list box) | decision 47 (was "N comments. The agent is fixing them; follow along there."); one item: "1 item. The agent is fixing it now." |

## Opening

| String | Where | Note |
|---|---|---|
| N files changed | header, while the review is not ready | replaces the viewed count |
| AI reviewing | header indicator with the spinner, while the review is not ready | |
| Steps appear here when the AI is done. | step list, while the review is not ready | |
| No steps yet. | step list, once the session stopped before ready | |
| Preparing the walkthrough | main pane title | |
| The AI is finishing its review, usually within a minute. | under the title | |
| N changed files | file list heading | **GH** |
| The AI couldn’t prepare the walkthrough | title, once the session stopped before ready | |
| It stopped before the review was done. Nothing was posted. | under the error title | |
| Start it over in your agent: | under it | then the command and Copy command, as on the farewell (decision 10: no Try again) |
| Wait, what?! · Hmm… · Nice. | the desk scene’s speech bubbles (decorative; the SVG’s accessible name is “The AI at its desk, reading the change”) | |
| Description | heads the description box, before the author and when; the folded row at the top of step 1 | **GH**; decisions 38, 40, 45 |
| `<author>` `<time>` | the description box's header, after the avatar | the author's handle and when they opened it, as GitHub shows them |
| `<the author's description>` | the description box | the author's Markdown, shown as it is: never rewritten, cut or summarised; no cap |
| No description provided. | the description box, when the description is empty | **GH**; the commits follow |
| Commits N | section heading on your own branch, and after an empty description; the folded row on your own branch | **GH**; N in a counter |
| `<commit subject>` `<short SHA>` | one row per commit, oldest first | the author's words, as they are; SHA in mono, 7 characters |
| The walkthrough is ready | status title once ready; the new-comment pill when the status is out of view | decision 39; Notice, 12 |
| Start review | primary button under "The walkthrough is ready" | decisions 43, 45; Button, 3; opens step 1; the only primary until you start |
| Your turn | the desk scene's speech bubble once the review is ready (decorative; the SVG's accessible name is “The AI turns to you: your turn”) | decision 44 |

## After the session

| String | Where | Note |
|---|---|---|
| Session ended | farewell title | |
| Review submitted | outcome box, pull request, submitted | |
| `<type>`, with N comments, on #N. | under it | |
| View review | button in that box | |
| Nothing was posted. | outcome box, pull request, not submitted | |
| Your N comments and Viewed marks are kept for next time. | under it | PR review; with no comments: "Your Viewed marks are kept for next time."; self-review: "Your fix list and Viewed marks are kept for next time." (decision 47) |
| Sent to the agent | outcome box, your own change, sent | |
| N items. The agent is fixing them in your conversation. | under it (farewell) | decision 47 (was "N comments. The agent picks them up in your conversation."); one item: "1 item. The agent is fixing it in your conversation." |
| Nothing was sent to the agent. | outcome box, your own change, not sent | |
| Pick it up again | section heading | |
| Run this in your agent: | before the command | |
| `/walkthrough:pr <N>` · `/walkthrough` | the command, mono | pull request · your own change |
| Copy command → Copied | button beside the command | "Copied" for 2s |
| A new commit reopens only the steps that changed. | under the command | |
| You can close this tab. | last line | not on the lost-session screen |
| The session isn’t running | title, when the page loses its server | replaces "Could not reach the walkthrough page." |
| This page lost its session. | outcome box | |
| Nothing is lost; your comments and Viewed marks are saved. | under it | |
| Try again | primary, in that box | reconnects at once; the page also keeps polling and comes back by itself when the session answers again |

## Walkthroughs list

| String | Where | Note |
|---|---|---|
| Could not reach the list. Run walkthrough list to reopen. | banner, when the list page loses its server | |
| Sent to the agent | Review column, your own change once sent | your own change has no review type; a pull request shows Comment, Approve or Request changes |

## Alerts

| String | Where | Note |
|---|---|---|
| That text is N characters long; the most it can be is M. | alert, when a comment or summary is over the limit | |
| The walkthrough could not do that (N). | alert, when the server refuses with no reason | the server's own reason replaces it when it gives one |

## Back on a new head, moved code, screenshots, keys

New strings from decisions 12 to 20. Cap is the slot's cap from `DESIGN.md` → Words, or the one given here.

| String | Where | Cap | Note |
|---|---|---|---|
| Changes since your last review | header switch label and menu item | GitHub's phrase (5 words) | **GH**; shown only after you reviewed an earlier head; tooltip "Changes since your last review (C)" |
| All changes | header switch label and menu item | Button, 3 | **GH** ("Show all changes" in GitHub's menu) |
| N commits · M files | under "Changes since your last review" in the menu | Chip, 4 | "1 commit" when one |
| M files | under "All changes" in the menu | Chip, 4 | |
| No changes since your last review. | a step with nothing new, in that view | Empty state, 8 | |
| The files are as you viewed them. | under it | Empty state, 8 | |
| Show all changes | button beside it | Button, 3 | **GH**; switches the view |
| Changed since last view | file header | Tag, 4 | **GH**; already in use; now on every file whose diff changed |
| The branch has new commits. Run the walkthrough again to see them: | one line under the header, every screen, when your branch moved | Notice, 12 | followed by `/walkthrough:update` and Copy command; the pull request case is not drawn (decision 15) |
| Outdated | thread header and Summary row | Tag, 2 | **GH** |
| AI marked this conversation as resolved. | a thread the AI resolved | Thread line, GitHub's sentence | **GH** ("… marked this conversation as resolved.") |
| Show resolved / Hide resolved | button on that line | Button, 3 | **GH** |
| Unresolve conversation | thread foot, when open | Button, 3 | **GH** |
| Resolved conversations | Summary section heading | Heading, 3 | GitHub's words; lists what the AI resolved since your last review |
| Resolved | Summary row tag | Tag, 2 | **GH** |
| Pending | on the AI-resolved line, in its step and on the Summary, until Submit review | Tag, 2 | **GH**; the existing tag; not on your own change |
| Moved from `<file>` lines N–M | diff row above moved lines | Diff row, 8 | "line N" when one; "Moved from lines N–M" in the same file; links to where they left; at 390 the file name only, the whole label as tooltip (decision 24) |
| N lines moved to `<file>` line M | diff row where moved lines left | Diff row, 8 | "1 line moved to …"; same file: "N lines moved to line M"; links to where they arrive |
| `<alt text>` | caption under the author's screenshot | the author's words | from the pull request; none if it has none |
| Open the screenshot: `<alt text>` | accessible name of the closed screenshot | Tooltip, 12 | |
| Open the screenshot | accessible name of the closed screenshot when it has no alt text | Tooltip, 12 | |
| Close the screenshot | accessible name of the open image | Tooltip, 12 | a click on it closes the screenshot |
| Close | under the open screenshot | Button, 3 | also Esc or a click on the image |
| Viewed (V) · Changes since your last review (C) | tooltips of the Viewed checkbox and the changes switch | Tooltip, 12 | the key in brackets, as "Go to the Summary (G S)"; no key caps; J and K show nowhere, as on GitHub |

## Colorblind, copied code, comments on a whole file

New and changed strings from decisions 22 to 25 (features built in 0.1.5). Cap as above.

| String | Where | Cap | Note |
|---|---|---|---|
| Colorblind | menu, checkbox item in the Theme group | Switch label or menu item, 3 | **GH**; was "Colour-blind diff" |
| Copied from `<file>` lines N–M | diff row above copied lines | Diff row, 8 | was "Copied from `<file>` line N"; "line N" when one; "Copied from lines N–M" in the same file; links to the source, plain text when the change does not show it; at 390 the file name only, the whole label as tooltip |
| Moved from `<file>` lines N–M | diff row above moved lines | Diff row, 8 | was "line N"; full row under "Back on a new head" above |
| `<file name>` | Summary row link for a file comment, no line | the file name | tooltip: "`<path>`: go to the comment" |

## Accessible names, tooltips and the walkthroughs list

Strings the built page already shows, added here so the list is complete. Cap as above.

| String | Where | Cap | Note |
|---|---|---|---|
| Menu | the header's … button and its menu, accessible name | Button, 3 | |
| Changes | the changes switch's menu, accessible name | Button, 3 | |
| Finish | the header's Finish review at 390 | Button, 3 | **GH** |
| binary | file header in place of +N −N, for a binary file | Tag, 2 | **GH** |
| Preview of `<path>` | an image file's preview, region name | Tooltip, 12 | |
| Show `<path>` as | the Diff / Preview switch, group name | Tooltip, 12 | |
| `<path>`, before · `<path>`, after | an image preview's alt text | Tooltip, 12 | |
| Before · W×H · After · W×H | under each side of an image preview | Tag, 4 | the image's size in pixels |
| Leave a comment | the summary box's placeholder | Hint, 8 | **GH** |
| Summary | the summary box, accessible name | Button, 3 | |
| `<file>` `<lines>` | a Look at pointer's tooltip | Tooltip, 12 | |
| Summary | the last step's next link | Button, 3 | |
| `<date and time>` | a comment time's tooltip | as the reader's locale writes it | **GH** |
| Walkthrough | the tab title before the page names the change | Heading, 3 | |
| Walkthroughs | the list page's title and tab | Heading, 3 | |
| Walkthrough · Viewed · Review · Last activity | the list's column headers | Heading, 3 | |
| Stop | the list page's header button | Button, 3 | stops the list's server |
| No walkthroughs. Run /walkthrough. | the list, when empty | Empty state, 8 | |
| List stopped. You can close this tab. | the list's banner after Stop | Notice, 12 | |
| N / M files viewed | the list's Viewed column | Chip, 4 | **GH** |
| `<time ago>` | the list's Last activity column | as the reader's locale writes it | |
| The list could not do that (N). | alert on the list page, when its server refuses with no reason | Notice, 12 | as "The walkthrough could not do that (N)." |

## Self-review (decisions 46 to 49)

VISION.md: self-review has no GitHub flow, so GitHub's review words do not apply. "GH word" says whether GitHub has one.

| String | Where | Cap | GH word | Note |
|---|---|---|---|---|
| Self-review | header label after the branch, every screen, 1440 and 390 | Tag, 2 | none (nearest: "Draft") | decision 46 |
| Comments go to your agent | header, after the label, 1440 only | Notice, 12 | none | decision 46 |
| To fix | tag on every comment in self-review, yours and the AI's; heading of the fix list (with N) | Tag, 2 | replaces **GH** "Pending" | decision 46 |
| Fix list | step list's last row, the fix list's title, the header button (1440 and 390) | Button, 3 | replaces "Summary" and **GH** "Finish your review" | decision 46 |
| Go to the fix list (G S) | tooltip of the header button | Tooltip, 12 | none | decision 46 |
| N to fix · Nothing to fix | tooltip of the step list row's count | Tooltip, 12 | none | decision 46 |
| Note to the agent | label over the fix list's textarea | Switch label, 3 (heading) | replaces **GH** "Finish your review" | decision 47 |
| Leave a note | its placeholder | Hint, 8 | after **GH** "Leave a comment" | decision 47 |
| Send to agent | the fix list's button | Button, 3 | none | kept (decision 47) |
| Add a comment to send the list. | under a disabled Send to agent | Hint, 8 | none | decision 47 |
| Nothing to fix. Comment on a line. | empty fix list | Empty state, 8 | none | decision 47 |
| Sent to the agent | heading after sending (with N), box title, farewell | Notice, 12 | none | decision 47 |
| N items. The agent is fixing them now. | the fix list's box after sending | Notice, 12 | none | decision 47; "1 item. The agent is fixing it now." |
| N items. The agent is fixing them in your conversation. | farewell, sent | Notice, 12 | none | decision 47 |
| Your fix list and Viewed marks are kept for next time. | farewell, nothing sent | Notice, 12 | none | decision 47 |
| Ask AI | the conversation's title, and the button that opens it | Button, 3 | none | the existing button (decision 48) |
| `<file>:<line>` | after the title: the lines it is about, a link | | | mono accent |
| Ask a question | the first question's placeholder; accessible name "Question" | Hint, 8 | none | decision 48 |
| Ask a follow-up | the follow-up field's placeholder; accessible name "Follow-up question" | Hint, 8 | none | decision 48 |
| Ask | sends a question | Button, 3 | none | decision 48 |
| Answering… | beside the spinner while the AI writes | | | existing |
| Add to fix list | on the item the AI proposes under an answer | Button, 3 (one over: the list's name is two words; GitHub's "Add suggestion to batch" is four) | none (nearest: "Add suggestion to batch") | decision 49 |
| Added to the fix list. | in place of that button once added; a polite live region | Notice, 12 | none | decision 49 |
| Undo | after it | Button, 3 | none | decision 41's word |
| Close | the conversation's × button, accessible name; tooltip "Close (Esc)" | Button, 3 | **GH** | decision 49; keeps nothing that was not added |
| The AI couldn’t answer. | in place of an answer | Notice, 12 | none | decision 48 |
| Try again | after it | Button, 3 | none | decision 48 |
| Ask AI about `<file>` line N | the conversation's accessible name | Tooltip, 12 | none | decision 48 |

Removed from self-review (PR review keeps them): Pending, Going out, Sent (heading), Summary, Finish your review, Finish review, Finish (390), Comment, Approve, Request changes, Submit review, "Ask AI: `<question>`" rows, "1 unresolved thread" count, "Accept", "Ignore" (decision 48, replaced by decision 49), "Add a comment to send it.", "N comments. The agent is fixing them; follow along there.", "N comments. The agent picks them up in your conversation.", "Your N comments and Viewed marks are kept for next time.".

## Ask AI in PR review (decisions 50, 51)

The conversation's own strings (Ask AI, the lines, Ask a question, Ask a follow-up, Ask, Close, Answering…, The AI couldn’t answer., Try again, Undo) are in Self-review above and are the same here.

| String | Where | Cap | GH word | Note |
|---|---|---|---|---|
| Reply | the action on an answer asked from a thread | Button, 3 | **GH** | adds a pending reply, `[AI]` |
| Added as a pending reply. | in place of Reply once pressed | Notice, 12 | none | with Undo |
| Add comment | the action on an answer asked from picked lines | Button, 3 | **GH** | adds a pending comment, `[AI]` |
| Added as a pending comment. | in place of Add comment once pressed | Notice, 12 | none | with Undo |
| Delete comment | the action when the AI agrees its own comment was wrong (both modes) | Button, 3 | **GH** ("Delete") | the card shows the comment it removes |
| Comment deleted. | in place of Delete comment once pressed, and in the thread (decision 41) | Notice, 12 | none | with Undo |

## Strings to remove from the existing page

Any string not listed above is removed. Grep the templates for at least: "GitHub" and "Claude Code" in any page string, "Could not reach the walkthrough page.", Approve and Flag on steps, Undecided, Decided, N decided, Changed since you decided, Still open, Goes out, Verdict, the session status words, Session messages, Being checked notices, New finding banners, Add to fixes, Not an issue, Accept, Reject, Ignore, Checklist and its Met / Partly / Not met buttons, Files to skim, Help, Icons, Keys, Appearance, Swipe to decide, Colour-blind diff, and "Copied from … line" with a single line where a range is copied.

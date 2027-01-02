# Projects and sessions

A project registers a repository or folder. A session keeps its conversation, model controls, draft, queue, and execution boundary. A worktree gives a session a separate Git checkout. A profile separates accounts and private data.

## Register and import projects

Use **New** to open an existing folder or clone into a new destination. Cloning uses an account you have already configured in the GitHub CLI. Moguri does not sign you in, switch accounts, or reuse Copilot credentials.

**Settings / Repositories** accepts reviewed lists of repository URLs, including common bullet and numbered-list formats. Choose the local parent folder, preview every normalized URL and destination, correct invalid entries, then import the reviewed list.

Imports are sequential. Cancelling stops remaining dispatches but preserves completed registrations and partial destinations for inspection. Existing matching checkouts are registered without being overwritten.

```sh
moguri project add /absolute/path/demo-app
moguri project clone REPOSITORY_URL /absolute/new-folder --confirm-write
moguri project import-preview repositories.txt --root /absolute/parent
moguri project import repositories.txt --root /absolute/parent --digest REVIEW_SHA --confirm-review
moguri project imports
moguri project import-read BATCH_ID
```

Use the digest from the current preview. Reusing a stale preview or repeating an import with an unknown outcome is not recovery.

## Project settings

Open a project's context menu or focus its name and press Shift+F10. Project settings include:

- Upstream, main branch, and branch naming.
- Read-only and denied folders.
- New-session control defaults.
- Project instructions, MCP configuration, and plan-file paths.
- Canonical SSH workspace mapping and Sandbox settings.
- Reviewed scripts and preview settings.

The session header's play button runs the project's run script in a terminal, or opens project settings when none is set. Project settings offer run commands detected from package.json, Makefile, Python, Cargo, Go or Docker Compose files; choosing one adds it as a script. A cleanup script runs before a session is deleted. If it fails, the delete dialog shows its output and offers **Delete without cleanup**. See [Scripts](../../vendor/moguri/docs/settings/project.md#scripts).

Saving a script or a branch pattern does not execute it or create a worktree. Missing default files are reported rather than created or pushed automatically.

Repository instructions normally use `AGENTS.md`. Nested instructions and supplementary `moguri.md` files apply along the selected path. Text instructions cannot override hard policy.

Changing a remote has its own exact-root review. It does not fetch, rewrite the history of old PR sources, or silently alter another linked worktree.

## Create an isolated worktree

Choose **Project settings / Isolated worktrees**, enter a new branch, and select an existing base ref. Creation does not fetch or switch the base checkout.

```sh
moguri workspace list PROJECT_ID
moguri workspace create PROJECT_ID docs/demo-update BASE_REF
moguri workspace inspect WORKSPACE_ID
moguri workspace session WORKSPACE_ID
```

Replace `BASE_REF` with a ref that actually exists in your repository. The returned workspace ID identifies the owned checkout.

Each worktree has its own writer lease and derived indexes. Archive or session deletion does not remove the checkout. Removal refuses dirty or untracked files, active jobs, and retained sessions, including archived ones.

```sh
moguri workspace remove WORKSPACE_ID --revision OBSERVED_REVISION --confirm-remove
```

Inspection and reconciliation keep partial creation or removal visible. Do not adopt an unregistered root by guessing its folder name.

## Group repositories

Drop a project onto the center of another project and name the folder. This changes navigation, not filesystem locations.

**New chat** on the group starts one chat for all of its repositories. Each Git repository gets its own worktree on its own branch, so the agent can edit, commit and run commands in all of them without touching your checkouts. Two chats on the same group never share a worktree. The chat opens right away: a repository's worktree is prepared just before the first message that names it, or for every repository when your first message names none, and the chat shows the progress. The button says which repository blocks the chat if one isn't ready. Group chats run Local only.

Files and Terminal have a repository picker, and **Code change** lists every repository of the chat. All three follow the same choice. Work items and workspace plan files still need a chat on the individual project. Grouping does not combine MCP grants, memory, or hooks. A command must pass the deny rules of every repository in the chat.

## Open pull requests for a group chat

1. Open **Code change** in the group chat. Each repository shows its branch and whether it has no changes, uncommitted changes, commits without a pull request, or a pull request.
2. Commit what you want to publish, or ask the agent to. Repositories with uncommitted changes are left out, and the form names them.
3. Select **Open draft pull requests...**, check each branch and base, and write a title and description.
4. Select **Push and open**. Moguri opens one draft per repository and links them to each other.

Run it again after more commits: a repository with an open pull request gets the new commits, never a second pull request. If one repository fails, the others still finish and the list says why. You merge each pull request yourself.

In the TUI, `/pr` lists the repositories and `/pr open TITLE` opens the drafts. It stops before the first push if a changed repository has uncommitted work. `/diff REPOSITORY`, `/files REPOSITORY [PATH]` and `/file REPOSITORY PATH` read one of them.

## Let one chat orchestrate a group

Turn on **Orchestrate** in the menu of a Local chat in a project group, or send `/orchestrator on`. That chat can read the group's other chats and send them work. It can't stop, hold or resume them, or answer their questions and approvals. Each group has one orchestrator. `/orchestrator off` ends it.

## Choose a profile

Use the desktop Profile selector, TUI F8, or CLI profile commands:

```sh
moguri profile list
moguri profile create Demo --color '#70538E'
moguri status --profile PROFILE_ID
moguri tui --profile PROFILE_ID
moguri desktop --profile PROFILE_ID
```

Creating a profile does not select it, copy another profile's data, or sign in. Accounts, settings, projects, sessions, artifacts, memory, and MCP grants remain scoped.

Omitted CLI or SDK scope means Default, not the last profile viewed in another client. `--profile` overrides `MOGURI_PROFILE_ID`.

Switching profiles preserves old work under its original owner. Global environment restrictions and hard budgets still apply. Profile deletion and merging are not available in this build.

## Drafts and prompt delivery

Drafts autosave after an editing interval. Only an acknowledged save is durable. Conflicts preserve local text and offer Reload saved draft or Keep my draft.

| Action | Behavior |
| --- | --- |
| Send | Admit the current prompt when the session can accept it. |
| Queue | Wait for the active turn before sending a new turn. |
| Hold | Save a queued prompt without starting it. |
| Steer | Deliver to the active turn at its next eligible model-step boundary. |
| Interrupt | Request cancellation, wait for settlement, then admit its prompt before ordinary queued work. |
| Stop | Stop the current owned work and hold undispatched input. It does not undo completed effects. |

A steer that misses its turn remains unapplied. Use the explicit Queue as new turn action rather than assuming it was sent.

Queue items can be edited, reordered, or removed only while unclaimed. Releasing queued work sends prompts serially. Restart does not automatically drain held queues.

```sh
moguri queue list --session SESSION_ID
moguri queue hold prompt.txt --session SESSION_ID
moguri queue edit QUEUE_ID revised-prompt.txt --session SESSION_ID
moguri queue run QUEUE_ID --session SESSION_ID
moguri queue remove QUEUE_ID --session SESSION_ID
moguri session stop --session SESSION_ID
```

Slash input has the same queue ordering. A held slash command is not executed eagerly and does not become ordinary model text.

## Schedule a prompt

In an ordinary idle chat, Cmd/Ctrl+Enter opens the send-now or scheduling choice. During active work it holds the prompt. Held slash input remains held.

Choose 5, 10, 30, or 60 minutes, or a custom local date and time. Repeated daylight-saving times show their exact occurrences; nonexistent times are rejected. Manage the result in **Automations / Scheduled prompts**.

The schedule captures the saved draft and its controls. A new draft remains independent. Send now and the timer can claim the original input only once. Stop pauses undispatched schedules; archive cancels them.

An example `timing.json` for a five-minute delay:

```json
{
  "kind": "delay",
  "minutes": 5,
  "timeZone": "UTC"
}
```

```sh
moguri scheduled create timing.json --session SESSION_ID
moguri scheduled list
moguri scheduled send-now SCHEDULE_ID
moguri scheduled cancel SCHEDULE_ID
```

Creation consumes the existing saved draft, not prompt text from the timing file. A delayed prompt can still be blocked by changed controls, unavailable models, or current policy.

## Run recurring automations

An automation runs a prompt, or a workflow of up to 10 prompt and script steps, once, every N minutes, daily, or on chosen weekdays in a timezone. Each run starts a new chat in the automation's project with the model, Env, autonomy, and budget captured when you saved it. One-time scheduled prompts are a separate, lighter feature.

- **Desktop:** **Automations / New automation** opens the editor. The **On schedule** switch turns an automation on or pauses it. Each automation shows its next run, captured controls, steps, and recent runs with **Open chat** and **Stop**. **Run now** starts one run; **Delete** keeps the run chats.
- **TUI:** **F9 / Automations** lists automations with **Run now** and **Pause** or **Turn on**. `/automations` lists them and their runs.
- **CLI:** `moguri automations create` reads a YAML or JSON workflow file.

A workflow file for a weekday report:

```yaml
name: Morning dependency check
schedule:
  kind: weekly
  days: [1, 2, 3, 4, 5]
  time: "09:00"
  timeZone: Europe/Rome
steps:
  - prompt: Summarize open dependency pull requests and failing checks.
  - script: scripts/check-deps.sh
    interpreter: sh
  - prompt: Write a short report of what the script found.
```

```sh
moguri automations create workflow.yaml --project PROJECT_ID --paused
moguri automations enable AUTOMATION_ID
moguri automations runs AUTOMATION_ID
```

Nothing runs until you turn an automation on, and Moguri must be running. A missed time runs once when Moguri is back and records how many were missed. A time is skipped, and recorded, while the previous run is still active. A failed, stopped, or partial step ends the run.

Script steps run the exact scripts in the project's repository trust on this Mac, without a model call, and ask for approval unless the captured autonomy approves automatically. They need Local, never fall back to another Env, and get no extra permissions. After a restart, nothing is replayed. [Implemented capabilities](../../vendor/moguri/docs/features.md) lists exactly what this release covers.

### Start an automation from an event

In the editor, set **Repeat** to **When something happens**, then choose where the event comes from:

- **GitHub:** a pull request, a failed check, a review, or an issue in one repository. You can limit it to a branch, label, or person.
- **Linear:** an issue assigned to the account of your Linear key.
- **A program on this computer (webhook):** a local address and a secret. Moguri shows the secret once and keeps no copy.

Moguri reads GitHub and Linear every 5 minutes. Turning the automation on starts nothing for what is already there. The first prompt gets the event's details, and `{{url}}`, `{{number}}`, `{{repository}}`, `{{event}}`, and `{{sha}}` in it are filled in. You choose how many runs an hour are allowed; further events wait.

`/automations triggers` lists these automations. In a workflow file, use `kind: event`:

```yaml
name: Fix CI on main
schedule:
  kind: event
  source: { type: github, repository: owner/repository, events: [check_failed], branch: main }
  maxPerHour: 6
  timeZone: Europe/Rome
steps:
  - prompt: Find out why the checks of {{url}} fail and fix it.
```

For a webhook, `moguri automations webhook-secret` prints a new secret and the digest that belongs in the file.

## Wait for CI, a release, or a time

Ask the agent to continue when CI is done, when a release is out, or "in 2 hours" or "tomorrow at 9". It registers a wait and ends its turn. Moguri then checks the actual source and resumes the chat with the result. You can also set a wait yourself:

| Command | What it does |
| --- | --- |
| `/waits checks [PR, SHA or link] [note]` | Waits for CI on a pull request, commit, or the chat's branch. |
| `/waits run ID or link [note]` | Waits for one workflow run. |
| `/waits release [tag or link] [note]` | Waits for that release, or the next one. |
| `/timer 2h check the deploy` | Resumes the chat then. `tomorrow 9:00` and `fri 18:30` also work. |

**Automations / Waiting** lists every chat's waits with a link to the chat and **Cancel**. In the TUI, they are in **F9 / Automations**. Stopping or archiving a chat ends its waits.

The chat gets each check's name, conclusion, and link. Failed, cancelled, skipped, and timed-out checks, and a commit without checks, are told apart. A source Moguri can't read never counts as a pass. Waiting for GitHub needs a Local chat; timers work in every chat. Moguri must be running: a timer that came due while it was closed fires once and says it is late.

Messages show their time, and the day too after 24 hours. Choose the 12-hour or 24-hour clock under **Settings / Interface / Appearance / Clock**, or with `/clock 24h`.

## Continue interrupted chats

Closing or quitting the desktop app saves unsent drafts and open queued-prompt edits first. When Moguri quits, restarts, or crashes while a chat is working, it records the running turn and the prompts that were waiting. Prompts you held stay held.

- **Desktop:** after reconnecting, **Continue interrupted work?** lists each chat with **Open**, **Dismiss**, and **Continue**, plus **Continue all**. The chat itself shows **Interrupted when Moguri stopped**.
- **TUI:** `/interrupted` lists them and takes `continue ID`, `continue all`, `dismiss ID`, `always`, or `ask`.
- **CLI:** `moguri interrupted` takes the same actions.

Continue asks the agent to check where it left off first, then runs the waiting prompts. Nothing the agent already did is repeated, and approvals, budgets, and autonomy are unchanged. Choose whether to ask or continue automatically under **Settings / Sessions / Confirmations / Interrupted chats after a restart**.

## Continue after a usage limit

When a subscription limit stops an agent's turn, the chat shows **Stopped at the usage limit**.

- **Continue automatically at HH:MM** continues that chat when the limit resets. It starts on; change the default under **Settings / Confirmations / Continue a chat when its usage limit resets**.
- **Continue all at reset** turns it on for every chat a limit stopped.
- **Continue on another account or model** lists what else the chat can run on. Nothing is switched for you.
- **New work at reset:** schedule a prompt in a blocked chat and choose **When the usage limit resets** as its time.

Moguri must be running at the reset time. A limit without a reset time, a spend or credit limit, and a turn whose tool effects are unconfirmed always wait for you. GitHub Copilot and ChatGPT report no reset time, so they offer none of this.

Before that happens, a chat shows **Usage limit is close** with the time of the reset. **Continue work when the limit resets** lets that chat go on by itself.

## Hand a task to another agent

**Hand off or ask for a second opinion**, above the conversation, opens one form for both:

- **Hand off:** a new chat with the model or custom agent you choose continues in the same folder and branch. The first chat stays as it is.
- **Second opinion:** the other agent reads the files and changes nothing. **Send advice to that chat** brings its answer back.

You see and can edit everything the other agent is told. It gets that note and the files, not the conversation. With a paired computer, **Where** continues the task there from the pushed branch, so commit and push first. `/handoff` does the same in the desktop app and the TUI.

## Work on another computer

Run Moguri on a computer that stays on, and work with it from your laptop. Both need Tailscale, or an SSH tunnel, and the same Moguri version.

1. On the other computer, run `moguri serve --pair`. It prints an address and a code that works once, for five minutes. If the desktop app runs there, turn on **Let paired computers use Moguri here** and choose **Create a pairing code** instead.
2. Publish it on your tailnet with `tailscale serve --bg --https=8446 http://127.0.0.1:47841`. Never use Tailscale Funnel for this.
3. On your laptop, open **Settings / Integrations / Other computers** and enter the address and the code.

The sidebar then lists that computer's chats, those that need you first. Choose one to work there. **Back to this computer** returns. In the TUI, `/computers` lists every computer and its chats, and `/computers here` comes back.

Agents, files, accounts, and keys stay on the computer they belong to. A paired computer can start agents and commands there as you, so pair only your own. **Remove** and **End access** close that access at once. See the [full reference](../../vendor/moguri/docs/settings/other-computers.md).

## Use one chat for everything

**Settings / Experimental / One chat** replaces the window with one box. Write what you want; Moguri picks the project, starts the work, and shows a card for each task with the agent's own reply. It asks when it is not sure which project you mean. **Wrong project** stops a task so you can correct it.

**Attach** adds files, folders, GitHub items, or another session, and you can paste images. Every task the message starts gets them. Type `/` for the slash commands that work here, such as `/review` or `/fix-ci`: the task runs them. `/stop` stops Moguri from picking a project.

The same chat is on your phone and in the terminal, where `/one-chat` opens it. You turn the mode on from the computer, not from the phone.

This is experimental and off by default. While it is on, Moguri may start work in any imported project without asking first. Approvals, budgets, and merge rules stay as they are. **Standard view** turns it off, and every task stays as an ordinary chat. See the [full reference](../../vendor/moguri/docs/settings/one-chat.md).

## Keep ideas for later

**Ideas**, in the sidebar, holds things you don't want to start yet. Write one and mention a project with `@` to assign it. **Start work** opens a chat with it. Nothing runs until then.

## Follow Claude Code sessions started outside Moguri

Moguri can list the Claude Code sessions you run in a terminal, show them as normal chats, answer their permission requests and questions, write to them, notify your phone about them, and take one over. It is off by default.

1. Turn on **Settings / Models / Providers / Claude Code sessions outside Moguri**. Sessions appear in the sidebar under **External sessions**, with the orange Claude logo. On the phone they are in the **External** tab.
2. For live activity, approvals and messages, choose **Review and install the hook…**. It shows the exact change to your Claude Code settings before anything is written.

The list shows working, waiting and idle sessions. **Show all** adds finished, failed and stopped ones. Search by name, folder or provider, filter by provider, status or last update, and change the order with the buttons above the list.

Open a session to read it like any other chat: prompts, formatted answers, thoughts, and tool calls with their results. The right sidebar has **Insights**, **Code change**, **Files** and **Plan**, all read-only. Terminal, Browser, Side chat and Work item need a Moguri chat, so take the session over to use them.

The message box writes to the session, and says what will happen when you send. It works the same on the phone:

| Session | What your message does |
| --- | --- |
| Working | Claude reads it after its current step. |
| Idle in a terminal | The session wakes up and takes it as its next prompt. |
| Idle in the background, or ended | It continues in the background with your message as a prompt. |

A message Claude hasn't read yet is listed under **Waiting messages**, where you can withdraw it.

If you installed the hook before Moguri 0.37.5, choose **Review and update the hook…** once. A session can be woken after it has stopped at least once with the new hook. Sessions idle for more than 24 hours, and sessions on Windows, don't wake up: the message waits for their next prompt.

A permission request shows the tool with **Allow this call** and **Deny**, in the session and at the top of the Inbox. Only you answer it. If you don't, Claude Code asks in its own terminal after 25 seconds. When Claude asks you something, a question box shows the offered answers as buttons, with a field for your own words. Several questions are sent together with **Send answers**. **Don't answer** tells Claude that you decline. Questions are in the Inbox too.

To get a notification on your paired phone when a session needs you, finishes or fails, open it and choose **Follow**. For every session, turn on **Notify my phone about all Claude Code sessions** in the same settings as the watch switch. Both are off by default, and your choice for one session wins. Since Moguri 0.38.3, a session you don't follow doesn't notify your phone, not even about a permission request.

**Take over** starts a new Moguri chat from a copy of the conversation; the original keeps its history.

Moguri doesn't own these sessions, so its budgets and approval rules don't apply to them. Turning the switch off removes the hook first. In the terminal UI, use `/external`.

## Skim the Inbox

**Inbox** lists what waits for you across projects. Unread entries are on top: questions, approvals, possible questions, failures, pull requests ready to merge, reviews, then updates. **Question** means the agent asked explicitly. **Possible question** means only its wording suggests that it waits for an answer.

Open an entry to read the agent's last message beside the list. It moves to **Read**. Reply, answer, or approve there, and the next unread entry opens. The reply is the chat's own draft, so unsent text is kept.

| Key | Action |
|---|---|
| J / K | Next or previous unread entry |
| R | Write a reply; Enter sends it |
| S | Snooze |
| U | Mark read or unread |

Snooze hides an entry for 1, 6 or 20 hours, until next Monday at 9:00, indefinitely, or until a time you pick. It waits under **Snoozed** and comes back as unread. Something new in the same chat still appears.

A code review that finished, failed, or was interrupted appears too, also for a pull request without a chat. **Open the review** shows its result and notes. Opening the chat alone doesn't mark it read.

**Ready to merge** opens the pull request in the chat's Code change panel. Inbox never merges. Reading, snoozing, or deleting an entry never answers a question, approves a tool, or stops work.

### Check drafts and send later

The **Drafts** tab lists text you wrote in any chat and did not send. Open one to check or edit it, then choose **Send**, **Send later**, or **Discard**. Discard can be undone.

**Send later** offers 1 hour, 6 hours, tomorrow or next Monday at 9:00, or a time you pick. It is also beside the reply button. The **Scheduled** tab lists what waits. Send it now, change its time, or take it back to drafts. Moguri must be running at that time; an overdue message is sent once after it restarts.

In the terminal UI, use `/inbox` and `/inbox snooze ID 1h`.

## Answer questions

A real question shows its exact choices or a freeform answer field. A Guided recommendation is advice from the current solver, not an accepted answer.

Choosing an offered answer preserves unrelated draft text. Answer question can consume the saved text explicitly. Cmd/Ctrl+Enter still holds instead of answering.

```sh
moguri question list
moguri question read QUESTION_ID
moguri question answer QUESTION_ID answer.txt --revision OBSERVED_REVISION
moguri question answer-draft QUESTION_ID --revision OBSERVED_REVISION
```

A stale, cancelled, or interrupted question rejects input. Never put credentials in an answer. Answering a question is not a tool approval or a memory promotion.

## Attach context

Use the Attach menu or an explicit typed picker. Prefixes stay literal until you choose a source.

| Source | Selection |
| --- | --- |
| Project file or folder | `@project-name/path` |
| Local file or folder | `^/absolute/path` |
| Session text | `:session-name` |
| Issue or PR | `#NUMBER` in a project, or an explicit `owner/repo#NUMBER` |
| GitHub file | Choose the explicit repository and file through the GitHub picker. |

In the desktop app, a chip appears at once and loads in the background while you keep typing. You can cancel it, and choosing the same unchanged item twice keeps one copy.

Captured context is immutable. Editing the original later does not change the saved attachment. Remove deletes draft context, not the original file or sent history.

Folders, GitHub references, and session-text snapshots show a source preview and require the current digest before confirmation.

```sh
moguri context file /absolute/path/example.txt --session SESSION_ID
moguri context image /absolute/path/example.png --session SESSION_ID
moguri context folder /absolute/path/examples --session SESSION_ID
moguri context folder /absolute/path/examples --session SESSION_ID --digest REVIEW_SHA --confirm-review
moguri context session SOURCE_SESSION_ID --session DESTINATION_SESSION_ID
```

Text pastes over 50 logical lines become retained `paste_file` attachments, up to 128 KiB. Models receive a descriptor and use bounded approved reads. A failed save preserves unsent text.

Images must be supported by the selected model. Unsupported image context blocks admission instead of silently dropping the image. Input images are bounded to 8 MiB and 16 million pixels. Folder capture is bounded to 200 UTF-8 files and 2 MiB, with ignore and protected-path rules.

Click an image in the desktop app to open it. **Copy image** puts the image itself on the clipboard. An image you haven't sent yet also has **Mark up**, with a pen and an arrow in black or white. Saving replaces the attachment, not the original file.

## Read PDF, Word, and Excel files

Use **Attach / Local file** for `.pdf`, `.docx`, and `.xlsx`. Extraction is local. Models receive descriptors, then use bounded approved page, section, cell, or search reads.

```sh
moguri context document /absolute/path/example.pdf --session SESSION_ID
moguri context documents --session SESSION_ID
moguri context document-read ATTACHMENT_ID --session SESSION_ID --filters '{"page":1,"limit":4096}'
moguri context document-read ATTACHMENT_ID --session SESSION_ID --filters '{"sheet":"Sheet1","range":"A1:D20"}'
moguri context document-search ATTACHMENT_ID --session SESSION_ID --filters '{"query":"example","limit":5}'
```

Originals are limited to 8 MiB, ZIP expansion to 32 MiB, PDFs to 200 pages, and spreadsheets to 32 sheets and 50,000 actual cells. Extraction is bounded to 2 MiB. The combined context limit is 16 attachments and 12 MiB, counting original and extracted bytes.

Encrypted, malformed, or unsupported content fails explicitly. There is no OCR, external conversion, formula recalculation, or external-link fetching. Word extraction is not a full visual-layout renderer.

## Side chats and child sessions

Side chat is a separate read-only conversation. New side questions capture the parent's latest retained public context, not its unsent draft. It cannot promote itself to a write-capable agent.

User-created agent children and optional model-created tool-less subagents are different features. Navigation nesting does not grant coordination or write authority. Model-owned subagents cannot be detached into ordinary sessions.

Use `/side` to open the side conversation, or `/side QUESTION` to send that specific question. Use `/subsession` only when you want a separate attached agent session.

## Session groups and other projects

A session group's overview shows each chat's status, running time, tokens and estimated USD, the group totals and wall-clock time, and the chats waiting for approval. Desktop, TUI and CLI show the same numbers. A chat counts only while it is in the group, and unknown usage is never shown as zero.

**Stop group** first shows the exact chats it will stop, then stops each one through the ordinary stop path and reports each outcome. If the set of chats changed after you reviewed it, the stop is refused. Groups have no budget of their own and can't span projects.

`/project-session PROJECT TASK` starts a linked child session in another project that the current session can message and wait for. When an agent wants to do the same, it asks you first, unless your prompt names that project.

Taggable `@` personas also run as linked subsessions. They start off; enable one under **Capabilities > Custom agents**, `/personas` or `moguri personas`, then tag it in a message. It runs under Manual autonomy and replies to the chat that tagged it.

## Plans, artifacts, and terminal output

The Plan view shows a checklist explicitly supplied by the owning model. Checkmarks and estimates do not prove completion. A workspace plan file is a separate reviewed document.

Artifacts retain plans, decisions, answers, notes, and reports. One saved from a chat is deleted with that chat; one made without a chat stays until you delete it. Artifacts preserve source and edit history without becoming instructions or permissions.

An example `document.json`:

```json
{
  "kind": "plan",
  "name": "Demo plan",
  "text": "Read the project instructions before editing files."
}
```

```sh
moguri artifact create document.json --session SESSION_ID
moguri artifact read ARTIFACT_ID
moguri artifact export ARTIFACT_ID --output /absolute/new-export.json
```

Exports create a new private file rather than overwriting a different existing file. Review sensitive text before explicitly copying artifacts into Git.

The User terminal is your console. Agent terminal shows the agent's approved commands and output. The agent does not read private User or Global console buffers automatically.

When an agent reply has a shell code block (`bash`, `sh`, `zsh`, `shell`, `console` or `terminal`), its **Run in terminal** play button opens this chat's User terminal and types the command there as if you had typed it. It runs in that console's current folder. A block that starts with `cd <dir>` says it moves the terminal to that folder, and the console stays there afterwards. Archived chats have no Run button.

Hiding Terminal does not close its shell. Use Close terminal to stop the owned console. A service restart can reattach an authenticated console without replaying input; ordinary service stop closes known owned groups.

## Archive, delete, and recover

Archive preserves the conversation and drafts, stops selected owned work, and holds pending prompts. Delete removes session data but preserves external PRs, repositories, worktrees, artifacts made without a chat, and accounting. The artifacts the session saved (notes, plans and kept answers) are deleted with it, so export what you want to keep first.

Permanent deletion also removes candidates and generated proposals originating from that session. Child-tree actions require the configured cascade or detach choice. Unknown effects block deletion until inspection.

```sh
moguri session archive --session SESSION_ID --children detach
moguri session restore --session SESSION_ID
moguri session resume --session SESSION_ID
```

Resume authorizes continuation after inspection. It does not prove that every child process was cleaned up. Interrupted tools and unknown command outcomes are not replayed.

Automatic archive and delete start off. Their ages differ, and drafts, pending input, active descendants, consoles, or unconfirmed effects prevent automatic cleanup.

For execution boundaries, use [permissions and execution](execution.md). For errors, use [troubleshooting](troubleshooting.md).

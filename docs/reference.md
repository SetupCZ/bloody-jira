# bloody-jira · Reference

[Quick start](../README.md#install) · [Keybindings](#keybindings) · [Session storage](#resume-a-session) · [Development](#development) · [Limitations](#limitations)

Examples use the binary in `dist/` from the repository root.

## Live Jira

[Connect Jira](../README.md#connect-jira) first. `JIRA_BOARD_ID` takes precedence over `JIRA_PROJECT_KEY`. Unset the board ID to let the project choose its first board.

The environment variables `ATLASSIAN_BASE_URL`, `ATLASSIAN_EMAIL` and `ATLASSIAN_API_TOKEN` are picked up as fallbacks automatically (also `ATLASSIAN_BOARD_TOKEN` / `PERSONAL_ATLASSIAN_API_TOKEN` as token fallbacks). `JIRA_*` variables and CLI flags take precedence.

Flags mirror the environment variables:

```bash
./dist/bloody-jira --url https://yourorg.atlassian.net --email you@example.com --token "$JIRA_API_TOKEN" --board 42
```

Jira Cloud uses REST API v3 by default. For Jira Server/Data Center set `JIRA_API_VERSION=2` (or `--api-version 2`). For a PAT on Data Center omit `JIRA_EMAIL` and the token is sent as a Bearer token.

Optional:

```bash
export JIRA_STORY_POINTS_FIELD="customfield_10016"
export VISUAL="code --wait"   # default editor for summary/description (falls back to $EDITOR, then vi)
```

The terminal title follows the board name, `Backlog`, or the issue key and summary.

### Open an issue by key or URL

Run `bloody-jira APP-123` or `bloody-jira https://yourorg.atlassian.net/browse/APP-123` to open an issue directly. Press `[` to return to your saved session.

## Keybindings

`Ctrl-D` / `Ctrl-U` move down / up by half the focused area's height. This works in board columns, the backlog, all detail panels, pickers and help. For wrapped cards and relations, the cursor lands on the closest issue.

### Global

| Key | Action |
| --- | --- |
| `q` | Quit |
| `?` | Help |
| `c` | Create an epic from the grid or a child from issue details. `Tab` switches fields, `Ctrl-T` cycles Epic/Story/Sub-task, `Ctrl-A` toggles assignment to yourself, `Ctrl-S` creates and opens the issue, `Esc` cancels. |
| `Cmd-K` / `Ctrl-K` | Search Jira issues and open the selected result |
| `/` | Highlight matches as you type. `Enter` confirms the first match; `n` / `N` cycle forward / backward. `Esc` cancels a preview or clears a confirmed search. |
| `o` | Open menu. Type `oj` for Jira, `om` for the GitLab MR, or `od` for a configured diff viewer. `Esc` cancels. |
| `y` | Copy the Jira link for the highlighted card, ancestor, relation or Parent property. Elsewhere in detail, copy the current issue link. |
| `r` | Refresh board (grid) / open reporter picker (detail); `Ctrl+R` or `F5` refresh detail |
| `1` / `2` / `3` | Board / Backlog / Favorites |
| `f` | Star or unstar the current issue. Favorites are local to the Jira site and account, shared across boards. |
| Favorites | `j/k` navigate, `h` fold or go to parent, `l` expand or enter branch, `Enter` open, `b` blocked only, `/` search visible branches, `r` refresh. Each starred parent shows counts across all descendants, including folded branches, subtasks and older Done issues. Flagged work counts as blocked unless completed. |
| `Tab` | Toggle Board ↔ Backlog (grid) / cycle detail panels |
| `[` / `]` | Back / forward through board, backlog and issue history |
| `Esc` | Cancel a dialog or search, clear a selection or filter, otherwise go back |

### Board

| Key | Action |
| --- | --- |
| `h` / `l` or arrows | Move between columns |
| `a` | Search and filter by assignee |
| `s` | Start or end standup |
| `p` | Start, pause or resume the standup timer |
| `Ctrl-P` / `Ctrl-N` | Previous / next speaker in the shuffled order |
| `j` / `k` or arrows | Move between issues |
| `g` / `G` | First / last issue |
| `m` | Choose a destination column for selected cards |
| `u` / `Ctrl-R` | Undo / redo the last move |
| `Space` | Toggle selection |
| `Esc` | Clear selection, then filter, then go back |
| `Enter` | Open issue detail |

Board cards show the key and wrapped summary in bold using the issue type’s color, followed by the assignee, parent key and highlighted MR link when available.

On live boards, the Backlog column is hidden. Press `2` to see the backlog. Done shows issues edited within the last 15 days. The cutoff uses Jira’s `updated` timestamp and the statuses mapped to the Done column. Boards without a column named Done use Jira’s Done status category.

Press `s` to shuffle everyone assigned to an issue in the board columns. The board filters to the first speaker with the timer paused at `02:00`. Press `p` to start. At `00:00` the timer stops and the current speaker stays selected. Press `p` to restart their timer or `Ctrl-N` to start the next turn. `Ctrl-P` revisits the previous speaker. Switching speakers resets the timer to two minutes and preserves a manual pause. The timer continues in issue details. Pressing `Ctrl-N` on the last speaker, pressing `s`, or switching to Backlog ends the round and restores the full board.

For an untimed filter, press `a`, type a name and press `Enter`. `Esc` clears selected cards first, then the filter. Changing filters or speakers clears card selections.

### Backlog

| Key | Action |
| --- | --- |
| `j` / `k` or arrows | Move through issues across sprint groups |
| `g` / `G` | First / last issue |
| `m` | Move selected cards to a sprint or Backlog |
| `u` / `Ctrl-R` | Undo / redo the last move |
| `Space` | Toggle selection |
| `Esc` | Clear selection or go back |
| `Enter` | Open issue detail |

### Moving cards

Select one or more cards with `Space`, press `m`, type a destination and confirm with `Enter`. A batch counts as one move. On Board and Backlog, `u` restores each issue’s original status or sprint and `Ctrl-R` reapplies the move. These commands write to Jira and use the current session’s move history. If a workflow blocks a reverse transition, the failed cards remain available for retry. A new move clears redo.

### Issue detail

New issues open with **Description** focused. Press `h` for Header or `l` for Relations, then `l` again for Properties. `Tab` cycles through all four sections. Relations and Properties expand on focus and shrink back to give Description more space.

1. **Header** — one-line ancestor breadcrumb (codes + last epic name, selected link in `[brackets]`), full title, metadata, assignee/reporter/labels.
2. **Description** — scrollable Markdown and Jira rich text. Headings show their level (`## Foo` → `2⃞ Foo`) in progressively softer blues. Bold, italics, nested lists, inline code and fenced code blocks render in place. Code blocks highlight common keywords, strings and numbers.
3. **Relations** — children first grouped by issue type, then linked issues grouped by link type, parent last; each block shows summary + description preview.
4. **Properties** — one property per row, selectable and editable, at the very end.

Each section has its own editing behavior:

| Focused section | Keys |
| --- | --- |
| **Header** | `j` / `k` select an ancestor, title, status, assignee, reporter or labels · `Enter` open selected ancestor · `e` edit highlighted field (on the breadcrumb, change the current issue’s parent) · shortcuts: `u` title, `s` status, `a` assignee, `r` reporter, `p` parent |
| **Description** | `j` / `k`, `↑` / `↓`, `PgUp` / `PgDn`, `g` / `G` scroll · `e` edit description in `$VISUAL` / `$EDITOR` |
| **Relations** | `j` / `k` select relation · `Enter` open relation · `n` add relation (filterable link type + issue search) · `e` edit selected relation type/direction · `x` / `Delete` remove linked issue |
| **Properties** | `j` / `k` or `↑` / `↓` select property · `g` / `G` first/last · `Enter` or `e` edit selected property |

Breadcrumbs run from the highest ancestor to the direct parent and its summary. Header and relation titles show **key · summary** in purple for epics, green for stories, blue for sub-tasks, red for bugs and cyan for other types. Status and people share the metadata row below. Priority and story points are editable in Properties alongside status, assignee, reporter, parent and labels.

**Labels:** Type a comma-separated list in Header or Properties. `↑` / `↓` select a suggestion from loaded tickets or Jira, `Tab` completes the current label, and `Enter` saves the list. You can also type a new label directly.

**GitLab MRs:** Board cards and issue headers show `MR !123` badges for merge requests linked in Jira. Set `GITLAB_HOST` or `GITLAB_BASE_URL` to recognize links to a self-hosted GitLab instance. Browsing links requires no GitLab token. In Properties, `m` jumps to the first linked MR. On an MR row, `Enter` or `om` opens it in your browser and `y` copies the URL.

### Optional diff viewer

Register a [Lua diff handler](plugins.md#view-a-merge-request-diff) to enable `od`. On an MR row it receives that link directly. Elsewhere, choose from the linked merge requests if there are several.

Local find is case-insensitive. Board and backlog searches move the cursor without changing the selected batch. Description highlights each occurrence in the rendered text, including code. Relations searches each card once, including its assignee, title and full loaded description beyond the three-line preview. Clear the search with `Esc` before using `n` to add a relation.

Global detail keys: `oj` open current issue in Jira browser, `Cmd-K` or `Ctrl-K` search Jira, `Esc` / `[` / `Backspace` back in view history, `]` forward, `?` help. Ghostty users can forward `Cmd-K` instead of clearing the terminal with `keybind = super+k=csi:107;9u`.

### Resume a session

`[` and `]` restore the grid cursor, panel, selected fields, relation and description scroll position for each visit. Quit with `q` and launch `bloody-jira` again to resume the last view and its navigation history. After `Esc` takes you back, `]` goes forward again.

Navigation is saved under `$XDG_STATE_HOME/lazyjira` (default `~/.local/state/lazyjira`), separately for each Jira site, email and board or project. Demo has its own session. Issue content is fetched again on startup. Remove the corresponding `*.blood.json` file while the app is closed to reset its session.

### Selectboxes and pickers

| Key | Action |
| --- | --- |
| typing | Live-filter items (link types, statuses, users, priorities) or search issues |
| `↑` / `↓` | Move selection |
| `Enter` | Apply |
| `Esc` | Cancel |

## Development

On Apple silicon with macOS 15+, install [Blood](https://github.com/anomalyco/blood#get-started) (tested with 0.0.25) and Xcode Command Line Tools (`xcode-select --install`). Build from a checkout:

```sh
git clone https://github.com/SetupCZ/bloody-jira.git
cd bloody-jira
mkdir -p dist
blood pkg fetch
blood build --release -o dist/bloody-jira
./dist/bloody-jira --version
```

Run `blood test`, `blood check` and `blood lint` sequentially from the repository root. Rebuild the executable after source changes.

With Lua and Bun installed, `bun bench/plugins.js` exercises plugin discovery, keyboard input, commands and lifecycle events in an isolated terminal.

- `main.blood` drives [Blood's TUI runtime](https://github.com/anomalyco/blood/tree/v0.0.25/pkg/tui) and session persistence. `host.c` manages raw mode, polls keyboard input alongside libcurl, and handles Unix sockets and macOS actions.
- `plugins.blood` loads and dispatches [Lua plugins](plugins.md). `host.c` runs each module in a separate process and enforces callback deadlines.
- `input.blood` maps the runtime's decoded key events to shortcuts. `navigation.blood` and `moves.blood` handle history and batch changes.
- `jira.blood` loads the current issue before board data on resume. It prefetches focused issues after 350 ms of inactivity and reuses their main fields for 30 seconds. `demo.blood` contains the offline fixture and help text.
- `screen.blood` paints a retained canvas using `terminal.Grid`. The runtime encodes only changed cells. `view.blood`, `grid.blood`, `detail.blood`, `description.blood` and `dialogs.blood` lay out the views in terminal cells.

The optional PTY benchmark uses Bun and a headless terminal to measure time to visible content and peak memory. From the repository root:

```bash
bun install --cwd bench
bun bench/terminal.js
```

Set `LIVE=1` to include Jira latency. Alongside `JIRA_BOARD_ID`, set `BENCH_FIRST` to the initially selected issue key, `BENCH_BOARD_MARKER` to another visible card key, and `BENCH_DETAIL` to a visible snippet of the selected issue's description. Set `BENCH_ISSUE` and `BENCH_TARGET_DETAIL` to the key and description snippet for the direct-open test. Keep these values in your local environment. The JSON files in `bench/` are historical measurements labeled with the binary paths used at the time.

## Limitations

- Summary/description editing uses plain text; description saving converts it into ADF paragraphs, replacing existing rich formatting.
- Comments, attachments, worklogs and editing components are not included yet.
- Linked issue relations can be added/removed; subtask/child relations are managed by Jira and cannot be unlinked here (parent can be changed via `p`).
- User pickers use Jira's assignable-user search; large instances may return Jira's default page of users rather than a full directory search.
- One board at a time. Set `JIRA_BOARD_ID` / `--board` or `JIRA_PROJECT_KEY` / `--project`.
- Child issue lookup uses JQL `parent = KEY` and relation description enrichment is best-effort; failures do not break the detail view.
- Issue search uses Jira's issue picker (`/rest/api/{version}/issue/picker`) with a JQL fallback; search from a grid uses the current cursor issue only as project context.
- No persistent offline cache yet (only in-memory TTL caches).

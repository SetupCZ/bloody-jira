<h1 align="center"><img src="docs/images/banner.png" alt="bloody-jira — Jira in your terminal" width="100%"></h1>

<p align="center">
  <strong>Move a sprint’s worth of tickets. Undo it with one key.</strong>
</p>
<p align="center">
  <a href="#install">Quick start</a> ·
  <a href="#connect-jira">Connect Jira</a> ·
  <a href="#run-a-standup">Standup</a> ·
  <a href="docs/reference.md#keybindings">All shortcuts</a> ·
  <a href="docs/plugins.md">Lua plugins</a>
</p>

**bloody-jira** is a keyboard-driven Jira client written in [Blood](https://blood-lang.org). Open a ticket by key, follow a dependency, then press <kbd>[</kbd> to land back on the exact card you left. Quit halfway through and your next session picks up there.

### Install

**macOS 15+ · Apple silicon**

```sh
curl -fsSL https://github.com/SetupCZ/bloody-jira/releases/latest/download/install.sh | bash
```

The [installer](install.sh) verifies the prebuilt binary and installs it to `~/.local/bin`. Run the same command to update. [Build from source](docs/reference.md#development)

### Connect Jira

For **Jira Cloud**, create an [Atlassian API token](https://id.atlassian.com/manage-profile/security/api-tokens). Set `JIRA_API_TOKEN` through your shell or secret manager, then replace the site, email and board ID below with yours.

```sh
export JIRA_BASE_URL="https://yourorg.atlassian.net"
export JIRA_EMAIL="you@example.com"
export JIRA_BOARD_ID="42"

bloody-jira
```

Check the board name before moving cards. **Live moves, undo and redo all write to Jira** and follow your workflow permissions.

```sh
bloody-jira APP-123                                    # Open an issue by key
bloody-jira https://yourorg.atlassian.net/browse/APP-123
bloody-jira --board 84                                 # Switch boards for this launch
bloody-jira --help                                     # Show flags and environment variables
```

- **Wrong board?** A board ID takes priority. To use the first board for a project, unset `JIRA_BOARD_ID` and run `bloody-jira --project APP`.
- **Data Center?** Set `JIRA_API_VERSION=2`. For a personal access token, omit the email, including any [email fallbacks](docs/reference.md#live-jira), to use Bearer authentication.
- **Need comments, attachments or worklogs?** Type `oj` to open the issue in Jira. [Full limitations](docs/reference.md#limitations)

## 1. Introduction and Goals

Press <kbd>?</kbd> for help in the app or <kbd>q</kbd> to quit.

### Work the board

| I want to… | Press |
| :--- | :--- |
| Switch between Board, Backlog and Favorites | <kbd>1</kbd> · <kbd>2</kbd> · <kbd>3</kbd> |
| Change columns or move between cards | <kbd>h</kbd> / <kbd>l</kbd> · <kbd>j</kbd> / <kbd>k</kbd> or arrow keys |
| Jump half a screen down or up | <kbd>Ctrl</kbd>+<kbd>D</kbd> / <kbd>Ctrl</kbd>+<kbd>U</kbd> |
| Find text in this view | <kbd>/</kbd> then <kbd>n</kbd> / <kbd>N</kbd> for next / previous |
| Search Jira across issues | <kbd>Ctrl</kbd>+<kbd>K</kbd> |
| Filter the board by assignee | <kbd>a</kbd> · <kbd>Esc</kbd> to clear |
| Copy the issue link or open it in Jira | <kbd>y</kbd> · <kbd>o</kbd> then <kbd>j</kbd> |

On a live board, **Done** shows issues updated in the last 15 days. **Backlog** has its own view: press <kbd>2</kbd> to move work between sprints.

### Move a batch

Press <kbd>Space</kbd> on each card, then <kbd>m</kbd> to pick a destination. Confirm with <kbd>Enter</kbd>. On the board, choose a column. In the backlog, choose a sprint. Press <kbd>u</kbd> to undo the batch or <kbd>Ctrl</kbd>+<kbd>R</kbd> to redo it.

### Follow a ticket

<kbd>Enter</kbd> opens the description. Press <kbd>l</kbd> to see related issues, then <kbd>Enter</kbd> to follow one. Use <kbd>[</kbd> and <kbd>]</kbd> to go back and forward through your trail.

- **Edit a field:** <kbd>Tab</kbd> cycles through panels. Highlight a field and press <kbd>e</kbd>. From the header, <kbd>s</kbd> changes status and <kbd>a</kbd> changes assignee.
- **Create a child:** Press <kbd>c</kbd> on an open issue. Check the parent and type, fill in the form, then press <kbd>Ctrl</kbd>+<kbd>S</kbd> to create and open it.

> [!IMPORTANT]
> Saving a description replaces rich formatting with plain-text paragraphs. Use `oj` to edit in Jira when formatting matters.

### Review a linked merge request

Look for an **MR !123** badge on a card or issue. bloody-jira reads merge request links from Jira, so **you don’t need a GitLab token to browse them**. For self-hosted GitLab, set `GITLAB_HOST` to your hostname.

| Action | Keys |
| :--- | :--- |
| Jump to the first linked MR in Properties | <kbd>m</kbd> |
| Open an MR in your browser | <kbd>o</kbd> then <kbd>m</kbd> |
| Copy the selected MR’s URL | <kbd>y</kbd> on its row |
| Send the MR URL to a [Lua diff viewer](docs/plugins.md#view-a-merge-request-diff) | <kbd>o</kbd> then <kbd>d</kbd> |

The `od` shortcut appears when a plugin registers a diff handler. The plugin handles GitLab authentication, downloads and cleanup.

### Keep an eye on an epic

Press <kbd>f</kbd> on an epic, then <kbd>3</kbd>. **Favorites** shows its stories and subtasks across boards. Fold a branch with <kbd>h</kbd>, expand it with <kbd>l</kbd>, or press <kbd>b</kbd> to isolate blocked work. The totals still count folded descendants.

### Run a standup

On the board, press <kbd>s</kbd> to shuffle assignees and show the first speaker’s cards. The clock starts **paused at 02:00**.

| <kbd>p</kbd> | <kbd>Ctrl</kbd>+<kbd>N</kbd> | <kbd>Ctrl</kbd>+<kbd>P</kbd> | <kbd>s</kbd> |
| :---: | :---: | :---: | :---: |
| Start or pause | Next speaker | Previous speaker | End the round |

At **00:00**, the clock stops. The speaker stays on screen until you move on. Press <kbd>p</kbd> to give them another two minutes.

### Make it yours

[Lua plugins](docs/plugins.md) can add shortcuts, open issues, respond to view changes and launch a diff viewer. Run `bloody-jira --plugins` to see what’s installed. Lua is optional.

## 2. Context and Scope

<details>
<summary><strong>Where your data goes</strong> · local state and optional integrations</summary>

```mermaid
flowchart LR
  User -->|Keyboard| Client[bloody-jira]
  Client <-->|Issues and edits| Jira
  Client <-->|Favorites and history| State[Local state]
  Client -->|Selected merge request URL| Viewer[Lua diff viewer]
```

| Connection | What it does |
| --- | --- |
| User | Drives the terminal and chooses when to save changes. |
| Jira | Supplies live issues and controls permitted transitions. |
| [Local state](docs/reference.md#resume-a-session) | Stores navigation and favorites under `~/.local/state/lazyjira` by default. Live issue content reloads on startup. |
| [Lua diff viewer](docs/plugins.md#view-a-merge-request-diff) | Receives the selected MR link when you press `od`. The plugin handles any authentication and downloads. |

</details>

## 3. Quality Requirements

| Action | What to expect |
| --- | --- |
| Open a relation, quit with `q`, then relaunch | The issue reopens. `[` returns to the previous selection. |
| Undo a batch move | Each returns to its original column. Jira can [reject a reverse transition](docs/reference.md#moving-cards). |
| Start the standup clock and open a ticket | The clock continues in detail and stops at zero. |

See the [keyboard reference](docs/reference.md#keybindings) for every panel or [development guide](docs/reference.md#development) for tests and benchmarks.

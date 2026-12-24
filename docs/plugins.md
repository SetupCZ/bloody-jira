# Lua plugins

[bloody-jira](../README.md) runs each plugin in a separate Lua process. Your module loads once per launch, so its local variables persist between callbacks. Plugins run with your user permissions and inherit your shell environment, including credentials. Install only code you trust.

## Add a shortcut

Install Lua 5.4 (`brew install lua` on macOS) and make sure `lua` is on your `PATH`. Create `~/.config/bloody-jira/plugins/ticket.lua`:

```lua
local function ticket(ctx)
  if ctx.key == "" then return "Select an issue first" end
  return ctx.key .. " · " .. ctx.url
end

return {
  keys = {
    Z = { label = "Show ticket link", run = ticket },
  },
  commands = {
    ticket = { label = "Print ticket link", run = ticket },
  },
}
```

Run `bloody-jira --plugins` to check the file and bindings. Launch the board and press `Z` on a card to show its link. The same function works from your shell:

```sh
bloody-jira --plugin ticket APP-123
```

Commands run without opening the terminal UI or fetching the issue. An issue key or URL sets the command’s target. `--plugin` returns a nonzero exit code for an unknown command or a Lua error.

## Discovery and recovery

- The default directory is `$XDG_CONFIG_HOME/bloody-jira/plugins`, falling back to `~/.config/bloody-jira/plugins`. Set `BLOODY_JIRA_PLUGIN_DIR` to an absolute path to override it.
- On launch, the client loads up to 32 non-hidden `*.lua` files in filename order. Restart the client to pick up edits. A duplicate key, command, instance or diff handler rejects the later module. Inspect errors with `bloody-jira --plugins`.
- Use `bloody-jira --no-plugins` to skip Lua for one launch. Move a file out of the directory to disable it permanently.

## Module API

Return a table with any of these fields. Every callback receives a context table, `ctx`.

| Field | When it runs |
|---|---|
| `start` | Once after the terminal opens. Remote data may still be loading. |
| `view` | After input settles, when the focused issue, title or terminal size changes. |
| `exit` | On normal terminal exit, before the session is saved. |
| `keys` | Map a single printable ASCII character, except space and `q`, to `{ label = "...", run = fn }`. Bindings take priority over regular shortcuts outside dialogs. Press `?` for the list. |
| `commands` | Map a name to `{ label = "...", run = fn }`. Start with a lowercase letter, then use lowercase letters, digits or hyphens. |
| `diff` | Open the selected merge request’s diff. See below. |
| `instance` | A short, unique string identifying this running client for issue forwarding. |

`ctx.key` and `ctx.url` identify the focused issue, or are empty when unavailable. `ctx.title` is the terminal title. `ctx.view` is `board`, `backlog`, `favorites` or `issue`. `ctx.width` and `ctx.height` are terminal dimensions in cells.

Return a string for a status message or command output. Return `{ open = "APP-123" }` from a shortcut, `start` or `view` to navigate. Return nothing for a silent action. Use `error("message")` for failures.

Callbacks run synchronously. Keep `view` under one second, module loading under two seconds and other callbacks under five seconds. A timeout stops that worker. Standard input and output carry plugin messages: capture external command output with `io.popen` or redirect it.

## View a merge request diff

Register `diff = function(ctx) ... end` to enable `od`. `ctx.mr_url` is the selected merge request URL from Jira. `ctx.key` and `ctx.url` identify the Jira issue. Return `true` after launching your viewer or call `error("message")` on failure.

The plugin handles authentication, downloading and temporary file cleanup. Check the URL against your configured GitLab host before sending credentials. Launch slow downloads in a separate process so the callback can return promptly.

**Upgrading from 0.2:** Replace `ctx.path` with `ctx.mr_url` in diff handlers. Wrap standalone viewers in a Lua handler that fetches the patch before launching them.

## Forward an issue

Set `instance` to a distinct ID for each live terminal. In a command, call `ctx.forward(id)` to send the target issue to another instance using the same Jira site, account, board and state directory. It returns `ok` when accepted, `busy` when a dialog is open, or `missing` when unavailable. Forwarding is local and disabled in offline mode.

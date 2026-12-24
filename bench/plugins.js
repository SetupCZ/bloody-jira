// Exercise the installed Lua ABI through the same PTY and CLI as real users.
import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const root = mkdtempSync(join(tmpdir(), "plugin test-"))
const app = process.argv[2] || "./dist/bloody-jira"
const env = { ...process.env, BLOODY_JIRA_PLUGIN_DIR: root, XDG_STATE_HOME: root,
  TRACE: join(root, "events") }
const cli = (...args) => Bun.spawnSync([app, "--demo", ...args], {env})

try {
  writeFileSync(join(root, "example.lua"), `
    local function trace(line)
      local f = assert(io.open(os.getenv("TRACE"), "a"))
      f:write(line, "\\n")
      f:close()
    end
    local started = false
    return {
      start = function(ctx) started=true; trace("start:"..ctx.view) end,
      view = function(ctx) trace("view:"..ctx.view) end,
      exit = function(ctx) trace("exit:"..ctx.view) end,
      keys = { Z = {label="Follow issue",run=function(ctx)
        assert(started); trace("key:"..ctx.key); return {open=ctx.key}
      end} },
      commands = { inspect = {label="Inspect",run=function(ctx) return ctx.key end} },
      diff = function(ctx) return false end,
    }
  `)
  assert.equal(cli("--plugin","inspect","APP-123").stdout.toString().trim(), "APP-123")
  assert.notEqual(cli("--no-plugins","--plugin","inspect","APP-123").exitCode, 0)
  writeFileSync(join(root, "broken.lua"), `error("bad plugin")`)
  const listing = cli("--plugins").stdout.toString()
  assert.match(listing, /bad plugin/)
  assert.match(listing, /Follow issue/)
  let output = ""
  const proc = Bun.spawn([app,"--demo"], {env, terminal: {
    cols:110, rows:30, data(_,bytes) { output += Buffer.from(bytes).toString() }
  }})
  try {
    await Bun.sleep(500)
    proc.terminal.write("o")
    await Bun.sleep(150)
    assert.match(output,/Merge request diff/)
    proc.terminal.write("\x1b")
    await Bun.sleep(100)
    proc.terminal.write("Z")
    await Bun.sleep(450)
    proc.terminal.write("q")
    assert.equal(await proc.exited,0)
    const trace = readFileSync(env.TRACE,"utf8")
    assert.match(trace,/start:board\nview:board\nkey:\S+\nview:issue\nexit:issue\n/)
    console.log("Lua discovery, isolation, CLI, actions, navigation and lifecycle OK")
  } finally {
    if (proc.exitCode === null) proc.kill()
    proc.terminal.close()
  }
} finally {
  rmSync(root, {recursive:true,force:true})
}

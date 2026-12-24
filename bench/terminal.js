// Time to the PTY chunk that produces a usable screen. LIVE=1 includes Jira waits.
import { Terminal } from "@xterm/headless"
import { mkdtempSync, rmSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const runs = Number(process.env.RUNS ?? 25)
const binaries = process.argv.slice(2)
if (!binaries.length) binaries.push("./dist/bloody-jira")
const sleep = Bun.sleep
const live = process.env.LIVE === "1"
const { JIRA_BOARD_ID: board, BENCH_ISSUE: target, BENCH_FIRST: first, BENCH_BOARD_MARKER: marker, BENCH_DETAIL: detail, BENCH_TARGET_DETAIL: targetDetail } = process.env
if (live && ![board,target,first,marker,detail,targetDetail].every(Boolean)) throw Error('Configure live benchmark inputs as described in docs/reference.md')
async function trial(binary, issue = false) {
  const dir = mkdtempSync(join(tmpdir(), "lj-bench-"))
  const cols = live ? 168 : 140
  const term = new Terminal({ cols, rows: 44, allowProposedApi: true })
  const decoder = new TextDecoder()
  let screen = ""
  let finish = () => {}
  const times = {}
  let start = performance.now()
  const args = !live ? ["--demo"] : issue ? [target] : ["--board",board]
  const p = Bun.spawn([binary, ...args], {
    env: { ...process.env, TERM: "xterm-256color", XDG_STATE_HOME: dir, BLOODY_JIRA_PLUGIN_DIR: dir },
    terminal: { cols, rows: 44, data(_, chunk) {
      const at = performance.now()
      term.write(decoder.decode(chunk, { stream: true }), () => {
        screen = Array.from({length:44}, (_, i) => term.buffer.active.getLine(i)?.translateToString(true)).join("\n")
        finish(at)
      })
    }},
  })
  async function step(label, key, ...visible) {
    if (key) await sleep(45)
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error(`${label}: timed out`)), live ? 25000 : 4500)
      finish = at => {
        if (at < start || !visible.every(v => screen.includes(v))) return
        times[label] = at - start
        clearTimeout(timeout)
        finish = () => {}
        resolve()
      }
      if (key) {
        start = performance.now()
        p.terminal.write(key)
      }
    })
  }
  try {
    if (live) {
      if (issue) await step("liveIssue", "", target, "Description", targetDetail)
      else {
        await step("liveBoard", "", first, marker)
        await step("enterToDescription", "\r", first, "Description", detail)
        await step("backToBoard", "[", first, marker)
      }
    } else {
      await step("board", "", "SKY-101", "SKY-107", "SKY-111", "SKY-113")
      await step("detail", "\r", "SKY-101", "Description", "Acceptance", "Relations", "Properties")
      await step("back", "[", "SKY-102", "SKY-111", "SKY-113")
      await step("backlog", "2", "Sprint 42", "SKY-107")
      await step("returnBoard", "1", "To Do", "SKY-101", "SKY-102", "In Review")
    }
    p.terminal.write("q")
    const timer = setTimeout(() => p.kill(), live ? 25000 : 2000)
    const code = await p.exited
    clearTimeout(timer)
    if (code !== 0) throw Error(`${binary} ${issue ? "issue" : "board"} exit ${code}: ${JSON.stringify(times)}`)
    times[issue ? "issuePeakMiB" : "peakMiB"] = p.resourceUsage().maxRSS / (process.platform === "darwin" ? 1024*1024 : 1024)
    return times
  } finally {
    if (p.exitCode === null) p.kill()
    p.terminal?.close()
    term.dispose()
    rmSync(dir, {recursive:true,force:true})
  }
}
const all = Object.fromEntries(binaries.map(b => [b, []]))
for (let i = live ? -1 : -2; i < runs; i++) {
  for (const b of i%2 ? [...binaries].reverse() : binaries) {
    const data = await trial(b)
    if (live) Object.assign(data, await trial(b, true))
    if (i>=0) all[b].push(data)
  }
}
for (const [b, data] of Object.entries(all)) {
  console.log(b, runs, "runs, bytes", statSync(b).size)
  for (const k of Object.keys(data[0])) {
    const values = data.map(d => d[k]).sort((a,b) => a-b)
    console.log(k, "median", values[Math.ceil(runs*.5)-1].toFixed(3), "p95",values[Math.ceil(runs*.95)-1].toFixed(3))
  }
}
if (process.env.SAMPLES) await Bun.write(process.env.SAMPLES,JSON.stringify(all,null,2))

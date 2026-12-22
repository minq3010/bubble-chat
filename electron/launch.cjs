const { spawn } = require("node:child_process")
const electron = require("electron")

const env = { ...process.env }
// VS Code / IDE terminals export these; CHROME_DESKTOP triggers a GLib gmain
// thread before Chromium's Linux zygote enters the sandbox in Castlabs ECS.
delete env.ELECTRON_RUN_AS_NODE
delete env.CHROME_DESKTOP

const args = process.argv.slice(2)
const child = spawn(electron, args.length > 0 ? args : ["."], {
  stdio: "inherit",
  env,
})

let childClosed = false
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    if (!childClosed) child.kill(signal)
  })
}

child.on("close", (code, signal) => {
  childClosed = true
  if (signal) {
    process.kill(process.pid, signal)
    return
  }
  process.exit(code ?? 1)
})

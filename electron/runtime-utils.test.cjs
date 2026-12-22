const assert = require("node:assert/strict")
const EventEmitter = require("node:events")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const {
  createStateStore,
  createSpotifyAdMuteController,
} = require("./runtime-utils.cjs")

function createDeferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function createFakeWebContents(initialUrl = "https://open.spotify.com/", initialMuted = false) {
  const emitter = new EventEmitter()
  let url = initialUrl
  let muted = initialMuted
  let destroyed = false
  return {
    on: (ev, fn) => emitter.on(ev, fn),
    once: (ev, fn) => emitter.once(ev, fn),
    emit: (ev, ...args) => emitter.emit(ev, ...args),
    getURL: () => url,
    setURL: (next) => {
      url = next
    },
    isAudioMuted: () => muted,
    setAudioMuted: (next) => {
      assert.equal(destroyed, false, "setAudioMuted called on destroyed webContents")
      muted = Boolean(next)
    },
    isDestroyed: () => destroyed,
    destroy: () => {
      destroyed = true
      emitter.emit("destroyed")
    },
  }
}

async function testStateStoreCachingAndCoalescing() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bubble-state-test-"))
  const statePath = path.join(tmpDir, "nested", "bubble-state.json")
  try {
    let readCount = 0
    const trackedFs = {
      ...fs,
      readFileSync: (...args) => {
        readCount += 1
        return fs.readFileSync(...args)
      },
      promises: fs.promises,
    }
    const store = createStateStore({
      filePath: statePath,
      fs: trackedFs,
      path,
      debounceMs: 20,
    })

    // Missing file initializes empty cache and is only read once
    assert.deepEqual(store.read(), {})
    assert.deepEqual(store.read(), {})
    assert.equal(readCount, 1)

    // Mutating returned object must not corrupt cache
    const snapshot = store.read()
    snapshot.hacked = true
    assert.equal(store.read().hacked, undefined)

    // Rapid async writes coalesce to the latest state
    store.writeAsync({ theme: "Light" })
    store.writeAsync({ theme: "Dark", adBlock: true })
    await new Promise((r) => setTimeout(r, 40))
    await store.getPendingPromise()

    const onDisk = JSON.parse(fs.readFileSync(statePath, "utf8"))
    assert.deepEqual(onDisk, { theme: "Dark", adBlock: true })
    assert.equal(readCount, 1)
    assert.deepEqual(fs.readdirSync(path.dirname(statePath)), ["bubble-state.json"])
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

async function testStateStoreFlushSyncBeatsInFlightAsyncWrite() {
  const files = new Map()
  const writeDeferreds = []
  const renames = []
  const unlinks = []

  const mockFs = {
    readFileSync: () => {
      throw Object.assign(new Error("ENOENT"), { code: "ENOENT" })
    },
    mkdirSync: () => {},
    writeFileSync: (file, data) => {
      files.set(file, String(data))
    },
    renameSync: (src, dest) => {
      renames.push({ mode: "sync", src, dest, data: files.get(src) })
      files.set(dest, files.get(src))
      files.delete(src)
    },
    unlinkSync: (file) => {
      unlinks.push(file)
      files.delete(file)
    },
    promises: {
      mkdir: async () => {},
      writeFile: (file, data) => {
        const d = createDeferred()
        writeDeferreds.push({ file, data: String(data), deferred: d })
        return d.promise
      },
      rename: async (src, dest) => {
        renames.push({ mode: "async", src, dest, data: files.get(src) })
        files.set(dest, files.get(src))
        files.delete(src)
      },
      unlink: async (file) => {
        unlinks.push(file)
        files.delete(file)
      },
    },
  }

  const statePath = "/virtual/bubble-state.json"
  const store = createStateStore({
    filePath: statePath,
    fs: mockFs,
    path,
    debounceMs: 10,
  })

  // Trigger first async write (version 1) and wait until it is in flight
  store.writeAsync({ version: 1 })
  await new Promise((r) => setTimeout(r, 25))
  assert.equal(writeDeferreds.length, 1)

  // Queue a newer write (version 2) while version 1 is still in flight
  store.writeAsync({ version: 2 })

  // Quit happens right now while version 1 writeFile is still pending!
  store.flushSync()
  assert.deepEqual(JSON.parse(files.get(statePath)), { version: 2 })

  // Now the stale in-flight version 1 write completes — it must NOT overwrite version 2
  files.set(writeDeferreds[0].file, writeDeferreds[0].data)
  writeDeferreds[0].deferred.resolve()
  await store.getPendingPromise()

  assert.deepEqual(JSON.parse(files.get(statePath)), { version: 2 })
  assert.ok(unlinks.includes(writeDeferreds[0].file), "stale async temp file should be cleaned up")
}

async function testStateStoreSerializesOverlappingWrites() {
  const files = new Map()
  const writeDeferreds = []
  let activeAsyncWrites = 0
  let maxConcurrentAsyncWrites = 0

  const mockFs = {
    readFileSync: () => {
      throw Object.assign(new Error("ENOENT"), { code: "ENOENT" })
    },
    mkdirSync: () => {},
    writeFileSync: (file, data) => files.set(file, String(data)),
    renameSync: (src, dest) => {
      files.set(dest, files.get(src))
      files.delete(src)
    },
    unlinkSync: (file) => files.delete(file),
    promises: {
      mkdir: async () => {},
      writeFile: (file, data) => {
        activeAsyncWrites += 1
        maxConcurrentAsyncWrites = Math.max(maxConcurrentAsyncWrites, activeAsyncWrites)
        const d = createDeferred()
        writeDeferreds.push({ file, data: String(data), deferred: d })
        return d.promise.finally(() => {
          activeAsyncWrites -= 1
        })
      },
      rename: async (src, dest) => {
        files.set(dest, files.get(src))
        files.delete(src)
      },
      unlink: async (file) => {
        files.delete(file)
      },
    },
  }

  const statePath = "/virtual/bubble-state.json"
  const store = createStateStore({
    filePath: statePath,
    fs: mockFs,
    path,
    debounceMs: 10,
  })

  store.writeAsync({ step: 1 })
  await new Promise((r) => setTimeout(r, 25))
  assert.equal(writeDeferreds.length, 1)

  // Write step 2 while step 1 is still pending, then let debounce fire too
  store.writeAsync({ step: 2 })
  await new Promise((r) => setTimeout(r, 25))
  assert.equal(maxConcurrentAsyncWrites, 1, "async writes must never overlap")

  // Finish step 1 — step 1 must be discarded, and step 2 must be written next
  files.set(writeDeferreds[0].file, writeDeferreds[0].data)
  writeDeferreds[0].deferred.resolve()
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(writeDeferreds.length, 2)
  assert.equal(maxConcurrentAsyncWrites, 1)

  files.set(writeDeferreds[1].file, writeDeferreds[1].data)
  writeDeferreds[1].deferred.resolve()
  await store.getPendingPromise()

  assert.deepEqual(JSON.parse(files.get(statePath)), { step: 2 })
}

async function testStateStoreReadTransformAndFailureCleanup() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bubble-state-fail-"))
  const statePath = path.join(tmpDir, "bubble-state.json")
  try {
    fs.writeFileSync(statePath, JSON.stringify({ _sec: "blob", theme: "Dark" }))
    const store = createStateStore({
      filePath: statePath,
      fs,
      path,
      readTransform: (raw) =>
        raw._sec === "blob" ? { ...raw, unlocked: true } : raw,
    })
    assert.equal(store.read().unlocked, true)
    assert.equal(store.read().theme, "Dark")

    // Atomic write failure leaves original file intact and cleans up tmp file
    const failingFs = {
      ...fs,
      promises: {
        mkdir: async () => {},
        writeFile: async (tmp) => fs.promises.writeFile(tmp, "{bad"),
        rename: async () => {
          throw new Error("simulated rename error")
        },
        unlink: (tmp) => fs.promises.unlink(tmp),
      },
    }
    const failingStore = createStateStore({
      filePath: statePath,
      fs: failingFs,
      path,
      debounceMs: 5,
    })
    failingStore.writeAsync({ theme: "Broken" })
    await new Promise((r) => setTimeout(r, 20))
    await failingStore.getPendingPromise()
    assert.deepEqual(JSON.parse(fs.readFileSync(statePath, "utf8")), {
      _sec: "blob",
      theme: "Dark",
    })
    assert.deepEqual(fs.readdirSync(tmpDir), ["bubble-state.json"])
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

function testSpotifyAdMuteController() {
  let adBlockEnabled = true
  const controller = createSpotifyAdMuteController({
    isAdBlockEnabled: () => adBlockEnabled,
  })

  // 1. Standard mute/unmute lifecycle
  const sp = createFakeWebContents("https://open.spotify.com/", false)
  controller.attach(sp)
  sp.emit("console-message", { message: "__BUBBLE_SPOTIFY_AD_MUTE__:1" })
  assert.equal(sp.isAudioMuted(), true)
  assert.equal(controller.hasMuted(sp), true)
  sp.emit("console-message", { message: "__BUBBLE_SPOTIFY_AD_MUTE__:0" })
  assert.equal(sp.isAudioMuted(), false)
  assert.equal(controller.hasMuted(sp), false)

  // 2. Preserves prior user-muted state
  const preMuted = createFakeWebContents("https://open.spotify.com/", true)
  controller.attach(preMuted)
  preMuted.emit("console-message", { message: "__BUBBLE_SPOTIFY_AD_MUTE__:1" })
  assert.equal(preMuted.isAudioMuted(), true)
  preMuted.emit("console-message", { message: "__BUBBLE_SPOTIFY_AD_MUTE__:0" })
  assert.equal(preMuted.isAudioMuted(), true)

  // 3. Reloading Spotify mid-ad (did-navigate staying on open.spotify.com) MUST restore mute
  sp.emit("console-message", { message: "__BUBBLE_SPOTIFY_AD_MUTE__:1" })
  assert.equal(sp.isAudioMuted(), true)
  sp.emit("did-navigate", {}, "https://open.spotify.com/")
  assert.equal(sp.isAudioMuted(), false)
  assert.equal(controller.hasMuted(sp), false)

  // 4. Navigating away restores mute
  sp.emit("console-message", { message: "__BUBBLE_SPOTIFY_AD_MUTE__:1" })
  assert.equal(sp.isAudioMuted(), true)
  sp.setURL("https://www.youtube.com/")
  sp.emit("did-navigate", {}, "https://www.youtube.com/")
  assert.equal(sp.isAudioMuted(), false)

  // 5. Ignores signals from non-Spotify URLs
  sp.emit("console-message", { message: "__BUBBLE_SPOTIFY_AD_MUTE__:1" })
  assert.equal(sp.isAudioMuted(), false)

  // 6. Crash (render-process-gone) restores mute
  sp.setURL("https://open.spotify.com/")
  sp.emit("console-message", { message: "__BUBBLE_SPOTIFY_AD_MUTE__:1" })
  assert.equal(sp.isAudioMuted(), true)
  sp.emit("render-process-gone", {}, { reason: "crashed" })
  assert.equal(sp.isAudioMuted(), false)

  // 7. restoreAll() unmutes everything and disables new mutes when AdBlock is off
  sp.emit("console-message", { message: "__BUBBLE_SPOTIFY_AD_MUTE__:1" })
  assert.equal(sp.isAudioMuted(), true)
  adBlockEnabled = false
  controller.restoreAll()
  assert.equal(sp.isAudioMuted(), false)
  sp.emit("console-message", { message: "__BUBBLE_SPOTIFY_AD_MUTE__:1" })
  assert.equal(sp.isAudioMuted(), false)

  // 8. Destroyed webContents is cleaned up without calling setAudioMuted
  adBlockEnabled = true
  sp.emit("console-message", { message: "__BUBBLE_SPOTIFY_AD_MUTE__:1" })
  assert.equal(controller.hasMuted(sp), true)
  sp.destroy()
  assert.equal(controller.hasMuted(sp), false)
  controller.restoreAll()
}

async function run() {
  await testStateStoreCachingAndCoalescing()
  await testStateStoreFlushSyncBeatsInFlightAsyncWrite()
  await testStateStoreSerializesOverlappingWrites()
  await testStateStoreReadTransformAndFailureCleanup()
  testSpotifyAdMuteController()
  console.log("runtime-utils tests passed")
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})

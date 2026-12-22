const assert = require("node:assert/strict")
const path = require("node:path")
const fs = require("node:fs")
const vm = require("node:vm")
const {
  BUNDLED_EXTENSION_NAMES,
  ADGUARD_FILTER_LISTS,
  EXTRA_AD_RULES,
  resolveExtensionPath,
  createAdBlockManager,
} = require("./adblock-manager.cjs")

// 1. Dev extension path stays inside electron/extensions
const devPath = resolveExtensionPath({
  extensionName: "youtube-adblock",
  baseDir: "/repo/electron",
  isPackaged: false,
  path,
})
assert.equal(devPath, path.join("/repo/electron", "extensions", "youtube-adblock"))

// 2. Packaged extension path maps app.asar -> app.asar.unpacked
const prodBase = path.join("/Applications", "Bubble Chat.app", "Contents", "Resources", "app.asar", "electron")
const prodPath = resolveExtensionPath({
  extensionName: "youtube-adblock",
  baseDir: prodBase,
  isPackaged: true,
  path,
})
assert.ok(prodPath.includes(`app.asar.unpacked${path.sep}`))
assert.ok(prodPath.endsWith(path.join("extensions", "youtube-adblock")))

// 3. AdGuard lists, bundled extensions, and Spotify protection rules
assert.ok(
  ADGUARD_FILTER_LISTS.some((url) =>
    url.includes("filters.adtidy.org/extension/chromium/filters/2_optimized.txt"),
  ),
)
assert.ok(ADGUARD_FILTER_LISTS.some((url) => url.includes("14_optimized.txt")))
assert.deepEqual(BUNDLED_EXTENSION_NAMES, ["youtube-adblock", "spotify-blockify"])
assert.equal(
  fs.existsSync(path.join(__dirname, "extensions", "spotify-adblock")),
  false,
)
assert.ok(EXTRA_AD_RULES.some((rule) => rule.includes("spotify.com/ads")))
assert.ok(EXTRA_AD_RULES.some((rule) => rule.includes("youtube.com/pagead")))
assert.ok(
  !EXTRA_AD_RULES.some((rule) => rule.includes("audio-sp-*.spotifycdn.com/*ad*")),
)
assert.ok(EXTRA_AD_RULES.includes("@@||audio-sp-*.spotifycdn.com^"))
assert.ok(EXTRA_AD_RULES.includes("@@||spclient.wg.spotify.com/track-playback^"))
assert.ok(EXTRA_AD_RULES.includes("@@||api.spotify.com/v1/widevine-license^"))

// 4. Both bundled extensions exist with valid MV3 manifest + MAIN world document_start
for (const extName of BUNDLED_EXTENSION_NAMES) {
  const manifestPath = path.join(__dirname, "extensions", extName, "manifest.json")
  assert.ok(fs.existsSync(manifestPath), `Missing manifest: ${manifestPath}`)
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"))
  assert.equal(manifest.manifest_version, 3)
  assert.ok(Array.isArray(manifest.content_scripts) && manifest.content_scripts.length > 0)
  assert.equal(manifest.content_scripts[0].run_at, "document_start")
  assert.equal(manifest.content_scripts[0].world, "MAIN")

  for (const jsFile of manifest.content_scripts[0].js || []) {
    const jsPath = path.join(__dirname, "extensions", extName, jsFile)
    assert.ok(fs.existsSync(jsPath), `Missing script: ${jsPath}`)
  }
  for (const cssFile of manifest.content_scripts[0].css || []) {
    const cssPath = path.join(__dirname, "extensions", extName, cssFile)
    assert.ok(fs.existsSync(cssPath), `Missing stylesheet: ${cssPath}`)
  }
}

// 5. Verify YouTube content script actually prunes ad payloads via vm without patching Response.prototype.json
const ytScript = fs.readFileSync(
  path.join(__dirname, "extensions", "youtube-adblock", "content-main.js"),
  "utf8",
)
assert.ok(ytScript.includes("CONTINUE_WATCHING_REGEX"))
assert.ok(ytScript.includes('"keydown"'))
assert.ok(!ytScript.includes("ytd-popup-container #confirm-button button"))
assert.ok(!ytScript.includes("setInterval("), "YouTube adblock should not rely on polling intervals")

async function testYouTubeScriptExecution() {
  const mockWindow = {
    ytInitialPlayerResponse: {
      adPlacements: [{ id: 1 }],
      playerAds: [{ id: 2 }],
      adSlots: [{ id: 3 }],
      adBreakParams: "abc",
      videoDetails: { title: "Keep me" },
    },
    ytInitialData: {
      contents: [
        { videoRenderer: { videoId: "ok" } },
        { adSlotRenderer: { id: "drop" } },
        { richItemRenderer: { content: { displayAdRenderer: { id: "drop2" } } } },
      ],
    },
    addEventListener: () => {},
    fetch: async () => ({
      status: 200,
      statusText: "OK",
      headers: new Headers({ "content-type": "application/json" }),
      clone() {
        return {
          json: async () => ({
            adSlots: [{ id: 9 }],
            items: [
              { videoRenderer: { videoId: "keep" } },
              { promotedSparklesWebRenderer: { id: "drop3" } },
            ],
          }),
        }
      },
    }),
  }
  const mockDocument = {
    body: null,
    activeElement: null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
  }
  const sandbox = {
    window: mockWindow,
    document: mockDocument,
    Response: class FakeResponse {
      constructor(body, init) {
        this.body = body
        this.init = init
      }
    },
    Headers,
    Element: function FakeElement() {},
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    queueMicrotask,
    setTimeout,
    clearTimeout,
  }
  const vmContext = vm.createContext(sandbox)
  vm.runInContext(ytScript, vmContext)
  // Check Response.prototype.json was not patched
  assert.ok(!ytScript.includes("Response.prototype.json ="))
  assert.equal(mockWindow.ytInitialPlayerResponse.adPlacements.length, 0)
  assert.equal(mockWindow.ytInitialPlayerResponse.playerAds.length, 0)
  assert.equal(mockWindow.ytInitialPlayerResponse.adSlots.length, 0)
  assert.equal("adBreakParams" in mockWindow.ytInitialPlayerResponse, false)
  assert.equal(mockWindow.ytInitialPlayerResponse.videoDetails.title, "Keep me")
  assert.equal(mockWindow.ytInitialData.contents.length, 1)
  assert.equal(mockWindow.ytInitialData.contents[0].videoRenderer.videoId, "ok")

  // Verify JSON.parse patch prunes ad & enforcement fields and leaves normal JSON intact
  const prunedJson = vm.runInContext(
    `JSON.parse(${JSON.stringify(
      JSON.stringify({
        adPlacements: [{ id: 10 }],
        playerAds: [{ id: 11 }],
        bkaEnforcementMessageViewModel: { message: "blocked" },
        videoDetails: { title: "Song" },
      }),
    )})`,
    vmContext,
  )
  assert.equal(prunedJson.adPlacements.length, 0)
  assert.equal(prunedJson.playerAds.length, 0)
  assert.equal("bkaEnforcementMessageViewModel" in prunedJson, false)
  assert.equal(prunedJson.videoDetails.title, "Song")

  const normalJson = vm.runInContext(
    `JSON.parse(${JSON.stringify(JSON.stringify({ ok: true, count: 42 }))})`,
    vmContext,
  )
  assert.equal(normalJson.ok, true)
  assert.equal(normalJson.count, 42)
  assert.equal(Object.keys(normalJson).length, 2)

  const res = await mockWindow.fetch("https://www.youtube.com/youtubei/v1/next?key=1")
  const parsed = JSON.parse(res.body)
  assert.equal(parsed.adSlots.length, 0)
  assert.equal(parsed.items.length, 1)
  assert.equal(parsed.items[0].videoRenderer.videoId, "keep")
}

// 5.5 Verify Spotify Blockify Smart Auto-Mute never touches network/playback APIs and toggles mute accurately
const spBlockifyScript = fs.readFileSync(
  path.join(__dirname, "extensions", "spotify-blockify", "content-main.js"),
  "utf8",
)
assert.ok(!spBlockifyScript.includes("window.fetch ="))
assert.ok(!spBlockifyScript.includes("XMLHttpRequest"))
assert.ok(!spBlockifyScript.includes("WebSocket"))
assert.ok(!spBlockifyScript.includes("currentTime"))
assert.ok(!spBlockifyScript.includes("ad-slot"))
assert.ok(!spBlockifyScript.includes("setInterval("))

async function testSpotifyBlockifyExecution() {
  const createHarness = (initialMuted) => {
    const media = { muted: initialMuted }
    const observerCallbacks = []
    const pendingTimers = []
    const mockDocument = {
      title: "Shape of You • Ed Sheeran",
      body: {},
      querySelector: (sel) => (sel === "title" ? {} : null),
      querySelectorAll: (sel) => (sel === "audio, video" ? [media] : []),
      addEventListener: () => {},
    }
    const sandbox = {
      window: {},
      document: mockDocument,
      MutationObserver: class {
        constructor(cb) {
          observerCallbacks.push(cb)
        }
        observe() {}
        disconnect() {}
      },
      setTimeout: (fn) => {
        pendingTimers.push(fn)
        return pendingTimers.length
      },
      clearTimeout,
    }
    vm.runInNewContext(spBlockifyScript, sandbox)
    const notify = () => {
      for (const cb of observerCallbacks) cb()
      while (pendingTimers.length > 0) {
        const fn = pendingTimers.shift()
        fn()
      }
    }
    return { media, mockDocument, notify }
  }

  // Normal unmuted user flow
  const h1 = createHarness(false)
  assert.equal(h1.media.muted, false)
  h1.mockDocument.title = "Advertisement • Spotify"
  h1.notify()
  assert.equal(h1.media.muted, true)
  h1.mockDocument.title = "Blinding Lights • The Weeknd"
  h1.notify()
  assert.equal(h1.media.muted, false)

  // User who already muted before the ad stays muted after the ad
  const h2 = createHarness(true)
  h2.mockDocument.title = "Quảng cáo • Spotify"
  h2.notify()
  assert.equal(h2.media.muted, true)
  h2.mockDocument.title = "Nơi Này Có Anh • Sơn Tùng M-TP"
  h2.notify()
  assert.equal(h2.media.muted, true)
}

// 6. Verify createAdBlockManager avoids duplicate loads and serializes rapid toggles
async function testAdBlockManagerQueue() {
  const loadedIds = new Map()
  let loadCalls = 0
  let removeCalls = 0
  const mockSession = {
    extensions: {
      loadExtension: async (extPath) => {
        loadCalls += 1
        await new Promise((resolve) => setTimeout(resolve, 10))
        const id = `${path.basename(extPath)}-${loadCalls}`
        loadedIds.set(id, extPath)
        return { id }
      },
      removeExtension: (id) => {
        removeCalls += 1
        loadedIds.delete(id)
      },
    },
  }
  const manager = createAdBlockManager({
    app: { isPackaged: false, getPath: () => "/tmp" },
    session: {
      defaultSession: mockSession,
      fromPartition: () => mockSession,
    },
    fs: { existsSync: () => true, promises: { readFile: async () => Buffer.alloc(0), writeFile: async () => {} } },
    path,
  })

  await Promise.all([manager.setEnabled(true), manager.setEnabled(true)])
  assert.equal(loadCalls, BUNDLED_EXTENSION_NAMES.length)
  assert.equal(loadedIds.size, BUNDLED_EXTENSION_NAMES.length)

  const [first, second] = await Promise.all([
    manager.setEnabled(false),
    manager.setEnabled(true),
  ])
  assert.equal(first, true)
  assert.equal(second, true)
  assert.equal(loadedIds.size, BUNDLED_EXTENSION_NAMES.length)

  await Promise.all([manager.setEnabled(true), manager.setEnabled(false)])
  assert.equal(loadedIds.size, 0)
  assert.ok(removeCalls >= BUNDLED_EXTENSION_NAMES.length)
  await testYouTubeScriptExecution()
  await testSpotifyBlockifyExecution()
  console.log("adblock-manager tests passed")
}

testAdBlockManagerQueue().catch((err) => {
  console.error(err)
  process.exit(1)
})

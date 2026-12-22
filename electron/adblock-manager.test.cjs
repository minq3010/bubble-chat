const assert = require("node:assert/strict")
const path = require("node:path")
const fs = require("node:fs")
const vm = require("node:vm")
const {
  BUNDLED_EXTENSION_NAMES,
  EXTRA_AD_RULES,
  resolveExtensionPath,
  createAdBlockManager,
} = require("./adblock-manager.cjs")

// 1. Dev extension path stays inside electron/extensions
const devPath = resolveExtensionPath({
  extensionName: "spotify-adblock",
  baseDir: "/repo/electron",
  isPackaged: false,
  path,
})
assert.equal(devPath, path.join("/repo/electron", "extensions", "spotify-adblock"))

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

// 3. Extra rules include both Spotify and YouTube ad endpoints
assert.ok(EXTRA_AD_RULES.some((rule) => rule.includes("spotify.com/ads")))
assert.ok(EXTRA_AD_RULES.some((rule) => rule.includes("youtube.com/pagead")))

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
  vm.runInNewContext(ytScript, {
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
  })
  // Check Response.prototype.json was not patched
  assert.ok(!ytScript.includes("Response.prototype.json ="))
  assert.equal(mockWindow.ytInitialPlayerResponse.adPlacements.length, 0)
  assert.equal(mockWindow.ytInitialPlayerResponse.playerAds.length, 0)
  assert.equal(mockWindow.ytInitialPlayerResponse.adSlots.length, 0)
  assert.equal("adBreakParams" in mockWindow.ytInitialPlayerResponse, false)
  assert.equal(mockWindow.ytInitialPlayerResponse.videoDetails.title, "Keep me")
  assert.equal(mockWindow.ytInitialData.contents.length, 1)
  assert.equal(mockWindow.ytInitialData.contents[0].videoRenderer.videoId, "ok")

  const res = await mockWindow.fetch("https://www.youtube.com/youtubei/v1/next?key=1")
  const parsed = JSON.parse(res.body)
  assert.equal(parsed.adSlots.length, 0)
  assert.equal(parsed.items.length, 1)
  assert.equal(parsed.items[0].videoRenderer.videoId, "keep")
}

// 6. Verify Spotify content script executes fetch, XHR, and dealer WebSocket handlers
const spScript = fs.readFileSync(
  path.join(__dirname, "extensions", "spotify-adblock", "content-main.js"),
  "utf8",
)
assert.ok(spScript.includes("dealer.spotify.com"))
assert.ok(spScript.includes("is_advertisement"))
assert.ok(!spScript.includes("this.onreadystatechange("))
assert.ok(!spScript.includes("this.onload("))
assert.ok(!spScript.includes("characterData: true"))
assert.ok(!spScript.includes("setInterval("), "Spotify adblock should not rely on polling intervals")

async function testSpotifyScriptExecution() {
  const media = { muted: false, volume: 0.8, duration: 30, currentTime: 5 }
  let wsMessageHandler = null
  let skipClicked = false
  const skipButton = {
    disabled: false,
    getAttribute: () => "false",
    click: () => {
      skipClicked = true
    },
  }
  class FakeWebSocket {
    constructor(url) {
      this.url = url
    }
    addEventListener(type, cb) {
      if (type === "message") wsMessageHandler = cb
    }
  }
  FakeWebSocket.CONNECTING = 0
  FakeWebSocket.OPEN = 1
  FakeWebSocket.CLOSING = 2
  FakeWebSocket.CLOSED = 3

  const mockWindow = {
    WebSocket: FakeWebSocket,
    fetch: async () => ({
      status: 200,
      statusText: "OK",
      headers: new Headers({ "content-type": "application/json" }),
      clone() {
        return {
          json: async () => ({
            ads: [{ id: 1 }],
            has_ads: true,
            disable_ads: false,
            ad_break: { id: "x" },
            track: { name: "Real song" },
          }),
        }
      },
    }),
  }
  const mockDocument = {
    body: null,
    querySelector: (sel) =>
      sel === '[data-testid="control-button-skip-forward"]' ? skipButton : null,
    querySelectorAll: (sel) => (sel === "audio, video" ? [media] : []),
    addEventListener: () => {},
  }
  vm.runInNewContext(spScript, {
    window: mockWindow,
    document: mockDocument,
    Response: class FakeResponse {
      constructor(body, init) {
        this.body = body
        this.init = init
      }
    },
    Headers,
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    queueMicrotask,
    setTimeout,
    clearTimeout,
  })

  const adRes = await mockWindow.fetch("https://spclient.wg.spotify.com/ads/v1/fetch")
  assert.equal(adRes.body, "{}")

  const jsonRes = await mockWindow.fetch("https://spclient.wg.spotify.com/track-playback/v1/state")
  const sanitized = JSON.parse(jsonRes.body)
  assert.equal(sanitized.ads.length, 0)
  assert.equal(sanitized.has_ads, false)
  assert.equal(sanitized.disable_ads, true)
  assert.equal("ad_break" in sanitized, false)
  assert.equal(sanitized.track.name, "Real song")

  new mockWindow.WebSocket("wss://dealer.spotify.com/?access_token=test")
  assert.equal(typeof wsMessageHandler, "function")
  wsMessageHandler({
    data: JSON.stringify({
      payloads: [{ track: { metadata: { is_advertisement: "true" } } }],
    }),
  })
  assert.equal(media.muted, true)
  assert.equal(skipClicked, true)
}

// 7. Verify createAdBlockManager avoids duplicate loads and serializes rapid toggles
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
  await testSpotifyScriptExecution()
  console.log("adblock-manager tests passed")
}

testAdBlockManagerQueue().catch((err) => {
  console.error(err)
  process.exit(1)
})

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
assert.ok(
  !EXTRA_AD_RULES.some((rule) => rule.includes("spotify.com/ads")),
  "Spotify ad endpoints should not be blocked so Blockify can auto-mute safely",
)
assert.ok(
  !EXTRA_AD_RULES.some((rule) => rule.includes("spotify.com/ad-logic")),
  "Spotify ad-logic endpoints should not be blocked so Blockify can auto-mute safely",
)
assert.ok(EXTRA_AD_RULES.some((rule) => rule.includes("youtube.com/pagead")))
assert.ok(EXTRA_AD_RULES.includes("@@||spotifycdn.com^$~media"))
assert.ok(EXTRA_AD_RULES.includes("@@||scdn.co^$~media"))
assert.ok(
  EXTRA_AD_RULES.includes(
    "||adstudio-assets.scdn.co^$media,~xmlhttprequest,redirect=noopmp4-1s",
  ),
)
assert.ok(
  EXTRA_AD_RULES.includes(
    "||scdn.co/audio/$media,~xmlhttprequest,redirect=noopmp4-1s,domain=open.spotify.com",
  ),
)
assert.ok(
  EXTRA_AD_RULES.includes(
    "||akamaized.net/audio/$media,~xmlhttprequest,redirect=noopmp4-1s,domain=open.spotify.com",
  ),
)
assert.ok(
  EXTRA_AD_RULES.includes(
    "||2mdn.net^$media,~xmlhttprequest,redirect=noopmp4-1s,domain=open.spotify.com",
  ),
)
assert.ok(
  EXTRA_AD_RULES.includes(
    "||amillionads.com^$media,~xmlhttprequest,redirect=noopmp4-1s,domain=open.spotify.com",
  ),
)
assert.ok(EXTRA_AD_RULES.includes("@@||spotify.com/widevine-license^"))
assert.ok(EXTRA_AD_RULES.includes("@@||spotify.com/track-playback^"))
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

// 5.5 Verify Spotify Blockify ad neutralization (passive WS ad tracking, Promise proxy, storage-resolve rewrite, detached media + tab mute signaling)
const spBlockifyScript = fs.readFileSync(
  path.join(__dirname, "extensions", "spotify-blockify", "content-main.js"),
  "utf8",
)
assert.ok(!spBlockifyScript.includes("XMLHttpRequest"))
assert.ok(!spBlockifyScript.includes("currentTime"))
assert.ok(!spBlockifyScript.includes("setInterval("))

async function testSpotifyBlockifyExecution() {
  const origPromiseThen = Promise.prototype.then
  const hash40 = "0123456789abcdef0123456789abcdef01234567"
  const adHash40 = "fedcba9876543210fedcba9876543210fedcba98"
  const wgAdHash40 = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
  const musicHash40 = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
  const createHarness = (initialMuted, { detachedOnly = false } = {}) => {
    Promise.prototype.then = origPromiseThen
    const media = { muted: initialMuted }
    const observerCallbacks = []
    const pendingTimers = []
    const consoleLogs = []
    const wsInstances = []
    let adDomPresent = false
    let adCompanionPresent = false
    let panelText = ""
    const mockDocument = {
      title: "Shape of You • Ed Sheeran",
      body: {},
      getElementById: (id) =>
        id === "Desktop_PanelContainer_Id" ? { textContent: panelText } : null,
      querySelector: (sel) => {
        if (sel === "title") return {}
        if (adDomPresent && sel.includes("data-context-item-type")) return {}
        if (adCompanionPresent && sel.includes("ad-companion-card")) return {}
        return null
      },
      querySelectorAll: (sel) =>
        sel === "audio, video" && !detachedOnly ? [media] : [],
      addEventListener: () => {},
    }
    class FakeHTMLMediaElement {
      constructor() {
        this.muted = initialMuted
      }
      play() {
        return Promise.resolve()
      }
    }
    class FakeWebSocket {
      constructor(url) {
        this.url = url
        this.listeners = []
        wsInstances.push(this)
      }
      addEventListener(type, cb) {
        if (type === "message") this.listeners.push(cb)
      }
      emitMessage(data) {
        for (const cb of this.listeners) cb({ data })
      }
    }
    FakeWebSocket.OPEN = 1
    const fakeWindow = {
      Promise,
      WebSocket: FakeWebSocket,
      fetch: async (url) => ({
        ok: true,
        status: 200,
        statusText: "OK",
        headers: new Headers({
          "content-type": "application/json",
          "content-length": "999",
          "content-encoding": "gzip",
        }),
        clone() {
          return {
            text: async () =>
              JSON.stringify({
                cdnurl: [
                  `https://audio-fa.scdn.co/audio/${hash40}?token=1`,
                  url,
                ],
              }),
            json: async () =>
              String(url).includes("/state")
                ? {
                    state_machine: {
                      tracks: [
                        {
                          content_type: "AD",
                          uri: "spotify:ad:wg1",
                          metadata: { file_ids_mp3: [wgAdHash40] },
                        },
                      ],
                    },
                  }
                : {},
          }
        },
      }),
    }
    const sandbox = {
      window: fakeWindow,
      document: mockDocument,
      HTMLMediaElement: FakeHTMLMediaElement,
      Function,
      Promise,
      Proxy,
      Reflect,
      WeakMap,
      console: {
        log: (msg) => consoleLogs.push(msg),
        warn: () => {},
        error: () => {},
      },
      Response: class FakeResponse {
        constructor(body, init) {
          this.body = body
          this.init = init
          this.ok = true
        }
        text() {
          return Promise.resolve(this.body)
        }
      },
      Headers,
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
    return {
      media,
      mockDocument,
      fakeWindow,
      FakeHTMLMediaElement,
      wsInstances,
      consoleLogs,
      notify,
      setAdDomPresent: (v) => {
        adDomPresent = v
      },
      setAdCompanionPresent: (v) => {
        adCompanionPresent = v
      },
      setPanelText: (text) => {
        panelText = text
      },
    }
  }

  // Normal unmuted DOM media flow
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

  // Mechanism 1: Promise.prototype.then proxy swaps spotify:ad: URL only
  const adItem = { _uri: "spotify:ad:123", _url: "https://audio-fa.scdn.co/audio/ad" }
  const trackItem = { _uri: "spotify:track:456", _url: "https://audio-fa.scdn.co/audio/music" }
  const fakeCacheFn = (item) => {
    void "this._getCacheKey"
    return item._url
  }
  const swappedAdUrl = await h1.fakeWindow.Promise.resolve(adItem).then(fakeCacheFn)
  const untouchedTrackUrl = await h1.fakeWindow.Promise.resolve(trackItem).then(fakeCacheFn)
  assert.ok(swappedAdUrl.startsWith("data:video/mp4;base64,"))
  assert.equal(untouchedTrackUrl, "https://audio-fa.scdn.co/audio/music")

  // Mechanism 2: window.fetch rewrites v1 storage-resolve ad audio (and strips stale headers),
  // matches spclient.wg.spotify.com too, and leaves unknown v2 music intact
  const v1Res = await h1.fakeWindow.fetch(
    "https://spclient.wg.spotify.com/storage-resolve/files/audio/interactive/11/abc",
  )
  const v1Text = await v1Res.text()
  assert.ok(v1Text.includes("data:audio/mp3;base64,"))
  assert.ok(!v1Text.includes("https://audio-fa.scdn.co/audio/"))
  assert.equal(v1Res.init.headers.get("content-length"), null)
  assert.equal(v1Res.init.headers.get("content-encoding"), null)

  // Mechanism 1b: Promise.prototype.then memoizes Function.prototype.toString per unique callback
  const origToString = Function.prototype.toString
  const repeatedCb = (v) => v
  let repeatedCbToStringCalls = 0
  Function.prototype.toString = function patchedToString() {
    if (this === repeatedCb) repeatedCbToStringCalls += 1
    return origToString.call(this)
  }
  try {
    await h1.fakeWindow.Promise.resolve(1).then(repeatedCb)
    await h1.fakeWindow.Promise.resolve(2).then(repeatedCb)
    await h1.fakeWindow.Promise.resolve(3).then(repeatedCb)
    assert.equal(
      repeatedCbToStringCalls,
      1,
      "callback should only be stringified once via WeakMap",
    )
  } finally {
    Function.prototype.toString = origToString
  }

  // Passive fetch observation on spclient.wg.spotify.com/state records AD file_id too
  await h1.fakeWindow.fetch(
    "https://spclient.wg.spotify.com/track-playback/v1/devices/abc/state",
  )
  await new Promise((r) => setTimeout(r, 0))
  const v2WgAdRes = await h1.fakeWindow.fetch(
    `https://spclient.wg.spotify.com/storage-resolve/v2/files/audio/interactive/11/${wgAdHash40}`,
  )
  assert.ok((await v2WgAdRes.text()).includes("data:audio/mp3;base64,"))
  assert.equal(v2WgAdRes.init.headers.get("content-length"), null)
  assert.equal(v2WgAdRes.init.headers.get("content-encoding"), null)

  // Passive WebSocket observer records AD file_id from replace_state and neutralizes ONLY that v2 URL
  const ws = new h1.fakeWindow.WebSocket("wss://gew4-dealer.spotify.com/")
  assert.equal(h1.fakeWindow.WebSocket.OPEN, 1)
  ws.emitMessage(
    JSON.stringify({
      payloads: [
        {
          type: "replace_state",
          state_machine: {
            tracks: [
              {
                content_type: "AD",
                uri: "spotify:ad:999",
                metadata: { file_ids_mp3: [adHash40] },
              },
              {
                content_type: "TRACK",
                uri: "spotify:track:111",
                metadata: { file_ids_mp3: [musicHash40] },
              },
            ],
          },
        },
      ],
    }),
  )
  const v2AdRes = await h1.fakeWindow.fetch(
    `https://gew4-spclient.spotify.com/storage-resolve/v2/files/audio/interactive/11/${adHash40}`,
  )
  const v2AdText = await v2AdRes.text()
  assert.ok(v2AdText.includes("data:audio/mp3;base64,"))

  const v2MusicRes = await h1.fakeWindow.fetch(
    `https://gew4-spclient.spotify.com/storage-resolve/v2/files/audio/interactive/11/${musicHash40}`,
  )
  const v2MusicParsed = JSON.parse(await v2MusicRes.clone().text())
  assert.equal(
    v2MusicParsed.cdnurl[0],
    `https://audio-fa.scdn.co/audio/${hash40}?token=1`,
  )

  // Mechanism 3: Detached HTMLMediaElement tracked via play() gets muted & restored
  const h3 = createHarness(false, { detachedOnly: true })
  const detached = new h3.FakeHTMLMediaElement()
  await detached.play()
  assert.equal(detached.muted, false)
  h3.setAdDomPresent(true)
  h3.notify()
  assert.equal(detached.muted, true)
  h3.setAdDomPresent(false)
  h3.notify()
  assert.equal(detached.muted, false)

  // Mechanism 4: Tab-level mute signals emitted for panel ad break / ad-companion-card even with empty mediaList
  const h4 = createHarness(false, { detachedOnly: true })
  h4.setPanelText("Your music will continue after the break")
  h4.notify()
  assert.deepEqual(h4.consoleLogs, ["__BUBBLE_SPOTIFY_AD_MUTE__:1"])
  h4.setPanelText("")
  h4.setAdCompanionPresent(true)
  h4.notify()
  assert.deepEqual(h4.consoleLogs, ["__BUBBLE_SPOTIFY_AD_MUTE__:1"])
  h4.setAdCompanionPresent(false)
  h4.notify()
  assert.deepEqual(h4.consoleLogs, [
    "__BUBBLE_SPOTIFY_AD_MUTE__:1",
    "__BUBBLE_SPOTIFY_AD_MUTE__:0",
  ])
  Promise.prototype.then = origPromiseThen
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

  // 7. Verify EXTRA_AD_RULES allow Spotify Widevine XHR music and redirect $media ad streams
  const { ElectronBlocker, Request, parseFilters } = require("@ghostery/adblocker-electron")
  const blocker = ElectronBlocker.parse([
    "||audio-*.scdn.co/audio/$media,~xmlhttprequest,redirect=noopmp4-1s,domain=spotify.com",
    "||spotifycdn.com/audio/$media,~xmlhttprequest,redirect=noopmp4-1s,domain=open.spotify.com",
  ].join("\n"))
  const parsedExtra = parseFilters(EXTRA_AD_RULES.join("\n"))
  blocker.update({ newNetworkFilters: parsedExtra.networkFilters })

  const allowedXhrRequests = [
    { url: "https://audio-fa.scdn.co/audio/test", type: "xhr" },
    { url: "https://audio4-fa.scdn.co/audio/test", type: "xhr" },
    { url: "https://audio-sp-sin6.spotifycdn.com/audio/test", type: "xhr" },
    { url: "https://audio-gm-off.spotifycdn.com/audio/test", type: "xhr" },
    { url: "https://audio-ak-spotify-com.akamaized.net/audio/test", type: "xhr" },
    { url: "https://gew4-spclient.spotify.com/widevine-license/v1/audio/license", type: "xhr" },
  ]
  for (const { url, type } of allowedXhrRequests) {
    const res = blocker.match(
      Request.fromRawDetails({ url, sourceUrl: "https://open.spotify.com/", type }),
    )
    assert.equal(res.match, false, `Expected ${type} ${url} not to be blocked`)
    assert.ok(!res.redirect, `Expected ${type} ${url} not to be redirected`)
  }

  const redirectedMediaRequests = [
    "https://audio-fa.scdn.co/audio/ad",
    "https://audio4-fa.scdn.co/audio/ad",
    "https://audio-sp-sin6.spotifycdn.com/audio/ad",
    "https://audio-gm-off.spotifycdn.com/audio/ad",
    "https://adstudio-assets.scdn.co/ad.mp3",
    "https://audio-ak-spotify-com.akamaized.net/audio/ad",
    "https://s0.2mdn.net/ads/ad.mp4",
    "https://audio.amillionads.com/ad.mp3",
  ]
  for (const url of redirectedMediaRequests) {
    const res = blocker.match(
      Request.fromRawDetails({ url, sourceUrl: "https://open.spotify.com/", type: "media" }),
    )
    assert.equal(res.match, true, `Expected media ${url} to be matched for redirect`)
    assert.ok(
      res.filter && typeof res.filter.isRedirect === "function" && res.filter.isRedirect(),
      `Expected media ${url} to use a redirect filter`,
    )
  }

  console.log("adblock-manager tests passed")
}

testAdBlockManagerQueue().catch((err) => {
  console.error(err)
  process.exit(1)
})

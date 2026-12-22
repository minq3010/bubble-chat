const BUNDLED_EXTENSION_NAMES = ["spotify-adblock", "youtube-adblock"]

const EXTRA_AD_RULES = [
  "||spclient.wg.spotify.com/ads^",
  "||spclient.wg.spotify.com/ad-logic^",
  "||spclient.wg.spotify.com/gabo-receiver-service^",
  "||adeventtracker.spotify.com^",
  "||audio-sp-*.spotifycdn.com/*ad*",
  "||youtube.com/api/stats/ads^",
  "||youtube.com/pagead/*",
  "||youtube.com/ptracking^",
  "||youtube.com/get_midroll_*",
  "||googleads.g.doubleclick.net^",
  "||doubleclick.net^",
  "||googlesyndication.com/pagead/*",
]

const SESSION_PARTITIONS = [
  "persist:messenger",
  "persist:zalo",
  "persist:custom",
]

function resolveExtensionPath({ extensionName, baseDir, isPackaged, path }) {
  const rawPath = path.join(baseDir, "extensions", extensionName)
  if (!isPackaged) return rawPath
  return rawPath.replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`)
}

function createAdBlockManager({ app, session, fs, path }) {
  let adBlocker = null
  let enabled = true
  const loadedExtensions = new Map()
  let toggleQueue = Promise.resolve()

  function enqueueToggle(fn) {
    const task = toggleQueue.catch(() => {}).then(fn)
    toggleQueue = task
    return task
  }

  function getTargetSessions() {
    const sessions = [session.defaultSession]
    for (const partition of SESSION_PARTITIONS) {
      sessions.push(session.fromPartition(partition))
    }
    return sessions.filter(Boolean)
  }

  function applyBlockerToSession(ses) {
    if (!adBlocker || !ses) return
    try {
      const active = adBlocker.isBlockingEnabled(ses)
      if (enabled && !active) {
        adBlocker.enableBlockingInSession(ses)
      } else if (!enabled && active) {
        adBlocker.disableBlockingInSession(ses)
      }
    } catch (err) {
      console.warn("[AdBlocker] Toggle session warning:", err)
    }
  }

  async function loadBundledExtensions() {
    const customSession = session.fromPartition("persist:custom")
    const extApi = customSession?.extensions ?? customSession
    if (typeof extApi?.loadExtension !== "function") return

    for (const extensionName of BUNDLED_EXTENSION_NAMES) {
      if (loadedExtensions.has(extensionName)) continue
      const extPath = resolveExtensionPath({
        extensionName,
        baseDir: __dirname,
        isPackaged: Boolean(app.isPackaged),
        path,
      })
      if (!fs.existsSync(extPath)) {
        console.warn(`[AdBlocker] Extension path missing: ${extPath}`)
        continue
      }
      try {
        const ext = await extApi.loadExtension(extPath, {
          allowFileAccess: true,
        })
        if (ext?.id) loadedExtensions.set(extensionName, ext.id)
      } catch (err) {
        console.warn(`[AdBlocker] Failed to load ${extensionName}:`, err)
      }
    }
  }

  async function unloadBundledExtensions() {
    const customSession = session.fromPartition("persist:custom")
    const extApi = customSession?.extensions ?? customSession
    if (typeof extApi?.removeExtension !== "function") return

    for (const [extensionName, extId] of Array.from(loadedExtensions.entries())) {
      try {
        extApi.removeExtension(extId)
      } catch (err) {
        console.warn(`[AdBlocker] Failed to remove extension ${extId}:`, err)
      } finally {
        loadedExtensions.delete(extensionName)
      }
    }
  }

  async function init(initialEnabled = true) {
    enabled = Boolean(initialEnabled)
    try {
      const cacheDir = path.join(app.getPath("userData"), "adblocker")
      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, { recursive: true })
      }
      const cachePath = path.join(cacheDir, "engine.bin")
      const { ElectronBlocker, parseFilters } = require("@ghostery/adblocker-electron")
      adBlocker = await ElectronBlocker.fromPrebuiltAdsAndTracking(fetch, {
        path: cachePath,
        read: fs.promises.readFile,
        write: fs.promises.writeFile,
      })
      adBlocker.config.loadCosmeticFilters = false

      try {
        const parsedExtra = parseFilters(EXTRA_AD_RULES.join("\n"))
        adBlocker.update({ newNetworkFilters: parsedExtra.networkFilters })
      } catch {}

      for (const ses of getTargetSessions()) {
        applyBlockerToSession(ses)
      }
    } catch (err) {
      console.warn("[AdBlocker] Ghostery initialization warning:", err)
    }

    await enqueueToggle(async () => {
      if (enabled) {
        await loadBundledExtensions()
      }
    })
  }

  async function setEnabled(nextEnabled) {
    enabled = Boolean(nextEnabled)
    return enqueueToggle(async () => {
      const currentEnabled = enabled
      for (const ses of getTargetSessions()) {
        applyBlockerToSession(ses)
      }
      if (currentEnabled) {
        await loadBundledExtensions()
      } else {
        await unloadBundledExtensions()
      }
      return currentEnabled
    })
  }

  function attachToNewSession(ses) {
    if (enabled) {
      applyBlockerToSession(ses)
    }
  }

  return {
    init,
    setEnabled,
    attachToNewSession,
  }
}

module.exports = {
  BUNDLED_EXTENSION_NAMES,
  EXTRA_AD_RULES,
  resolveExtensionPath,
  createAdBlockManager,
}

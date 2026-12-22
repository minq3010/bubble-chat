const BUNDLED_EXTENSION_NAMES = ["youtube-adblock", "spotify-blockify"]

const ADGUARD_FILTER_LISTS = [
  "https://filters.adtidy.org/extension/chromium/filters/2_optimized.txt",
  "https://filters.adtidy.org/extension/chromium/filters/14_optimized.txt",
]

const ADGUARD_CACHE_FILE = "adguard-engine.bin"
const FALLBACK_CACHE_FILE = "engine.bin"

const EXTRA_AD_RULES = [
  "||adeventtracker.spotify.com^",
  "||adstudio-assets.scdn.co^$media,~xmlhttprequest,redirect=noopmp4-1s",
  "||scdn.co/audio/$media,~xmlhttprequest,redirect=noopmp4-1s,domain=open.spotify.com",
  "||akamaized.net/audio/$media,~xmlhttprequest,redirect=noopmp4-1s,domain=open.spotify.com",
  "||2mdn.net^$media,~xmlhttprequest,redirect=noopmp4-1s,domain=open.spotify.com",
  "||amillionads.com^$media,~xmlhttprequest,redirect=noopmp4-1s,domain=open.spotify.com",
  "@@||spotifycdn.com^$~media",
  "@@||scdn.co^$~media",
  "@@||audio-ak-spotify-com.akamaized.net^$~media",
  "@@||audio4-ak-spotify-com.akamaized.net^$~media",
  "@@||audio-akp-quic-spotify-com.akamaized.net^$~media",
  "@@||heads-fa.spotify.com^",
  "@@||heads-ak-spotify-com.akamaized.net^",
  "@@||heads4-ak-spotify-com.akamaized.net^",
  "@@||apresolve.spotify.com^",
  "@@||clienttoken.spotify.com^",
  "@@||dealer.spotify.com^",
  "@@||spotify.com/widevine-license^",
  "@@||spotify.com/track-playback^",
  "@@||spotify.com/connect-state^",
  "@@||spotify.com/bootstrap^",
  "@@||spotify.com/pathfinder^",
  "@@||spotify.com/storage-resolve^",
  "@@||spotify.com/melody^",
  "@@||spotify.com/gabo-receiver-service^",
  "@@||api.spotify.com/v1/widevine-license^",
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
      const adGuardCachePath = path.join(cacheDir, ADGUARD_CACHE_FILE)
      const fallbackCachePath = path.join(cacheDir, FALLBACK_CACHE_FILE)
      const { ElectronBlocker, parseFilters } = require("@ghostery/adblocker-electron")
      try {
        adBlocker = await ElectronBlocker.fromLists(
          fetch,
          ADGUARD_FILTER_LISTS,
          { loadCosmeticFilters: false },
          {
            path: adGuardCachePath,
            read: fs.promises.readFile,
            write: fs.promises.writeFile,
          },
        )
      } catch (adGuardErr) {
        console.warn("[AdBlocker] AdGuard filter lists unavailable, falling back to prebuilt:", adGuardErr)
        adBlocker = await ElectronBlocker.fromPrebuiltAdsAndTracking(fetch, {
          path: fallbackCachePath,
          read: fs.promises.readFile,
          write: fs.promises.writeFile,
        })
        adBlocker.config.loadCosmeticFilters = false
      }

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
  ADGUARD_FILTER_LISTS,
  EXTRA_AD_RULES,
  resolveExtensionPath,
  createAdBlockManager,
}

const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const {
  getMenuLabels,
  isHttpUrl,
  isDownloadableImageUrl,
  parseDataUrl,
  buildUniqueImageFileName,
  saveDataUrlToDownloads,
  showWebContextMenu,
} = require("./context-menu.cjs")

// 1. Vietnamese & English menu labels
const vi = getMenuLabels("vi")
const en = getMenuLabels("en")
assert.equal(vi.copyImage, "Sao chép hình ảnh")
assert.equal(vi.saveImage, "Lưu ảnh")
assert.equal(vi.back, "Quay lại")
assert.equal(en.copyImage, "Copy image")
assert.equal(en.saveImage, "Save image")
assert.equal(en.forward, "Forward")

// Fallback defaults to Vietnamese
assert.equal(getMenuLabels("unknown").copyImage, vi.copyImage)

// 2. URL validators
assert.equal(isHttpUrl("https://example.com/a.png"), true)
assert.equal(isHttpUrl("http://example.com/a.png"), true)
assert.equal(isHttpUrl("blob:https://chat.zalo.me/1234"), false)
assert.equal(isHttpUrl("data:image/png;base64,AAAA"), false)

assert.equal(isDownloadableImageUrl("https://example.com/a.png"), true)
assert.equal(isDownloadableImageUrl("blob:https://chat.zalo.me/1234"), true)
assert.equal(isDownloadableImageUrl("data:image/png;base64,AAAA"), true)
assert.equal(isDownloadableImageUrl("javascript:alert(1)"), false)

// 3. Data URL parser & filename helper
const parsed = parseDataUrl("data:image/jpeg;base64,aGVsbG8=")
assert.ok(parsed)
assert.equal(parsed.mimeType, "image/jpeg")
assert.equal(parsed.buffer.toString("utf8"), "hello")
assert.equal(parseDataUrl("not-a-data-url"), null)

assert.equal(buildUniqueImageFileName("image/png", 123), "bubble-image-123.png")
assert.equal(buildUniqueImageFileName("image/jpeg", 456), "bubble-image-456.jpg")
assert.equal(buildUniqueImageFileName("image/webp", 789), "bubble-image-789.webp")
assert.equal(buildUniqueImageFileName("application/octet-stream", 1), "bubble-image-1.png")

// 4. showWebContextMenu times out hanging probes and guards destroyed targets
async function testShowWebContextMenuGuards() {
  let popupCalls = 0
  const mockMenu = {
    buildFromTemplate: () => ({
      popup: () => {
        popupCalls += 1
      },
    }),
  }

  const baseTarget = {
    isDestroyed: () => false,
    canGoBack: () => false,
    canGoForward: () => false,
    getZoomFactor: () => 1,
    goBack: () => {},
    goForward: () => {},
    reload: () => {},
    inspectElement: () => {},
    isDevToolsOpened: () => false,
    openDevTools: () => {},
    selectAll: () => {},
  }

  const start = Date.now()
  await showWebContextMenu({
    target: {
      ...baseTarget,
      executeJavaScript: () => new Promise(() => {}),
    },
    params: { x: 10, y: 10 },
    popupWindow: { isDestroyed: () => false },
    includeNavigation: true,
    lang: "vi",
    Menu: mockMenu,
    clipboard: { writeImage: () => {}, writeText: () => {} },
    nativeImage: { createFromDataURL: () => ({ isEmpty: () => true }) },
    shell: { openExternal: () => {} },
    app: { getPath: () => "/tmp" },
  })
  assert.equal(popupCalls, 1)
  assert.ok(Date.now() - start < 1000)

  let destroyed = false
  let popupCallsAfterDestroy = 0
  await showWebContextMenu({
    target: {
      ...baseTarget,
      isDestroyed: () => destroyed,
      executeJavaScript: async () => {
        destroyed = true
        return { kind: "img", src: "https://example.com/a.png" }
      },
    },
    params: { x: 10, y: 10 },
    popupWindow: { isDestroyed: () => false },
    includeNavigation: true,
    lang: "vi",
    Menu: {
      buildFromTemplate: () => ({
        popup: () => {
          popupCallsAfterDestroy += 1
        },
      }),
    },
    clipboard: { writeImage: () => {}, writeText: () => {} },
    nativeImage: { createFromDataURL: () => ({ isEmpty: () => true }) },
    shell: { openExternal: () => {} },
    app: { getPath: () => "/tmp" },
  })
  assert.equal(popupCallsAfterDestroy, 0)

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "bubble-ctx-test-"))
  try {
    let completed = null
    const saved = await saveDataUrlToDownloads({
      dataUrl: "data:image/png;base64,aGVsbG8=",
      app: { getPath: () => tempDir },
      onDownloadComplete: (info) => {
        completed = info
      },
    })
    assert.equal(saved, true)
    assert.ok(completed && fs.existsSync(completed.savePath))
    assert.equal(fs.readFileSync(completed.savePath, "utf8"), "hello")

    const invalidSaved = await saveDataUrlToDownloads({
      dataUrl: "not-a-data-url",
      app: { getPath: () => tempDir },
    })
    assert.equal(invalidSaved, false)
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true })
  }

  console.log("context-menu tests passed")
}

testShowWebContextMenuGuards().catch((err) => {
  console.error(err)
  process.exit(1)
})

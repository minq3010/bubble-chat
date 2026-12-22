const fs = require("node:fs")
const path = require("node:path")

const MENU_LABELS = {
  vi: {
    back: "Quay lại",
    forward: "Đi tiếp",
    reload: "Tải lại",
    inspect: "Kiểm tra phần tử",
    openLink: "Mở liên kết trong trình duyệt",
    copyImage: "Sao chép hình ảnh",
    copyImageAddress: "Sao chép địa chỉ ảnh",
    saveImage: "Lưu ảnh",
    undo: "Hoàn tác",
    redo: "Làm lại",
    cut: "Cắt",
    copy: "Sao chép",
    paste: "Dán",
    selectAll: "Chọn tất cả",
  },
  en: {
    back: "Back",
    forward: "Forward",
    reload: "Reload",
    inspect: "Inspect Element",
    openLink: "Open link in browser",
    copyImage: "Copy image",
    copyImageAddress: "Copy image address",
    saveImage: "Save image",
    undo: "Undo",
    redo: "Redo",
    cut: "Cut",
    copy: "Copy",
    paste: "Paste",
    selectAll: "Select all",
  },
}

const IMAGE_DATA_MIME_EXTENSIONS = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/bmp": ".bmp",
}

const IMAGE_PROBE_TIMEOUT_MS = 250

function getMenuLabels(lang) {
  return lang === "en" ? MENU_LABELS.en : MENU_LABELS.vi
}

function isHttpUrl(value) {
  return typeof value === "string" && /^https?:\/\//i.test(value)
}

function isDownloadableImageUrl(value) {
  return typeof value === "string" && /^(https?|data|blob):/i.test(value)
}

function buildProbeImageScript(cssX, cssY) {
  return `(() => {
    try {
      const elements = document.elementsFromPoint(${Number(cssX) || 0}, ${Number(cssY) || 0});
      for (const el of elements) {
        if (el.tagName === "IMG" && (el.currentSrc || el.src) && el.naturalWidth > 0) {
          return { kind: "img", src: el.currentSrc || el.src };
        }
        if (el.tagName === "CANVAS" && el.width > 0 && el.height > 0) {
          return { kind: "canvas", src: "" };
        }
      }
      return null;
    } catch {
      return null;
    }
  })()`
}

function buildExtractImageDataUrlScript(cssX, cssY, preferredSrc) {
  const safeSrc = JSON.stringify(typeof preferredSrc === "string" ? preferredSrc : "")
  return `(async () => {
    function blobToDataUrl(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("read_failed"));
        reader.readAsDataURL(blob);
      });
    }

    function drawImageToDataUrl(img) {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx || canvas.width === 0 || canvas.height === 0) return "";
      ctx.drawImage(img, 0, 0);
      return canvas.toDataURL("image/png");
    }

    try {
      let targetUrl = ${safeSrc};
      const elements = document.elementsFromPoint(${Number(cssX) || 0}, ${Number(cssY) || 0});
      let imgEl = null;
      let canvasEl = null;

      for (const el of elements) {
        if (!imgEl && el.tagName === "IMG" && el.naturalWidth > 0) imgEl = el;
        if (!canvasEl && el.tagName === "CANVAS" && el.width > 0 && el.height > 0) canvasEl = el;
      }

      if (!targetUrl && imgEl) {
        targetUrl = imgEl.currentSrc || imgEl.src || "";
      }

      if (targetUrl.startsWith("data:image/")) {
        return targetUrl;
      }

      if (targetUrl.startsWith("blob:") || targetUrl.startsWith("http")) {
        try {
          const response = await fetch(targetUrl);
          if (response.ok) {
            const blob = await response.blob();
            const dataUrl = await blobToDataUrl(blob);
            if (dataUrl.startsWith("data:image/")) return dataUrl;
          }
        } catch {}
      }

      if (imgEl) {
        try {
          const dataUrl = drawImageToDataUrl(imgEl);
          if (dataUrl) return dataUrl;
        } catch {}
      }

      if (canvasEl) {
        try {
          return canvasEl.toDataURL("image/png");
        } catch {}
      }
    } catch {}
    return "";
  })()`
}

function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== "string") return null
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/)
  if (!match) return null
  return {
    mimeType: match[1].toLowerCase(),
    buffer: Buffer.from(match[2], "base64"),
  }
}

function buildUniqueImageFileName(mimeType, timestamp = Date.now()) {
  const ext = IMAGE_DATA_MIME_EXTENSIONS[mimeType] || ".png"
  return `bubble-image-${timestamp}${ext}`
}

async function saveDataUrlToDownloads({ dataUrl, app, onDownloadComplete }) {
  const parsed = parseDataUrl(dataUrl)
  if (!parsed) return false
  const fileName = buildUniqueImageFileName(parsed.mimeType)
  const savePath = path.join(app.getPath("downloads"), fileName)
  await fs.promises.writeFile(savePath, parsed.buffer)
  if (typeof onDownloadComplete === "function") {
    onDownloadComplete({ fileName, savePath })
  }
  return true
}

function getCssPointFromParams(target, params) {
  let zoom = 1
  try {
    if (typeof target.getZoomFactor === "function") {
      const value = target.getZoomFactor()
      if (Number.isFinite(value) && value > 0) zoom = value
    }
  } catch {}
  return {
    cssX: Math.round((Number(params?.x) || 0) / zoom),
    cssY: Math.round((Number(params?.y) || 0) / zoom),
  }
}

async function showWebContextMenu({
  target,
  params,
  popupWindow,
  includeNavigation,
  lang,
  Menu,
  clipboard,
  nativeImage,
  shell,
  app,
  onDownloadComplete,
}) {
  if (!target || target.isDestroyed() || !popupWindow) return
  const labels = getMenuLabels(lang)
  const items = []
  const { cssX, cssY } = getCssPointFromParams(target, params)

  let isDirectImage = params?.mediaType === "image"
  let detectedImageSrc = isDirectImage ? params?.srcURL || "" : ""
  let detectedCanvas = false

  const shouldProbeImage =
    includeNavigation &&
    !isDirectImage &&
    !params?.isEditable &&
    !params?.selectionText

  if (shouldProbeImage) {
    let timerId = null
    try {
      const probed = await Promise.race([
        target.executeJavaScript(buildProbeImageScript(cssX, cssY)),
        new Promise((resolve) => {
          timerId = setTimeout(() => resolve(null), IMAGE_PROBE_TIMEOUT_MS)
        }),
      ])
      if (probed?.kind === "img" && probed.src) {
        detectedImageSrc = probed.src
      } else if (probed?.kind === "canvas") {
        detectedCanvas = true
      }
    } catch {} finally {
      if (timerId !== null) clearTimeout(timerId)
    }
    if (target.isDestroyed() || popupWindow.isDestroyed()) return
  }

  const hasImageTarget = isDirectImage || Boolean(detectedImageSrc) || detectedCanvas

  async function copyImageWithFallback() {
    if (isDirectImage && typeof target.copyImageAt === "function") {
      try {
        target.copyImageAt(params.x, params.y)
        return
      } catch {}
    }

    try {
      const dataUrl = await target.executeJavaScript(
        buildExtractImageDataUrlScript(cssX, cssY, detectedImageSrc),
      )
      if (dataUrl && typeof dataUrl === "string") {
        const img = nativeImage.createFromDataURL(dataUrl)
        if (!img.isEmpty()) {
          clipboard.writeImage(img)
        }
      }
    } catch {}
  }

  async function saveImageWithFallback() {
    if (
      detectedImageSrc &&
      (isHttpUrl(detectedImageSrc) || detectedImageSrc.startsWith("data:"))
    ) {
      target.downloadURL(detectedImageSrc)
      return
    }
    try {
      const dataUrl = await target.executeJavaScript(
        buildExtractImageDataUrlScript(cssX, cssY, detectedImageSrc),
      )
      if (dataUrl) {
        await saveDataUrlToDownloads({ dataUrl, app, onDownloadComplete })
      }
    } catch {}
  }

  if (includeNavigation) {
    items.push(
      {
        label: labels.back,
        enabled: target.canGoBack(),
        click: () => target.goBack(),
      },
      {
        label: labels.forward,
        enabled: target.canGoForward(),
        click: () => target.goForward(),
      },
      { label: labels.reload, click: () => target.reload() },
      {
        label: labels.inspect,
        click: () => {
          target.inspectElement(params.x, params.y)
          if (!target.isDevToolsOpened()) target.openDevTools()
        },
      },
      { type: "separator" },
    )
  }

  if (isHttpUrl(params?.linkURL)) {
    items.push({
      label: labels.openLink,
      click: () => shell.openExternal(params.linkURL),
    })
  }

  if (hasImageTarget) {
    items.push({
      label: labels.copyImage,
      click: () => {
        void copyImageWithFallback()
      },
    })

    if (isHttpUrl(detectedImageSrc)) {
      items.push({
        label: labels.copyImageAddress,
        click: () => clipboard.writeText(detectedImageSrc),
      })
    }

    if (isDownloadableImageUrl(detectedImageSrc) || detectedCanvas) {
      items.push({
        label: labels.saveImage,
        click: () => {
          void saveImageWithFallback()
        },
      })
    }
  }

  if (params?.isEditable) {
    items.push(
      { label: labels.undo, click: () => target.undo() },
      { label: labels.redo, click: () => target.redo() },
      { type: "separator" },
      { label: labels.cut, click: () => target.cut() },
      { label: labels.copy, click: () => target.copy() },
      { label: labels.paste, click: () => target.paste() },
      { label: labels.selectAll, click: () => target.selectAll() },
    )
  } else if (params?.selectionText) {
    items.push({ label: labels.copy, click: () => target.copy() })
  }

  if (items.length === 0) {
    items.push({ label: labels.selectAll, click: () => target.selectAll() })
  }

  Menu.buildFromTemplate(items).popup({ window: popupWindow })
}

module.exports = {
  getMenuLabels,
  isHttpUrl,
  isDownloadableImageUrl,
  parseDataUrl,
  buildUniqueImageFileName,
  saveDataUrlToDownloads,
  showWebContextMenu,
}

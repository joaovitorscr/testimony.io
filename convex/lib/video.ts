export const VIDEO_SECONDS = 45
export const VIDEO_BYTES = 6 * 1024 * 1024
export const VIDEO_TYPES = ["video/webm", "video/mp4"]
export const VIDEO_LIMITS = `Up to ${VIDEO_SECONDS} seconds · MP4 or WebM · 6 MB`

export function videoTypeError(type: string, size: number) {
  if (!VIDEO_TYPES.includes(type) || !size || size > VIDEO_BYTES) {
    return "Choose an MP4 or WebM video up to 6 MB."
  }
}

/** Check the container and video track markers before storing untrusted bytes. */
export function videoFile(type: string, bytes: ArrayBuffer) {
  if (videoTypeError(type, bytes.byteLength) || bytes.byteLength < 32)
    return null
  const data = new Uint8Array(bytes)
  const header = new DataView(bytes)
  const has = (marker: string, limit = data.length) => {
    for (
      let i = data.indexOf(marker.charCodeAt(0));
      i >= 0 && i < limit;
      i = data.indexOf(marker.charCodeAt(0), i + 1)
    ) {
      let j = 1
      while (j < marker.length && data[i + j] === marker.charCodeAt(j)) j++
      if (j === marker.length) return true
    }
    return false
  }
  const valid =
    type === "video/webm"
      ? header.getUint32(0) === 0x1a45dfa3 &&
        has("webm", 128) &&
        has("V_", 65536) &&
        has("\x1f\x43\xb6\x75")
      : header.getUint32(0) >= 16 &&
        header.getUint32(0) <= bytes.byteLength &&
        header.getUint32(4) === 0x66747970 &&
        has("moov") &&
        has("hdlr") &&
        has("vide") &&
        has("mdat")
  return valid ? new Blob([bytes], { type }) : null
}

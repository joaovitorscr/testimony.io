export function collectionUrl(appUrl: string, slug: string) {
  return new URL(`/c/${encodeURIComponent(slug)}`, appUrl).href
}

function escapeAttribute(url: string) {
  return url.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
}

export function collectionEmbedSnippet(
  appUrl: string,
  slug: string,
  allowVideo = false
) {
  const form = escapeAttribute(collectionUrl(appUrl, slug))
  const script = escapeAttribute(new URL("/embed.js", appUrl).href)
  return `<iframe
  src="${form}?embed=1"
  title="Share a testimonial"
  loading="lazy"${allowVideo ? '\n  allow="camera; microphone"' : ""}
  style="display:block;width:100%;height:1000px;border:0"
></iframe>
<script src="${script}" async></script>`
}

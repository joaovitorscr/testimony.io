/** Leave room for the ownership record's _testimony label. */
export function validHostname(host: string) {
  return (
    host.length <= 242 &&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/u.test(host) &&
    !/(^|\.)(localhost|local|internal|vercel\.app|convex\.cloud|convex\.site)$/u.test(
      host
    )
  )
}

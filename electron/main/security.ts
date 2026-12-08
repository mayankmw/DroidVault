/**
 * Decides whether a URL belongs to our own renderer.
 *
 * - Dev server (http/https): the origin must match exactly.
 * - Production (file:): the path must be exactly our index.html.
 *
 * Used both to restrict navigation and to authenticate IPC senders.
 */
export function isAllowedRendererUrl(candidate: string | undefined, allowed: URL): boolean {
  if (!candidate) return false

  let url: URL
  try {
    url = new URL(candidate)
  } catch {
    return false
  }

  if (allowed.protocol === 'file:') {
    return url.protocol === 'file:' && url.pathname === allowed.pathname
  }

  return url.origin === allowed.origin
}

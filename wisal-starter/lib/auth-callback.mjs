/**
 * Keep auth callback redirects on a strict same-origin allowlist.
 * Never accept arbitrary paths or external redirect destinations.
 */
const AUTH_CALLBACK_PATHS = new Set(["/admin", "/supplier", "/account", "/nearby", "/"]);

export function getAuthCallbackPath(requestedNext) {
  return AUTH_CALLBACK_PATHS.has(requestedNext) ? requestedNext : "/";
}

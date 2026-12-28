/**
 * Keep auth callback redirects on known, same-origin application routes.
 * Only the exact admin path is privileged; every other value falls back to supplier.
 */
export function getAuthCallbackPath(requestedNext) {
  return requestedNext === "/admin" ? "/admin" : "/supplier";
}

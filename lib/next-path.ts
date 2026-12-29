/** Only same-site paths, so a crafted link cannot send someone elsewhere after login. */
export function safeNext(next: string | null | undefined, fallback: string) {
  return next && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : fallback;
}

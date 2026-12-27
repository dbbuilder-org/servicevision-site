// Spam guards for /api/contact: a hidden "website" field that only bots fill in,
// and a per-visitor sending limit.
//
// The limit lives in this server instance's memory. Vercel reuses instances, so it
// stops bursts from one visitor, but it is not shared across instances or kept
// across deploys.

export const HONEYPOT_FIELD = "website";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const MAX_TRACKED = 5000;

const sends = new Map<string, number[]>();

/** The visitor's address as Vercel reports it, or "unknown". */
export function clientKey(request: Request): string {
  const h = request.headers;
  return (
    h.get("x-real-ip") ||
    h.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown"
  );
}

/** True when the hidden field has any content, which a person never types. */
export function isHoneypotFilled(value: unknown): boolean {
  return typeof value === "string" && value.trim() !== "";
}

/** Records a send for this key; true when the key is over its limit. */
export function isRateLimited(key: string, now = Date.now()): boolean {
  const recent = (sends.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    sends.set(key, recent);
    return true;
  }
  recent.push(now);
  sends.set(key, recent);
  if (sends.size > MAX_TRACKED) {
    for (const [k, times] of sends) {
      if (times.every((t) => now - t >= WINDOW_MS)) sends.delete(k);
    }
  }
  return false;
}

/** Test helper: forget every recorded send. */
export function resetRateLimit(): void {
  sends.clear();
}

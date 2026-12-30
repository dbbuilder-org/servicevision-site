// Invisible reCAPTCHA v3 (decision 13 A, Chris, December 28, 2026). No checkbox: Google scores each submission.
// Uses its own variable names so the old v2 checkbox key can't be fed to the v3 script by mistake.
export const RECAPTCHA_V3_SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY;
export const RECAPTCHA_ACTION = "contact";

type Grecaptcha = {
  ready: (cb: () => void) => void;
  execute: (siteKey: string, options: { action: string }) => Promise<string>;
};

const LOAD_ERROR = "Our spam check couldn't load. Please check your connection and try again.";
const TIMEOUT_MS = 10_000;

let loading: Promise<Grecaptcha> | null = null;

/** Rejects if the step takes longer than 10 seconds, so a form never stays on "Sending..." forever. */
function withTimeout<T>(step: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(LOAD_ERROR)), TIMEOUT_MS);
    step.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function loadScript(siteKey: string): Promise<Grecaptcha> {
  if (loading) return loading;
  const attempt = new Promise<Grecaptcha>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;
    script.async = true;
    script.onload = () => {
      const g = (window as unknown as { grecaptcha?: Grecaptcha }).grecaptcha;
      if (g) g.ready(() => resolve(g));
      else reject(new Error(LOAD_ERROR));
    };
    script.onerror = () => reject(new Error(LOAD_ERROR));
    document.head.appendChild(script);
  });
  // Any failure clears the cache, so the next submit tries again instead of failing until a reload
  loading = withTimeout(attempt).catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** Starts loading Google's script early (call when a form is shown). No-op without a key. */
export function preloadRecaptcha(): void {
  if (typeof window === "undefined" || !RECAPTCHA_V3_SITE_KEY) return;
  loadScript(RECAPTCHA_V3_SITE_KEY).catch(() => {});
}

/** A fresh token for one submission, or "" when no key is configured. Throws if Google can't be reached. */
export async function getRecaptchaToken(): Promise<string> {
  if (!RECAPTCHA_V3_SITE_KEY) return "";
  const g = await loadScript(RECAPTCHA_V3_SITE_KEY);
  return withTimeout(g.execute(RECAPTCHA_V3_SITE_KEY, { action: RECAPTCHA_ACTION }));
}

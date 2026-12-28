// Server side of the invisible reCAPTCHA v3 check (decision 13 A).
import { RECAPTCHA_ACTION } from "./recaptcha-client";

export const RECAPTCHA_MIN_SCORE = 0.5;
// The production site only; www redirects to the apex before any form loads
export const RECAPTCHA_HOSTNAMES = ["servicevisionai.com"];

/** Asks Google whether the token is a real, recent v3 token from our site, for our action, with a human-like score. */
export async function verifyRecaptchaToken(token: unknown): Promise<boolean> {
  const secret = process.env.RECAPTCHA_V3_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== "string" || token.length === 0) return false;

  try {
    const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    const data = await response.json();
    return (
      data.success === true &&
      data.action === RECAPTCHA_ACTION &&
      RECAPTCHA_HOSTNAMES.includes(data.hostname) &&
      typeof data.score === "number" &&
      data.score >= RECAPTCHA_MIN_SCORE
    );
  } catch (error) {
    console.error("reCAPTCHA verification error:", error);
    return false;
  }
}

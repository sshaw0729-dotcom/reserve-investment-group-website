// Cloudflare Turnstile server-side verification (added 2026-10-31 —
// Ron's site-wide spam-gate directive after repeated bot submissions
// through the lead forms).
//
// The secret key lives only in Netlify's environment variables
// (TURNSTILE_SECRET_KEY). While it is unset the gate is inert —
// submit-lead logs and skips verification — so the site keeps accepting
// real leads until the keys are provisioned. Once the secret is set,
// every lead submission must carry a token the browser obtained from
// the Turnstile widget (rendered with NEXT_PUBLIC_TURNSTILE_SITE_KEY)
// and that token must verify here before the submission is accepted.

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const VERIFY_TIMEOUT_MS = 5_000;

export function turnstileConfigured(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY);
}

export async function verifyTurnstileToken(token: string, remoteIp?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !token) return false;

  const params = new URLSearchParams({ secret, response: token });
  if (remoteIp) params.set("remoteip", remoteIp);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), VERIFY_TIMEOUT_MS);
  try {
    const res = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: unknown };
    return data.success === true;
  } catch {
    // Network failure, timeout, or a malformed response: fail closed.
    // A real visitor can retry; a bot gains nothing from our outage.
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

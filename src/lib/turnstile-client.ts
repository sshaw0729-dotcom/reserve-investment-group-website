// Client-side Cloudflare Turnstile helper (added 2026-10-31 — site-wide
// spam gate). The site key is public by design and is inlined at build
// time from NEXT_PUBLIC_TURNSTILE_SITE_KEY. While that variable is
// unset, no widget renders and forms submit without a token; the server
// mirrors this — it enforces verification only when
// TURNSTILE_SECRET_KEY is set in Netlify — so provisioning the keys in
// Netlify plus a redeploy is all it takes to switch the gate on.

export type TurnstileHandle = {
  /** The current response token, or "" if the visitor hasn't passed yet. */
  getToken: () => string;
  /** Re-issue the challenge (tokens are single-use and expire). */
  reset: () => void;
  destroy: () => void;
};

type TurnstileRenderOptions = {
  sitekey: string;
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
};

type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
  getResponse: (widgetId: string) => string;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export function turnstileSiteKey(): string {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
}

export function turnstileEnabled(): boolean {
  return turnstileSiteKey().length > 0;
}

let scriptPromise: Promise<TurnstileApi | null> | null = null;

function loadTurnstileApi(): Promise<TurnstileApi | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(window.turnstile ?? null);
      script.onerror = () => resolve(null);
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

/**
 * Render a Turnstile widget into `container`. Resolves to null when the
 * gate isn't configured (no site key) or the script failed to load — in
 * both cases the caller submits without a token and the server decides.
 */
export async function mountTurnstile(
  container: HTMLElement,
  onToken: (token: string | null) => void
): Promise<TurnstileHandle | null> {
  const sitekey = turnstileSiteKey();
  if (!sitekey) return null;
  const api = await loadTurnstileApi();
  if (!api) return null;

  let current = "";
  const widgetId = api.render(container, {
    sitekey,
    callback: (token: string) => {
      current = token;
      onToken(token);
    },
    "expired-callback": () => {
      current = "";
      onToken(null);
    },
    "error-callback": () => {
      current = "";
      onToken(null);
    },
  });

  return {
    getToken: () => current || api.getResponse(widgetId) || "",
    reset: () => {
      current = "";
      api.reset(widgetId);
    },
    destroy: () => {
      try {
        api.remove(widgetId);
      } catch {
        // Widget already gone (e.g. form replaced its own innerHTML).
      }
    },
  };
}

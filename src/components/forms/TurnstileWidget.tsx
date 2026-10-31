"use client";
import { useEffect, useRef } from "react";
import { mountTurnstile, turnstileEnabled, type TurnstileHandle } from "../../lib/turnstile-client";

/**
 * Turnstile widget for the React LeadForm. Renders nothing while
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY is unset. Bump `resetKey` to force a
 * fresh challenge (tokens are single-use — after any submit attempt the
 * spent token must be replaced before a retry).
 */
export function TurnstileWidget({
  onTokenChange,
  resetKey = 0,
}: {
  onTokenChange: (token: string | null) => void;
  resetKey?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<TurnstileHandle | null>(null);
  const callbackRef = useRef(onTokenChange);
  useEffect(() => {
    callbackRef.current = onTokenChange;
  });
  const enabled = turnstileEnabled();
  const firstResetRef = useRef(true);

  useEffect(() => {
    if (!enabled || !containerRef.current) return;
    let cancelled = false;
    mountTurnstile(containerRef.current, (token) => callbackRef.current(token)).then((handle) => {
      if (cancelled) {
        handle?.destroy();
        return;
      }
      handleRef.current = handle;
    });
    return () => {
      cancelled = true;
      handleRef.current?.destroy();
      handleRef.current = null;
    };
  }, [enabled]);

  useEffect(() => {
    if (firstResetRef.current) {
      firstResetRef.current = false;
      return;
    }
    handleRef.current?.reset();
  }, [resetKey]);

  if (!enabled) return null;
  return <div ref={containerRef} className="form-turnstile" />;
}

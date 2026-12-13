import { afterEach, describe, expect, it, vi } from "vitest";
import { turnstileConfigured, verifyTurnstileToken } from "./turnstile";

const ORIGINAL_SECRET = process.env.TURNSTILE_SECRET_KEY;

function stubFetch(impl: (url: string, init?: RequestInit) => Promise<unknown>) {
  const fetchMock = vi.fn(impl as (url: string, init?: RequestInit) => Promise<Response>);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  if (ORIGINAL_SECRET === undefined) delete process.env.TURNSTILE_SECRET_KEY;
  else process.env.TURNSTILE_SECRET_KEY = ORIGINAL_SECRET;
});

describe("turnstileConfigured", () => {
  it("is false when TURNSTILE_SECRET_KEY is unset", () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    expect(turnstileConfigured()).toBe(false);
  });

  it("is true when TURNSTILE_SECRET_KEY is set", () => {
    process.env.TURNSTILE_SECRET_KEY = "test-secret";
    expect(turnstileConfigured()).toBe(true);
  });
});

describe("verifyTurnstileToken", () => {
  it("returns false without calling Cloudflare when no secret is configured", async () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    const fetchMock = stubFetch(async () => ({ ok: true, json: async () => ({ success: true }) }));
    await expect(verifyTurnstileToken("any-token")).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns false for a missing token without calling Cloudflare", async () => {
    process.env.TURNSTILE_SECRET_KEY = "test-secret";
    const fetchMock = stubFetch(async () => ({ ok: true, json: async () => ({ success: true }) }));
    await expect(verifyTurnstileToken("")).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns true when Cloudflare reports success, sending secret + token + remoteip", async () => {
    process.env.TURNSTILE_SECRET_KEY = "test-secret";
    const fetchMock = stubFetch(async () => ({ ok: true, json: async () => ({ success: true }) }));
    await expect(verifyTurnstileToken("good-token", "203.0.113.7")).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    const sent = new URLSearchParams(String(init.body));
    expect(sent.get("secret")).toBe("test-secret");
    expect(sent.get("response")).toBe("good-token");
    expect(sent.get("remoteip")).toBe("203.0.113.7");
  });

  it("returns false when Cloudflare reports failure", async () => {
    process.env.TURNSTILE_SECRET_KEY = "test-secret";
    stubFetch(async () => ({ ok: true, json: async () => ({ success: false, "error-codes": ["invalid-input-response"] }) }));
    await expect(verifyTurnstileToken("bad-token")).resolves.toBe(false);
  });

  it("returns false on a non-OK HTTP response", async () => {
    process.env.TURNSTILE_SECRET_KEY = "test-secret";
    stubFetch(async () => ({ ok: false, json: async () => ({}) }));
    await expect(verifyTurnstileToken("some-token")).resolves.toBe(false);
  });

  it("returns false when the verification request throws (fail closed)", async () => {
    process.env.TURNSTILE_SECRET_KEY = "test-secret";
    stubFetch(async () => {
      throw new Error("network down");
    });
    await expect(verifyTurnstileToken("some-token")).resolves.toBe(false);
  });
});

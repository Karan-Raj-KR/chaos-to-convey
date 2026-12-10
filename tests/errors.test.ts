import { describe, expect, it } from "vitest";
import { errorName } from "@/lib/errors";

describe("errorName", () => {
  it("returns the Error subclass name without leaking the message", () => {
    expect(errorName(new TypeError("secret user text"))).toBe("TypeError");
  });

  it("falls back for non-Error throwables", () => {
    expect(errorName("boom")).toBe("UnknownError");
    expect(errorName(undefined)).toBe("UnknownError");
  });
});

describe("errorJson", () => {
  it("returns a private, uncached JSON error envelope", async () => {
    const { errorJson } = await import("@/lib/http");
    const response = errorJson("Not found.", 404);
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "Not found." });
  });
});

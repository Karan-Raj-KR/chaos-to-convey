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

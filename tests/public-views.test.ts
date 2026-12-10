import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CitizenIntake } from "@/components/CitizenIntake";
import { DriverDecoder } from "@/components/DriverDecoder";
import { encodeDispatchSms } from "@/lib/sms-codec";

describe("Public relief views", () => {
  it("labels the sample Tamil SOS and exposes native limits on live intake", () => {
    const sample = renderToStaticMarkup(createElement(CitizenIntake, { demo: true }));
    expect(sample).toMatch(/<textarea[^>]*lang="ta"/);
    expect(sample).toContain('lang="ta-Latn"');
    expect(sample).toMatch(/<fieldset[^>]+disabled[^>]+aria-label="Report details"/);
    expect(sample).not.toContain("Gemini Audio");
    const live = renderToStaticMarkup(createElement(CitizenIntake));
    const sos = live.match(/<textarea[^>]*>/)?.[0];
    expect(sos).toContain("required");
    expect(sos).toMatch(/maxlength="2000"/i);
    expect(live).toContain('id="location-hint"');
    expect(live).toMatch(/<input[^>]+id="citizen-landmark"[^>]+aria-describedby="location-hint"/);
  });

  it("associates corrupt packets with their error and withholds the driver brief", () => {
    const html = renderToStaticMarkup(createElement(DriverDecoder, { initialPacket: "broken" }));
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="packet-length packet-error"');
    expect(html).toContain('id="packet-error" role="alert"');
    expect(html).not.toContain("Readable Driver Brief");
  });

  it("renders the route, cargo, and hazard warning for a verified packet without a network", () => {
    const packet = encodeDispatchSms({
      convoyId: "DEMO-7", route: "Guindy via Main Road", priority: "P1",
      warningCodes: ["REROUTE"], cargo: { insulinPacks: 1, rescueBoats: 0, foodCrates: 2 },
    });
    const html = renderToStaticMarkup(createElement(DriverDecoder, { initialPacket: packet }));
    expect(html).toContain("Driver brief ready");
    expect(html).toContain("Route: Guindy via Main Road");
    expect(html).toContain("Cargo: 1 insulin pack, 2 food crates");
    expect(html).toContain("Stay on the assigned route.");
  });
});

// Run against a local instance with npm run test:a11y -- http://localhost:3000
import assert from "node:assert/strict";
import axe from "axe-core";
import { chromium } from "playwright";

const baseURL = process.argv[2] || "http://localhost:3000";
const violations = [];

async function audit(page, view) {
  await page.evaluate(axe.source);
  const findings = await page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    });
    return result.violations.map(({ id, nodes }) => ({
      rule: id,
      elements: nodes.map((node) => node.target),
    }));
  });
  if (findings.length) violations.push({ view, findings });
  assert.ok(await page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth
  ), `Horizontal overflow in ${view}`);
}

const browser = await chromium.launch();
try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const citizen = await browser.newContext({ viewport, baseURL, reducedMotion: "reduce" });
    const operator = await browser.newContext({ viewport, baseURL, reducedMotion: "reduce" });
    try {
      const intake = await citizen.newPage();
      await intake.goto("/");
      const submitLive = intake.getByRole("button", { name: "Send relief request" });
      if (await submitLive.count()) {
        await submitLive.click();
        assert.equal(await intake.locator(":focus").getAttribute("id"), "citizen-sos-input");
        await audit(intake, `Live citizen intake at ${viewport.width}px`);
      }
      await intake.goto("/?demo=1");
      await intake.keyboard.press("Tab");
      assert.equal(await intake.locator(":focus").textContent(), "Skip to main content");
      await intake.keyboard.press("Enter");
      assert.equal(await intake.locator(":focus").getAttribute("id"), "main-content");
      await audit(intake, `Citizen intake at ${viewport.width}px`);

      await intake.getByRole("button", { name: "Send demo request" }).click();
      await intake.getByRole("heading", { name: "Request saved" }).waitFor();
      await intake.waitForFunction(() => document.activeElement?.textContent === "Request saved");
      await audit(intake, `Saved receipt at ${viewport.width}px`);

      const consolePage = await operator.newPage();
      await consolePage.goto("/coordinator");
      await consolePage.getByRole("button", { name: "Launch Stage Demo Console" }).waitFor();
      await audit(consolePage, `Coordinator entry at ${viewport.width}px`);
      const exerciseLink = await intake.getByRole("link", { name: "Open coordinator exercise" }).getAttribute("href");
      assert.ok(exerciseLink);
      await consolePage.goto(exerciseLink);
      await consolePage.getByRole("button", { name: "Run 4-Agent Assessment" }).click();
      const confirm = consolePage.getByRole("button", { name: /Confirm Dispatch/ });
      await confirm.waitFor();
      const insulin = consolePage.getByRole("spinbutton", { name: "Insulin packs" });
      const assessed = await insulin.inputValue();
      await insulin.fill(String(Number(assessed) + 1));
      assert.ok(await confirm.isDisabled(), "Unreviewed stock edits must block dispatch");
      await insulin.fill(assessed);
      await confirm.click();
      const packet = await consolePage.getByText(/^C1:DEMO-/).innerText();
      assert.ok(packet.length <= 160);
      await audit(consolePage, `Assigned coordinator incident at ${viewport.width}px`);

      await intake.getByRole("link", { name: "Open status tracker" }).click();
      await intake.locator('[aria-current="step"]').filter({ hasText: "Help Assigned" }).waitFor();
      await audit(intake, `Citizen tracker at ${viewport.width}px`);
      await citizen.setOffline(true);
      await intake.getByRole("button", { name: /Refresh/ }).click();
      await intake.getByRole("alert").filter({ hasText: "last saved status" }).waitFor();
      await citizen.setOffline(false);

      await consolePage.getByRole("button", { name: /Confirm Departure/ }).click();
      await intake.getByRole("button", { name: /Refresh/ }).click();
      await intake.locator('[aria-current="step"]').filter({ hasText: "On the Way" }).waitFor();
      await consolePage.getByRole("button", { name: "Record Delivery" }).click();
      await intake.getByRole("button", { name: /Refresh/ }).click();
      await intake.locator('[aria-current="step"]').filter({ hasText: "Delivered" }).waitFor();
      await intake.getByRole("heading", { name: /Still Pending/ }).waitFor();

      const driver = await operator.newPage();
      await driver.goto("/driver");
      const sms = driver.getByRole("textbox", { name: /Paste Dispatch SMS/ });
      await driver.getByRole("button", { name: "Load Sample SMS" }).click();
      await driver.getByRole("heading", { name: "Readable Driver Brief" }).waitFor();
      await operator.setOffline(true);
      await sms.fill("damaged packet");
      assert.equal(await sms.getAttribute("aria-invalid"), "true");
      await driver.getByRole("alert").filter({ hasText: "DECODE ERROR" }).waitFor();
      await sms.fill(packet);
      await driver.getByRole("heading", { name: "Readable Driver Brief" }).waitFor();
      assert.match(await driver.locator("pre").innerText(), /Velachery/);
      await audit(driver, `Offline driver at ${viewport.width}px`);
    } finally {
      await citizen.close();
      await operator.close();
    }
  }
  assert.deepEqual(violations, [], "Accessibility rules failed: " + JSON.stringify(violations, null, 2));
  console.log("Stage Demo passed at 375px and 1440px, including offline decode and axe WCAG checks.");
} finally {
  await browser.close();
}

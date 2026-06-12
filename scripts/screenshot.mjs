// Dev-only helper: screenshot the running dashboard at desktop + mobile sizes.
import { chromium } from "playwright";

const url = "http://localhost:3000";
const errors = [];

const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  for (const [name, viewport] of [
    ["desktop", { width: 1440, height: 900 }],
    ["mobile", { width: 390, height: 844 }],
  ]) {
    const page = await browser.newPage({ viewport });
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`[${name}] ${msg.text()}`);
    });
    page.on("pageerror", (err) => errors.push(`[${name}] pageerror: ${err.message}`));
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.getByText("Funding Rate Matrix").waitFor({ timeout: 30000 });
    await page.waitForTimeout(4000); // let live numbers + chart settle
    await page.screenshot({ path: `scripts/shot-${name}.png`, fullPage: name === "mobile" });
    await page.close();
    console.log(`saved scripts/shot-${name}.png`);
  }
} finally {
  await browser.close();
}

if (errors.length) {
  console.log("\nConsole errors:");
  for (const e of errors) console.log("  " + e);
} else {
  console.log("\nNo console errors.");
}

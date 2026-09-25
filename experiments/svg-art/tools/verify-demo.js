// Playwright walkthrough of demo.html: intro -> traced level -> rescue.
// Run with: node experiments/svg-art/tools/verify-demo.js
// Requires the repo root served over http (see the accompanying shell steps)
// and /usr/bin/chromium.
const path = require("path");
const { chromium } = require(
  path.join(__dirname, "..", "..", "..", "node_modules", "playwright")
);

const BASE = process.env.DEMO_BASE_URL || "http://127.0.0.1:8934/experiments/svg-art/demo.html";
const OUT = path.join(__dirname, "..", "renders");

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

// Points sampled along the same S-curve as the corridor spine in demo.html,
// close enough to the centreline to stay inside the corridor the whole time.
function pathPoints() {
  const pts = [];
  const N = 40;
  function bez(p0, p1, p2, p3, t) {
    const mt = 1 - t;
    return {
      x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
      y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y
    };
  }
  const seg1 = [{ x: 110, y: 640 }, { x: 260, y: 640 }, { x: 260, y: 300 }, { x: 460, y: 300 }];
  const seg2 = [{ x: 460, y: 300 }, { x: 660, y: 300 }, { x: 660, y: 600 }, { x: 900, y: 600 }];
  for (let i = 0; i <= N; i++) pts.push(bez(seg1[0], seg1[1], seg1[2], seg1[3], i / N));
  for (let i = 1; i <= N; i++) pts.push(bez(seg2[0], seg2[1], seg2[2], seg2[3], i / N));
  return pts;
}

(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--disable-gpu"]
  });
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const failures = [];
  page.on("pageerror", (e) => failures.push("pageerror: " + e.message));
  page.on("response", (res) => {
    if (!res.ok() && !res.url().endsWith("favicon.ico")) {
      failures.push("http " + res.status() + ": " + res.url());
    }
  });

  await page.goto(BASE, { waitUntil: "load" });
  await page.screenshot({ path: path.join(OUT, "demo-1-intro.png") });

  await page.click("#btn-play", { force: true });
  await page.waitForSelector("#screen-level.active");
  await page.screenshot({ path: path.join(OUT, "demo-2-level-empty.png") });

  const pts = pathPoints();
  const app = await page.$("#app");
  const box = await app.boundingBox();
  const abs = (p) => ({ x: box.x + p.x, y: box.y + p.y });

  const first = abs(pts[0]);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (let i = 1; i < pts.length; i++) {
    const p = abs(pts[i]);
    await page.mouse.move(p.x, p.y, { steps: 3 });
    if (i === Math.floor(pts.length / 2)) {
      await page.screenshot({ path: path.join(OUT, "demo-3-level-tracing.png") });
    }
  }
  await page.mouse.up();

  await page.waitForSelector("#screen-rescue.active", { timeout: 4000 });
  await sleep(500); // let the bounce/pop animations settle for the capture
  await page.screenshot({ path: path.join(OUT, "demo-4-rescue.png") });

  // restart flow: back to intro, play again, hit "otra vez"
  await page.click("#btn-home", { force: true });
  await page.waitForSelector("#screen-intro.active");
  await page.click("#btn-play", { force: true });
  await page.waitForSelector("#screen-level.active");
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await page.mouse.move(abs(pts[10]).x, abs(pts[10]).y, { steps: 3 });
  await page.mouse.up();
  await page.click("#btn-restart", { force: true });
  await page.screenshot({ path: path.join(OUT, "demo-5-restart.png") });

  await browser.close();

  if (failures.length) {
    console.error("JS/console errors during the walkthrough:\n" + failures.join("\n"));
    process.exit(1);
  }
  console.log("demo walkthrough OK, screenshots in " + OUT);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});

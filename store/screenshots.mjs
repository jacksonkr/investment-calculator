// Captures every store screenshot from the build that ships inside the apps.
//
//   npm run build:native && node store/screenshots.mjs [iphone|ipad|play]
//
// Serves out/ locally, opens it in WebKit (the engine the iOS app uses) at each
// store's exact pixel size, sets up each scene through the same link hash the
// app's share links use, and writes the PNGs listed in listing.json and
// play/listing.json. Yahoo's price history is fetched through Playwright, as
// the app does natively, because a browser page alone is blocked by CORS.
// Simulated futures are random, so their numbers differ a little per run.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { webkit } from "playwright";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "..", "out");
if (!existsSync(join(OUT, "index.html"))) {
  console.error("No out/index.html. Run `npm run build:native` first.");
  process.exit(1);
}

// Scenes, as the app's share-link hash (see readHash in Calculator.tsx).
const HISTORY = "#i=5000&m=300&y=30&f=0.2&s=%5ESP500TR";
const FUTURE = `${HISTORY}&w=f`;
const TICKER = "#i=5000&m=300&y=20&f=0.2&s=AAPL";

// `at` is text the scene scrolls to (placed `offset` px from the top of the
// visible page); null keeps the top of the page.
const SETS = {
  iphone: {
    viewport: { width: 428, height: 926 },
    scale: 3, // 1284 × 2778, the 6.5" size App Store Connect accepts
    shots: [
      { file: "screenshots/iphone-6.5-1.png", hash: HISTORY, at: "If you had started in", offset: 40 },
      { file: "screenshots/iphone-6.5-2.png", hash: HISTORY, at: "What actually happened", offset: 40 },
      { file: "screenshots/iphone-6.5-3.png", hash: FUTURE, at: "What could really happen", offset: 40 },
      { file: "screenshots/iphone-6.5-4.png", hash: HISTORY, at: null },
      { file: "screenshots/iphone-6.5-5.png", hash: FUTURE, at: "What could really happen", offset: 40, dark: true },
    ],
  },
  ipad: {
    viewport: { width: 1376, height: 1032 },
    scale: 2, // 2752 × 2064, iPad 13" landscape
    shots: [
      { file: "screenshots/ipad-13-1.png", hash: HISTORY, at: null },
      { file: "screenshots/ipad-13-2.png", hash: FUTURE, at: "Your plan", offset: 72 },
      { file: "screenshots/ipad-13-3.png", hash: "", at: null },
    ],
  },
  play: {
    viewport: { width: 360, height: 640 },
    scale: 3, // 1080 × 1920
    caption: 128,
    shots: [
      { file: "play/phone-1.png", hash: HISTORY, at: "If you had started in", offset: 148,
        title: "What if you had invested?", sub: "Replay a monthly habit against real S&P 500 history, dividends included." },
      { file: "play/phone-2.png", hash: HISTORY, at: "What actually happened", offset: 152,
        title: "See the dips you'd have sat through", sub: "Touch or drag across a chart for the stats of any stretch of time." },
      { file: "play/phone-3.png", hash: FUTURE, at: "What could really happen", offset: 152, dark: true,
        title: "1,000 possible futures", sub: "A middle outcome, a good run and a rough run, not one rosy number." },
      { file: "play/phone-4.png", hash: TICKER, at: "Your plan", offset: 152,
        title: "Pick a start year", sub: "Then the S&P 500, Dow, Nasdaq, or any ticker symbol." },
      { file: "play/phone-5.png", hash: FUTURE, at: "What this shows", offset: 152, dark: true,
        title: "Plain-language takeaways", sub: "Compounding, fees, inflation and the odds of ending behind." },
    ],
  },
};

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".ico": "image/x-icon", ".txt": "text/plain" };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
  let file = join(OUT, path);
  if (!extname(file)) file = existsSync(`${file}.html`) ? `${file}.html` : join(file, "index.html");
  if (!existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
  res.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const only = process.argv[2];
const browser = await webkit.launch();
try {
  for (const [name, set] of Object.entries(SETS)) {
    if (only && only !== name) continue;
    for (const shot of set.shots) {
      const context = await browser.newContext({
        viewport: set.viewport,
        deviceScaleFactor: set.scale,
        hasTouch: true,
        colorScheme: shot.dark ? "dark" : "light",
      });
      const page = await context.newPage();
      await page.route(/query1\.finance\.yahoo\.com/, async (route) => {
        const response = await route.fetch({ headers: { "User-Agent": "Mozilla/5.0" } });
        await route.fulfill({ response, headers: { ...response.headers(), "access-control-allow-origin": "*" } });
      });
      await page.goto(`${origin}/${shot.hash}`);
      if (shot.hash.includes("s=")) await page.getByText("Share this report").first().waitFor();
      await page.evaluate(() => document.fonts.ready);

      if (shot.title) {
        // Play shots carry a caption band over the top of the page.
        await page.evaluate(({ title, sub, height }) => {
          const band = document.createElement("div");
          band.style.cssText = `position:fixed;inset:0 0 auto 0;height:${height}px;z-index:1000;padding:22px 22px 0;background:var(--page);font-family:var(--font-geist-sans),system-ui,sans-serif`;
          band.innerHTML = `<div style="font-size:19px;font-weight:600;line-height:1.25;color:var(--ink)"></div><div style="margin-top:8px;font-size:12.5px;line-height:1.45;color:var(--ink-2)"></div>`;
          band.children[0].textContent = title;
          band.children[1].textContent = sub;
          document.body.append(band);
          // Room for the band, so content near the top of the page can sit below it.
          document.body.style.marginTop = `${height}px`;
        }, { title: shot.title, sub: shot.sub, height: set.caption });
      }
      if (shot.at) {
        const target = page.getByText(shot.at, { exact: false }).first();
        await target.waitFor();
        await target.evaluate((el, offset) => {
          window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - offset);
        }, shot.offset);
      }
      await page.waitForTimeout(400);

      const file = join(HERE, shot.file);
      await page.screenshot({ path: file });
      // App Store Connect and Play reject PNGs with an alpha channel.
      if (process.platform !== "darwin") {
        // No sips off the Mac: Pillow drops the alpha channel instead.
        execFileSync("python", ["-c", "import sys; from PIL import Image; f = sys.argv[1]; Image.open(f).convert('RGB').save(f)", file]);
      } else if (execFileSync("sips", ["-g", "hasAlpha", file]).toString().includes("hasAlpha: yes")) {
        const tmp = `${file}.jpg`;
        execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "100", file, "--out", tmp]);
        execFileSync("sips", ["-s", "format", "png", tmp, "--out", file]);
        execFileSync("rm", [tmp]);
      }
      console.log(`wrote store/${shot.file}`);
      await context.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}

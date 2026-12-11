/**
 * Renders the office poster (loading state / no-WebGL fallback) and the six
 * agent portraits from the real 3D scene. Run with the dev server up:
 *   node scripts/render-office-assets.mjs http://localhost:3000
 * Output: public/office/poster.webp, public/portraits/<agent>.webp
 */
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000";
const stations = [
  ["product-hunter", -3.35, -1.25, 0.14],
  ["market-analyst", 0, -1.5, 0],
  ["supplier-manager", 3.35, -1.25, -0.14],
  ["ad-strategist", -3.65, 1.85, 0.18],
  ["profit-analyst", 0, 1.7, 0],
  ["store-manager", 3.65, 1.85, -0.18],
];
const SEAT_Z = -0.72 + 0.12;

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
async function shot(url, w, h, wait) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: "load", timeout: 120_000 });
  // hide the framework's dev overlay button from the capture
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  // people sit down one by one; a software renderer needs a while for all six
  await page.waitForSelector('html[data-people="6"]', { state: "attached", timeout: 240_000 });
  await page.waitForTimeout(wait);
  const buf = await page.screenshot();
  await page.close();
  return buf;
}

await mkdir("public/office", { recursive: true });
await mkdir("public/portraits", { recursive: true });

// 16:10, the shape of a full-screen office (see POSTER_ASPECT)
const poster = await shot(`${base}/lab/office?idle=1&still=1&noperf`, 2000, 1250, 8_000);
await sharp(poster).webp({ quality: 82 }).toFile("public/office/poster.webp");
console.log("poster ✓");

for (const [id, x, z, r] of stations) {
  const rot = (lx, lz) => [x + lx * Math.cos(r) + lz * Math.sin(r), z - lx * Math.sin(r) + lz * Math.cos(r)];
  const [hx, hz] = rot(0, SEAT_Z);
  const [cx, cz] = rot(0.12, SEAT_Z + 1.55);
  const cam = [cx, 1.34, cz, hx, 1.2, hz, 22].map((v) => v.toFixed(3)).join(",");
  const img = await shot(`${base}/lab/office?idle=1&still=1&noperf&cam=${cam}`, 640, 640, 6_000);
  await sharp(img).extract({ left: 50, top: 20, width: 540, height: 540 }).resize(256, 256).webp({ quality: 86 }).toFile(`public/portraits/${id}.webp`);
  console.log(`portrait ${id} ✓`);
}
await browser.close();

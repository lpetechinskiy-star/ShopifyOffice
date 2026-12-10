/**
 * Bakes the view from the office window out of the Unsplash photo
 * "Burj Khalifa skyline in Dubai" by Ahmed Aldaie (Unsplash License):
 * https://unsplash.com/photos/j-nRfGUHswQ
 *
 * Download the original (4000 × 5998, "Download" on that page) and run:
 *   node scripts/bake-city-view.mjs path/to/photo.jpg
 *
 * The photo is an ordinary (rectilinear) portrait shot, about a 35 mm lens:
 * 37.8° across, horizon on the middle row. It is re-projected onto the
 * cylinder `CityView` hangs outside the glazing, scaled to 58 % of its real
 * angular size so the whole Burj Khalifa fits under the window head, with
 * the tower on the cylinder's centre line.
 *
 * Output (public/office/):
 *   dubai.jpg          4000 px wide, the view itself
 *   dubai-2k.jpg       2000 px, for the low quality tier
 *   dubai-lights.webp  2000 px mask of the lit windows (what twinkles)
 * and the geometry `window-view.tsx` needs, printed as JSON.
 */
import sharp from "sharp";

const src = process.argv[2];
if (!src) {
  console.error("usage: node scripts/bake-city-view.mjs photo.jpg");
  process.exit(1);
}
const OUT = "public/office";

const LENS_DEG = 37.8; // horizontal field of the original photo
const SCALE = 0.58; // its angular size on the cylinder
const MARGIN = 0.06; // mirrored margin on each side, rarely seen
const WIDTH = 4000;
const TAN_TOP = 0.235; // vertical extent of the bake, tan(elevation)
const TAN_BOTTOM = -0.19;
const TOWER_X = 0.491; // the Burj Khalifa spire, fraction of photo width
const CROP = [2, 3]; // the original has a dark border column on the right

const { data: raw, info } = await sharp(src)
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const PW = info.width - CROP[0] - CROP[1];
const PH = info.height;
const px = (x, y, c) => raw[(y * info.width + x + CROP[0]) * 3 + c];

const span = (LENS_DEG * SCALE * Math.PI) / 180;
const tH = Math.tan(span / 2);
const tV = (tH * PH) / PW;
const S = span * (1 + 2 * MARGIN);
const H = Math.round(((TAN_TOP - TAN_BOTTOM) / S) * WIDTH);

const out = Buffer.alloc(WIDTH * H * 3);
for (let j = 0; j < WIDTH; j++) {
  const phi = ((j + 0.5) / WIDTH - 0.5) * S;
  let fx = TOWER_X + (Math.tan(phi) / tH) * 0.5;
  if (fx < 0) fx = -fx;
  else if (fx > 1) fx = 2 - fx;
  const X = fx * PW - 0.5;
  const x0 = Math.min(Math.max(Math.floor(X), 0), PW - 2);
  const ax = Math.min(Math.max(X - x0, 0), 1);
  const cos = Math.cos(phi);
  for (let i = 0; i < H; i++) {
    const t = TAN_TOP - ((i + 0.5) / H) * (TAN_TOP - TAN_BOTTOM);
    const fy = 0.5 - (t / (cos * tV)) * 0.5;
    const Y = fy * PH - 0.5;
    const y0 = Math.min(Math.max(Math.floor(Y), 0), PH - 2);
    const ay = Math.min(Math.max(Y - y0, 0), 1);
    for (let c = 0; c < 3; c++) {
      const v =
        px(x0, y0, c) * (1 - ax) * (1 - ay) +
        px(x0 + 1, y0, c) * ax * (1 - ay) +
        px(x0, y0 + 1, c) * (1 - ax) * ay +
        px(x0 + 1, y0 + 1, c) * ax * ay;
      out[(i * WIDTH + j) * 3 + c] = Math.round(v);
    }
  }
}

const view = sharp(out, { raw: { width: WIDTH, height: H, channels: 3 } });
await view
  .clone()
  .jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: "4:4:4" })
  .toFile(`${OUT}/dubai.jpg`);
await view
  .clone()
  .resize(WIDTH / 2)
  .jpeg({ quality: 85, mozjpeg: true })
  .toFile(`${OUT}/dubai-2k.jpg`);

// Lit windows: small warm specks clearly brighter than their surroundings.
const MW = WIDTH / 2;
const MH = Math.round(H / 2);
const small = await view.clone().resize(MW, MH).raw().toBuffer();
const lum = new Float32Array(MW * MH);
const warm = new Float32Array(MW * MH);
for (let k = 0; k < MW * MH; k++) {
  const r = small[k * 3] / 255;
  const g = small[k * 3 + 1] / 255;
  const b = small[k * 3 + 2] / 255;
  lum[k] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // sodium and tungsten light, not the blue-grey sky
  warm[k] = Math.min(Math.max((r - b) * 4 + 0.35, 0), 1);
}
const lum8 = Buffer.from(lum.map((v) => Math.round(v * 255)));
const around = await sharp(lum8, {
  raw: { width: MW, height: MH, channels: 1 },
})
  .blur(5)
  .raw()
  .toBuffer();
const clamp = (v) => Math.min(Math.max(v, 0), 1);
const m = new Float32Array(MW * MH);
for (let k = 0; k < MW * MH; k++) {
  const l = lum[k];
  m[k] =
    clamp((l - around[k] / 255 - 0.03) / 0.1) *
    clamp((l - 0.19) / 0.18) *
    warm[k];
}
// grow each light by a pixel so the twinkle covers the whole window
const grown = Buffer.alloc(MW * MH);
for (let y = 0; y < MH; y++)
  for (let x = 0; x < MW; x++) {
    let best = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy;
        const xx = x + dx;
        if (yy >= 0 && yy < MH && xx >= 0 && xx < MW)
          best = Math.max(best, m[yy * MW + xx]);
      }
    const v = Math.round(best * 255);
    // drop the faint noise and keep few levels: the file stays small
    grown[y * MW + x] = v < 28 ? 0 : Math.min(255, (v >> 4) * 16 + 8);
  }
await sharp(grown, { raw: { width: MW, height: MH, channels: 1 } })
  .webp({ lossless: true })
  .toFile(`${OUT}/dubai-lights.webp`);

console.log(
  JSON.stringify({
    width: WIDTH,
    height: H,
    spanDeg: (S * 180) / Math.PI,
    tanTop: TAN_TOP,
    tanBottom: TAN_BOTTOM,
    horizon: TAN_TOP / (TAN_TOP - TAN_BOTTOM),
  }),
);

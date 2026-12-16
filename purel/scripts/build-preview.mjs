// Builds a self-contained static copy of the store in out/ for the shareable
// preview: relative asset paths, pages flattened into one folder, no server.
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "out");
fs.rmSync(out, { recursive: true, force: true });
execSync("npx next build", { cwd: root, stdio: "inherit", env: { ...process.env, PUREL_STATIC: "1" } });

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

for (const file of walk(out)) {
  const rel = path.relative(out, file);
  if (/\.txt$/.test(rel) || /(^|[\\/])_[^\\/]*Manifest\.js$/.test(rel) || /^(404|_not-found)/.test(rel) || /^(robots\.txt|sitemap\.xml)$/.test(rel)) {
    fs.rmSync(file);
    continue;
  }
  if (/\.(html|js)$/.test(file)) {
    let s = fs.readFileSync(file, "utf8");
    s = s
      .replaceAll("/__purel_base__/", "./")
      .replaceAll("_next/static/", "assets/static/") // names starting with "_" are reserved by the artifact host
      .replaceAll('"./_next/"', '"./assets/"')
      .replaceAll('"/videos/', '"./videos/')
      .replaceAll('\\"/videos/', '\\"./videos/');
    fs.writeFileSync(file, s);
  } else if (file.endsWith(".css")) {
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replaceAll("/__purel_base__/_next/static/media/", "../media/"));
  }
}
fs.renameSync(path.join(out, "_next"), path.join(out, "assets"));
// flatten nested pages (info/about.html → info-about.html)
for (const file of walk(out).filter((f) => f.endsWith(".html") && path.dirname(f) !== out)) {
  const flat = path.relative(out, file).replace(/[\\/]/g, "-");
  fs.renameSync(file, path.join(out, flat));
}
for (const d of fs.readdirSync(out)) {
  const p = path.join(out, d);
  if (fs.statSync(p).isDirectory() && walk(p).length === 0) fs.rmSync(p, { recursive: true });
}
// search summary for the artifact gallery, right after <title>
const index = path.join(out, "index.html");
const search =
  "A storefront for PUREL, a smart-home brand selling an automatic window cleaning robot. Visitors browse a light, minimal landing page with a hero render, a before-and-after glass slider, how-it-works steps, a concept video, features, an image gallery and an FAQ, then pick a finish and add the robot to a demo cart. It resembles a premium single-product shop page; checkout is a demo and takes no payment.";
fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace("</title>", `</title><meta name="claude:search" content="${search}"/>`));

const left = walk(out).filter((f) => /__purel_base__/.test(fs.readFileSync(f, "latin1")));
console.log(`preview ready: ${walk(out).length} files`, left.length ? `UNREWRITTEN: ${left}` : "");

/**
 * Builds public/office/people/*.glb from Microsoft Rocketbox (MIT):
 * avatars → GLB with 1k webp textures and Meshopt, animation clips merged
 * into one GLB per set (anim-f / anim-m) on a single skeleton.
 *
 * Not part of the app build. Needs a partial clone of
 * github.com/microsoft/Microsoft-Rocketbox (only the six avatar folders and
 * the clips below), TGA textures pre-converted to 1024 px PNG next to the
 * originals, and, in a scratch folder: npm i @gltf-transform/cli fbx2gltf
 *
 *   node build-people.mjs <Rocketbox>/Assets public/office/people
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { mergeDocuments, prune, dedup, resample, meshopt, unpartition } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";

const [assets, out] = process.argv.slice(2);
const FBX = path.resolve("node_modules/fbx2gltf/bin/Linux/FBX2glTF");
const tmp = path.join(out, "_tmp");
fs.mkdirSync(tmp, { recursive: true });
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.encoder": MeshoptEncoder,
  "meshopt.decoder": MeshoptDecoder,
});

function convert(fbx, name) {
  const dst = path.join(tmp, name);
  execFileSync(FBX, ["--binary", "--input", fbx, "--output", dst], { stdio: "ignore" });
  return dst + ".glb";
}

async function webp(file, size, alpha) {
  let img = sharp(file).resize(size, size);
  if (!alpha) img = img.removeAlpha();
  return img.webp({ quality: alpha ? 88 : 84, alphaQuality: 90 }).toBuffer();
}

const PEOPLE = {
  mira: "Professions/Business_Female_03",
  theo: "Adults/Male_Adult_08",
  kai: "Adults/Male_Adult_20",
  luna: "Adults/Female_Adult_11",
  felix: "Professions/Business_Male_04",
  nora: "Adults/Female_Adult_14",
};

for (const [id, rel] of process.env.ONLY_ANIM ? [] : Object.entries(PEOPLE)) {
  const dir = path.join(assets, "Avatars", rel);
  const base = path.basename(rel);
  const doc = await io.read(convert(path.join(dir, "Export", `${base}_facial.fbx`), id));
  const root = doc.getRoot();
  const texDir = path.join(dir, "Textures");
  const tex = fs.readdirSync(texDir);
  const find = (suffix) => tex.find((f) => f.endsWith(suffix));
  for (const prim of root.listMeshes().flatMap((m) => m.listPrimitives())) {
    const col = prim.getAttribute("COLOR_0");
    if (col) prim.setAttribute("COLOR_0", null);
  }
  for (const mat of root.listMaterials()) {
    const part = mat.getName().split("_").pop(); // body | head | opacity
    const color = find(`${part}_color.png`);
    const normal = find(`${part}_normal.png`);
    const alpha = part === "opacity";
    mat.setMetallicFactor(0).setRoughnessFactor(alpha ? 0.6 : 0.72);
    mat.setBaseColorFactor([1, 1, 1, 1]);
    if (color) {
      const t = doc.createTexture(`${id}_${part}_color`).setMimeType("image/webp")
        .setImage(await webp(path.join(texDir, color), part === "head" ? 1024 : 1024, alpha));
      mat.setBaseColorTexture(t);
    } else mat.setBaseColorTexture(null);
    if (normal) {
      const t = doc.createTexture(`${id}_${part}_normal`).setMimeType("image/webp")
        .setImage(await webp(path.join(texDir, normal), 1024, false));
      mat.setNormalTexture(t);
    } else mat.setNormalTexture(null);
    if (alpha) mat.setAlphaMode("MASK").setAlphaCutoff(0.42).setDoubleSided(true);
  }
  for (const a of root.listAnimations()) a.dispose();
  await doc.transform(prune(), dedup(), unpartition());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(path.join(out, `${id}.glb`), doc);
  console.log(id, (fs.statSync(path.join(out, `${id}.glb`)).size / 1e6).toFixed(2), "MB");
}

// Animation clips, named after what they show. "f"/"m" Rocketbox sets.
const CLIPS = {
  sit: "sit_table_breathe_01",
  sitIdle: "sit_table_idle_neutral_01",
  think: "sit_table_gestic_thoughtful",
  look: "sit_table_idle_look_around",
  relaxed: "sit_table_idle_relaxed_01",
  wait: "sit_table_idle_waiting_01",
  touchFace: "sit_table_idle_touch_face",
  yawn: "sit_table_idle_yawn",
  shrug: "sit_table_gestic_shrug_01",
  lean: "sit_chair_idle_relaxed_01",
  drink: "drink_drinking",
  talk: "gestic_talk_neutral_01",
  talk2: "gestic_talk_relaxed_01",
  stretch: "idle_stretch_arms_01",
};
for (const g of ["f", "m"]) {
  let merged = null;
  for (const [clip, file] of Object.entries(CLIPS)) {
    const fbx = path.join(assets, "Animations/all_animations_max_motextr_static", `${g}_${file}.max.fbx`);
    if (!fs.existsSync(fbx)) { console.log("missing", g, file); continue; }
    const doc = await io.read(convert(fbx, `${g}_${clip}`));
    const root = doc.getRoot();
    for (const m of root.listMeshes()) m.dispose();
    for (const s of root.listSkins()) s.dispose();
    for (const a of root.listAnimations()) {
      a.setName(clip);
      // only rotations matter for these skeletons, except the pelvis/root
      for (const ch of a.listChannels()) {
        const n = ch.getTargetNode()?.getName() ?? "";
        const p = ch.getTargetPath();
        if (p === "scale" || (p === "translation" && n !== "Bip01" && n !== "Bip01 Pelvis")) {
          const s = ch.getSampler(); ch.dispose(); s?.dispose();
        }
      }
    }
    if (!merged) merged = doc;
    else mergeDocuments(merged, doc);
  }
  // one skeleton for every clip: point all channels at the first node of
  // each name, then drop the duplicate skeletons
  const first = new Map();
  for (const n of merged.getRoot().listNodes()) if (!first.has(n.getName())) first.set(n.getName(), n);
  for (const a of merged.getRoot().listAnimations())
    for (const ch of a.listChannels()) {
      const n = ch.getTargetNode();
      if (!n) continue;
      if (n.getName() === "Bip01 Footsteps") { const s = ch.getSampler(); ch.dispose(); s?.dispose(); continue; }
      ch.setTargetNode(first.get(n.getName()));
    }
  const keep = new Set(first.values());
  for (const scene of merged.getRoot().listScenes().slice(1)) scene.dispose();
  for (const n of merged.getRoot().listNodes()) if (!keep.has(n)) n.dispose();
  await merged.transform(resample({ tolerance: 0.0005 }), prune({ keepLeaves: true }), dedup(), unpartition());
  merged.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(path.join(out, `anim-${g}.glb`), merged);
  console.log(`anim-${g}`, (fs.statSync(path.join(out, `anim-${g}.glb`)).size / 1e6).toFixed(2), "MB", merged.getRoot().listAnimations().map((a) => a.getName()).join(","));
}
fs.rmSync(tmp, { recursive: true });

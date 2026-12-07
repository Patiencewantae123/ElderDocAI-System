// Downloads the CC0 source avatar used to build the ElderDocAI assistant.
//
// Source : met4citizen/TalkingHead, avatars/mpfb.glb (pinned commit below)
// Made   : Blender + MPFB (MakeHuman Plugin for Blender)
// License: CC0 1.0 (public domain dedication), per the TalkingHead README:
//          'Example avatar "mpfb.glb" was created using Blender and MPFB
//           Blender extension. The avatar is licensed under CC0.'
//
// The file is pinned to a commit and verified by SHA-256 so the build is
// reproducible. Usage: npm run fetch   (writes ./source/mpfb.glb)

import { createHash } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const COMMIT = "6318ff8c798e4a661fcd70c9373c4ab789c822bb";
const URL = `https://raw.githubusercontent.com/met4citizen/TalkingHead/${COMMIT}/avatars/mpfb.glb`;
const SHA256 = "63c645a2a863b9972e9a9c2ed576a1de4c390b8475508e1473e69c87a3ee299c";
const OUT_DIR = new globalThis.URL("./source/", import.meta.url);
const OUT = new globalThis.URL("./mpfb.glb", OUT_DIR);

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

if (existsSync(OUT) && sha256(await readFile(OUT)) === SHA256) {
  console.log("source/mpfb.glb already present and verified.");
  process.exit(0);
}

console.log(`Downloading ${URL}`);
const res = await fetch(URL);
if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
const buf = Buffer.from(await res.arrayBuffer());
const digest = sha256(buf);
if (digest !== SHA256) {
  throw new Error(`Checksum mismatch: expected ${SHA256}, got ${digest}`);
}
await mkdir(OUT_DIR, { recursive: true });
await writeFile(OUT, buf);
console.log(`Saved source/mpfb.glb (${(buf.length / 1e6).toFixed(1)} MB, sha256 verified).`);

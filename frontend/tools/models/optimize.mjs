// Compresses the .glb models in public/models in place (npm run models:optimize).
//
// Workflow: export from Blender (assets/blender) into public/models, then run this. Files
// already compressed are skipped, so it's safe to re-run after exporting a single model.
//
// What it does (lossless for our use, structure untouched):
// - dedup: merges identical accessors/materials/textures;
// - reorder + quantize + EXT_meshopt_compression: smaller downloads and less GPU memory.
//   Node names, hierarchy and world-space bounds stay the same, so catalog.json and the
//   manifests (root names, pivots, bounds) keep matching. The browser needs no extra
//   decoder setup: drei's useGLTF decodes meshopt out of the box.
//
// Not done on purpose: simplify / join / flatten (they rename or merge nodes the app
// looks up), Draco (needs a decoder from a CDN). Textures: textured models come out of
// Blender already as WebP (small downloads); GPU-compressed KTX2 would also cut video
// memory but needs the `toktx` binary.

import { readdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const MODELS_DIR = resolve(fileURLToPath(import.meta.url), '../../../public/models');

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });

const kb = (bytes) => `${(bytes / 1024).toFixed(0)} KB`;

const only = process.argv.slice(2); // optional: file names to process
const files = (await readdir(MODELS_DIR)).filter(
  (f) => f.endsWith('.glb') && (only.length === 0 || only.includes(f)),
);

let before = 0;
let after = 0;
for (const file of files) {
  const path = join(MODELS_DIR, file);
  const size0 = (await stat(path)).size;
  const doc = await io.read(path);

  const compressed = doc
    .getRoot()
    .listExtensionsUsed()
    .some((e) => e.extensionName === EXTMeshoptCompression.EXTENSION_NAME);
  if (compressed) {
    console.log(`skip  ${file} (already compressed, ${kb(size0)})`);
    before += size0;
    after += size0;
    continue;
  }

  await doc.transform(dedup(), reorder({ encoder: MeshoptEncoder }), quantize());
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(path, doc);

  const size1 = (await stat(path)).size;
  before += size0;
  after += size1;
  console.log(`done  ${file}  ${kb(size0)} -> ${kb(size1)}`);
}

console.log(`\ntotal ${kb(before)} -> ${kb(after)} (${files.length} files)`);

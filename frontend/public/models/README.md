# PC Workshop 3D models

The set covers the eight supplied PC parts plus **11 new variant models from the main
README**. The models are unbranded, in meters, with local PBR materials. They need no CDN
or Draco. Geometry is compressed with meshopt (`EXT_meshopt_compression`); drei's
`useGLTF` decodes it out of the box.

## Textured models

Some models carry WebP textures (`EXT_texture_webp`: colour, roughness/metalness at half
resolution, normal): painted PCBs (traces under the solder mask, vias, pads, silkscreen),
laser-marked chips and printed labels. Their manifest entries have `"textured": true`.
Each comes from a script in `assets/blender/` built on `texlib.py`; run it after the
untextured source exists, then `npm run models:optimize <file>`.

| File | Script | Source | Size (before → after) |
|---|---|---|---|
| `ram-ddr4.glb`, `ram-ddr5.glb` | `texture_ram.py` | `supplementary-master.blend` | 89 → 327 KB, 91 → 335 KB |
| `ssd.glb` (M.2 NVMe, also in the assembly) | `texture_ssd.py` | `pc-original.blend` | 26 → 105 KB |
| `ssd-sata.glb` | `texture_sata.py` | `supplementary-master.blend` | 29 → 53 KB |
| `cpu.glb` (assembly) | `texture_cpu.py` | `pc-original.blend` | 30 → 201 KB |
| `cpu-mobile.glb`, `cpu-server.glb`, `gpu-integrated.glb` | `texture_cpu.py` | `supplementary-master.blend` | 45 → 105, 58 → 224, 47 → 108 KB |
| `gpu.glb` (assembly) | `texture_gpu.py` | `pc-original.blend` | 151 → 174 KB |
| `motherboard.glb` (assembly), `motherboard-micro-atx.glb`, `motherboard-mini-itx.glb` | `texture_motherboard.py` | `pc-original.blend`, `supplementary-master.blend` | 184 → 383, 201 → 365, 144 → 220 KB |
| `ram.glb` (assembly) | `texture_ram_generic.py` | `pc-original.blend` | 53 → 85 KB |
| `psu.glb` (assembly) | `texture_psu.py` | `pc-original.blend` | 48 → 103 KB |
| `cooler.glb` (assembly) | `texture_cooler.py` | `pc-original.blend` | 74 → 98 KB |
| `pc-case.glb` (assembly) | `texture_case.py` | `pc-original.blend` | 120 → 196 KB |
| `hdd.glb` | `texture_hdd.py` | `supplementary-master.blend` | 57 → 96 KB |
| `monitor-ips.glb` | `texture_monitor.py` | `supplementary-master.blend` | 62 → 92 KB |

Assembly parts keep their exact bounds (checked against `assembly-manifest.json`). The GPU
fan rotors stay separate nodes with their pivot as the node translation. LGA packages
(desktop, server) have painted lands instead of 3D studs; most of their texture size is
that pad field.

Re-running `build_missing_models.py` writes untextured versions again: re-run the texture
scripts afterwards.

## Compression

After exporting a model from Blender into this folder, run `npm run models:optimize`
(in `frontend/`). It compresses every `.glb` here in place and skips files that are
already compressed. Node names and world-space bounds stay the same, so the manifests
keep matching. See `frontend/tools/models/optimize.mjs`.

## Files and variants

| Part | Variant | File | Origin |
|---|---|---|---|
| CPU | Desktop | `cpu.glb` | supplied set |
| CPU | Laptop | `cpu-mobile.glb` | new |
| CPU | Server | `cpu-server.glb` | new |
| GPU | Dedicated | `gpu.glb` | supplied set |
| GPU | iGPU: a diagram of the area inside the CPU | `gpu-integrated.glb` | new |
| RAM | DDR4 | `ram-ddr4.glb` | new |
| RAM | DDR5 | `ram-ddr5.glb` | new |
| Drive (`SSD`) | HDD with its insides exposed | `hdd.glb` | new |
| Drive (`SSD`) | 2.5″ SATA SSD | `ssd-sata.glb` | new |
| Drive (`SSD`) | M.2 NVMe SSD | `ssd.glb` | supplied set |
| Motherboard | ATX | `motherboard.glb` | supplied set |
| Motherboard | microATX | `motherboard-micro-atx.glb` | new |
| Motherboard | Mini-ITX | `motherboard-mini-itx.glb` | new |
| Monitor | IPS | `monitor-ips.glb` | new |
| Power supply | default | `psu.glb` | supplied set |
| Case | default | `pc-case.glb` | supplied set |
| Cooler | default | `cooler.glb` | supplied set |

`ram.glb` is the original, generic DIMM, kept for the assembled computer. We don't
arbitrarily assign it DDR4 or DDR5. The separate DDR4/DDR5 models are for the Demo
inspector.

The site shows one monitor (IPS), with an illustrative housing. The **60 and 144 Hz** variants
are described in `catalog.json` as parameters, with no artificial geometry differences.
This is not a cross-section of the panel or a refresh-rate demo.

As the task was narrowed, the variants listed in the README were made. **There is no
mouse in this set.** The README lists no extra types for the case, power supply or cooler.

## Hooking up to the Demo

- `catalog.json` maps `partId` and type to a file, including the two refresh-rate
  variants of the monitor.
- `assembly-manifest.json` describes the eight parts of the assembled PC.
- `supplementary-manifest.json` holds the bounds, inspection center, triangle count and
  use of each new model.
- The main node of each file is named `Case`, `Motherboard`, `CPU`, `Cooler`, `RAM`,
  `GPU`, `SSD`, `PSU` or `Monitor`. The HDD keeps `SSD` as the existing drive category
  identifier. The iGPU has the identifier `GPU`.
- `PC_Case` from the original set was renamed to `Case` in the GLB copy.
- Loading: `useGLTF('/models/cpu-mobile.glb')`.

The eight original files share assembly positions: add them all at
`position=[0,0,0]`, `rotation=[0,0,0]`, `scale=[1,1,1]`.

The new models have `usage: inspection-only` or `peripheral`. **They are not drop-in
replacements for automatic assembly in the existing case.** They are separate objects to
look at after picking a type in the Demo. The assembled computer keeps its geometry.

For the inspector, clone the model's scene and subtract the manifest's
`inspection_pivot` from its position. Rotate the group holding the centered model; the
original scene stays useful for assembling the PC. When highlighting, clone the
materials too.

glTF has +Y up and the front facing −Z. Blender's exporter converts the axes; don't add
another 90° rotation. Rotating in the Demo should include the underside too, e.g. the
processor's contacts or the other side of the RAM.

## Notes

The models are illustrative. Pin layout, DIMM keying, sockets and CPU layouts don't
reproduce a specific product or compatibility spec. The iGPU is a notional split of the
chip's interior, and the open HDD is there to show the platters and head.

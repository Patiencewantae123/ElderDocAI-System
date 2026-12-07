# ElderDocAI 3D Assistant: Model Pipeline

This folder builds `frontend/public/models/elderdoc-assistant.glb`, the 3D model behind the dashboard's AI care assistant. The built GLB is already in the repository, so **you only need this folder to rebuild or change the model**. Running the app does not need it.

## Source model and license

| | |
|---|---|
| Source file | `avatars/mpfb.glb` from [met4citizen/TalkingHead](https://github.com/met4citizen/TalkingHead), pinned to commit `6318ff8c798e4a661fcd70c9373c4ab789c822bb` |
| Checksum | SHA-256 `63c645a2a863b9972e9a9c2ed576a1de4c390b8475508e1473e69c87a3ee299c` (verified by `fetch-source.mjs`) |
| Created with | Blender + [MPFB](https://static.makehumancommunity.org/mpfb.html) (MakeHuman Plugin for Blender) |
| License | **CC0 1.0** (public domain). The TalkingHead README says: *"Example avatar "mpfb.glb" was created using Blender and MPFB Blender extension. The avatar is licensed under CC0."* |
| Rig | Mixamo-compatible skeleton (67 joints, including `Jaw`, `LeftEye`/`RightEye`, ponytail bones) |
| Face | 51 ARKit blendshapes (`eyeBlinkLeft`, `mouthSmileLeft`, `browInnerUp`, …) and all 15 Oculus visemes (`viseme_sil` … `viseme_U`) |

CC0 permits modification and redistribution without conditions. The ElderDocAI name and logo on the coat belong to this project.

## What the build changes

`build-avatar.mjs` keeps the rig, all blendshapes and all visemes, and changes the following:

1. **Clinical outfit.** The MakeHuman casual suit (blue T-shirt and jeans) is re-textured as a white short-sleeve clinical coat over a soft-blue scrub top, with navy trousers. The coat has lapels, placket, buttons, a chest pocket with a pen, and an embroidered ElderDocAI logo. These details are baked as a front-projected decal: every texel's 3D position comes from barycentric rasterisation of the mesh in UV space, so they look undistorted from the camera. A matching normal map gives the stitching, lapel edges and buttons real relief. The original MakeHuman logo on the shirt is removed.
2. **Eyes.** The source iris is a saturated red-brown that reads as bloodshot on screen. It is recoloured to a natural brown with a soft limbal ring, and the sclera is cleaned up.
3. **Brows and lashes** are tinted to match the hair instead of pure black.
4. **Textures** are resized for a head-and-shoulders view and re-encoded as WebP (`EXT_texture_webp`).
5. **Geometry, skins and morph targets** are compressed with meshopt (`EXT_meshopt_compression` + `KHR_mesh_quantization`).

The result goes from 36.8 MB to about 4.8 MB. The build is deterministic.

## Rebuild

Requires Node.js 18 or newer.

```bash
cd frontend/avatar-pipeline
npm install        # gltf-transform, meshoptimizer, sharp, @napi-rs/canvas (pipeline only)
npm run fetch      # downloads and verifies source/mpfb.glb (36.8 MB, git-ignored)
npm run build      # writes ../public/models/elderdoc-assistant.glb
```

To inspect the generated textures, set `AVATAR_PREVIEW_DIR` to an existing folder before `npm run build`. The build then also writes `suit_diffuse.png`, `suit_normal.png`, `decal.png` and `eye.png` there. The coat design (colours, lapel shape, logo position) is defined at the top of `build-avatar.mjs`.

## Using a different avatar

The frontend animates any GLB that has:

- a **Mixamo-compatible skeleton** (`Hips`, `Spine`, `Spine1`, `Spine2`, `Neck`, `Head`, `LeftArm`, …; a `mixamorig` prefix is fine)
- **ARKit blendshapes** (at least `eyeBlinkLeft/Right`, `eyeLook*`, `mouthSmileLeft/Right`, `browInnerUp`)
- **Oculus visemes** (`viseme_sil`, `viseme_PP`, `viseme_FF`, `viseme_TH`, `viseme_DD`, `viseme_kk`, `viseme_CH`, `viseme_SS`, `viseme_nn`, `viseme_RR`, `viseme_aa`, `viseme_E`, `viseme_I`, `viseme_O`, `viseme_U`)

Missing bones or shapes are skipped rather than breaking the view. MPFB, Avaturn, Character Creator (with the ARKit/viseme profile) and Blender + Faceit exports meet these requirements. Check each tool's terms of use before shipping a model.

To use another model, either replace `frontend/public/models/elderdoc-assistant.glb` or set this in `frontend/.env`:

```bash
REACT_APP_AVATAR_MODEL_URL=/models/your-avatar.glb
```

Material tuning in `src/components/digital_human/AvatarModel.jsx` uses the MPFB material names (`body`, `clinical_outfit`, `high-poly` eyes, `ponytail`, `teeth`). Any other material keeps its original settings.

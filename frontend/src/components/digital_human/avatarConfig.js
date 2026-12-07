/**
 * ElderDocAI 3D assistant configuration.
 *
 * The default model is built by frontend/avatar-pipeline from a CC0 MPFB
 * (MakeHuman) avatar. Any GLB with a Mixamo-compatible rig, ARKit
 * blendshapes and Oculus visemes can be swapped in through
 * REACT_APP_AVATAR_MODEL_URL (see frontend/avatar-pipeline/README.md).
 */
export const AVATAR_MODEL_URL =
  process.env.REACT_APP_AVATAR_MODEL_URL ||
  `${process.env.PUBLIC_URL || ""}/models/elderdoc-assistant.glb`;

/** Head-and-shoulders framing, in metres (model is ~1.77 m tall, faces +Z). */
export const FRAMING = {
  centerY: 1.49, // vertical centre of the shot
  height: 0.75, // minimum visible height (leaves headroom for the status pill)
  width: 0.56, // minimum visible width
  distance: 2.1, // camera distance (long lens = flattering portrait)
  cameraLift: 0.06, // camera slightly above the frame centre
};

export function isWebGL2Available() {
  try {
    const canvas = document.createElement("canvas");
    return !!(window.WebGL2RenderingContext && canvas.getContext("webgl2"));
  } catch (err) {
    return false;
  }
}

export function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

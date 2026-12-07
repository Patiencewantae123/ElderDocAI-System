import * as THREE from "three";
import { VISEMES } from "./lipSync";

/**
 * Procedural animation for a humanoid GLB with a Mixamo-compatible rig,
 * ARKit blendshapes and Oculus visemes (e.g. MPFB, Ready Player Me,
 * Avaturn exports). Missing bones or morph targets are skipped.
 *
 * Handles: relaxed arm pose, breathing, idle head and body motion,
 * eye saccades with head-motion compensation, blinking, state expressions
 * (idle / attentive / listening / thinking / speaking), short gestures
 * (nod, brow raise, smile), and viseme lip-sync.
 *
 * Conventions (world space, avatar faces +Z):
 *   pitch > 0 = chin down, yaw > 0 = turn to the avatar's left
 *   (viewer's right), roll > 0 = tilt toward the viewer's left.
 */

const PRESETS = {
  idle: {
    smile: 0.46, cheekSquint: 0.2, eyeSquint: 0.14, browInnerUp: 0.08, browOuterUp: 0.05,
    browDownLeft: 0, mouthPress: 0, mouthSide: 0,
    pitch: 0, yaw: 0, roll: 0, motion: 1, gazeYaw: 0, gazePitch: 0, lookAway: 0.14,
    blinkMin: 2.2, blinkMax: 5.5,
  },
  attentive: {
    smile: 0.54, cheekSquint: 0.22, eyeSquint: 0.12, browInnerUp: 0.14, browOuterUp: 0.12,
    browDownLeft: 0, mouthPress: 0, mouthSide: 0,
    pitch: 0.02, yaw: 0, roll: -0.035, motion: 0.75, gazeYaw: 0, gazePitch: 0, lookAway: 0.04,
    blinkMin: 2.5, blinkMax: 5,
  },
  listening: {
    smile: 0.4, cheekSquint: 0.16, eyeSquint: 0.08, browInnerUp: 0.22, browOuterUp: 0.1,
    browDownLeft: 0, mouthPress: 0.04, mouthSide: 0,
    pitch: 0.035, yaw: 0.015, roll: -0.06, motion: 0.65, gazeYaw: 0, gazePitch: 0, lookAway: 0.03,
    blinkMin: 2.5, blinkMax: 5,
  },
  thinking: {
    smile: 0.18, cheekSquint: 0.06, eyeSquint: 0.14, browInnerUp: 0.3, browOuterUp: 0.06,
    browDownLeft: 0.12, mouthPress: 0.2, mouthSide: 0.12,
    pitch: -0.04, yaw: -0.06, roll: 0.065, motion: 0.55, gazeYaw: -0.32, gazePitch: 0.3, lookAway: 0,
    blinkMin: 3, blinkMax: 6,
  },
  speaking: {
    smile: 0.36, cheekSquint: 0.14, eyeSquint: 0.1, browInnerUp: 0.08, browOuterUp: 0.06,
    browDownLeft: 0, mouthPress: 0, mouthSide: 0,
    pitch: 0, yaw: 0, roll: 0, motion: 1.5, gazeYaw: 0, gazePitch: 0, lookAway: 0.09,
    blinkMin: 1.8, blinkMax: 4.2,
  },
};
const PRESET_KEYS = Object.keys(PRESETS.idle);
const BLEND_KEYS = PRESET_KEYS.filter((k) => k !== "blinkMin" && k !== "blinkMax");

// Morph-target units per radian of eye rotation (ARKit eyeLook = 1 is ~30°).
const EYE_UNITS_PER_RAD = 1.9;
// The MPFB visemes are full-strength shapes; conversational speech uses ~60%.
const VISEME_GAIN = 0.62;

// ------------------------------------------------------------ noise
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise1(x) {
  const i = Math.floor(x);
  const f = x - i;
  const g0 = hash(i) * 2 - 1;
  const g1 = hash(i + 1) * 2 - 1;
  const u = f * f * (3 - 2 * f);
  return (g0 * f * (1 - u) + g1 * (f - 1) * u) * 2.2;
}
const fbm = (x) => 0.7 * noise1(x) + 0.3 * noise1(x * 2.17 + 19.3);
const clamp = THREE.MathUtils.clamp;
const damp = THREE.MathUtils.damp;

// ------------------------------------------------------------ bones
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _e = new THREE.Euler();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

/** Applies small world-space rotations on top of a bone's rest pose. */
class BoneDriver {
  constructor(bone) {
    this.bone = bone;
    this.rest = bone.quaternion.clone();
    this.parent = new THREE.Quaternion();
    if (bone.parent) bone.parent.getWorldQuaternion(this.parent);
    this.parentInv = this.parent.clone().invert();
  }

  apply(pitch, yaw, roll) {
    _e.set(pitch, yaw, roll, "YXZ");
    _q.setFromEuler(_e);
    _q2.copy(this.parentInv).multiply(_q).multiply(this.parent).multiply(this.rest);
    this.bone.quaternion.copy(_q2);
  }
}

/** Rotates `bone` so the direction to `child` points along `dir` (world). */
function aimBone(bone, child, dir) {
  if (!bone || !child) return;
  bone.updateWorldMatrix(true, true);
  bone.getWorldPosition(_a);
  child.getWorldPosition(_b);
  const current = _b.sub(_a).normalize();
  const delta = new THREE.Quaternion().setFromUnitVectors(current, dir.clone().normalize());
  const boneWorld = bone.getWorldQuaternion(new THREE.Quaternion());
  const parentWorld = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(parentWorld.invert().multiply(delta.multiply(boneWorld)));
  bone.updateWorldMatrix(false, true);
}

export class AvatarAnimator {
  /**
   * @param {THREE.Object3D} root  the (cloned) avatar scene
   * @param {{reducedMotion?: boolean}} options
   */
  constructor(root, { reducedMotion = false } = {}) {
    this.root = root;
    this.motionScale = reducedMotion ? 0.35 : 1;
    this.bones = {};
    root.traverse((o) => {
      if (o.isBone) this.bones[o.name.replace(/^mixamorig:?/, "")] = o;
    });

    this.relaxPose();
    root.updateMatrixWorld(true);

    const drive = (name) => (this.bones[name] ? new BoneDriver(this.bones[name]) : null);
    this.d = {
      spine: drive("Spine"),
      spine1: drive("Spine1"),
      spine2: drive("Spine2"),
      neck: drive("Neck"),
      head: drive("Head"),
      lShoulder: drive("LeftShoulder"),
      rShoulder: drive("RightShoulder"),
      pony1: drive("Ponytail1"),
      pony2: drive("Ponytail2"),
    };

    // morph name -> [{influences, index}]
    this.morphs = new Map();
    root.traverse((o) => {
      if (!o.morphTargetDictionary || !o.morphTargetInfluences) return;
      for (const [name, index] of Object.entries(o.morphTargetDictionary)) {
        if (!this.morphs.has(name)) this.morphs.set(name, []);
        this.morphs.get(name).push({ influences: o.morphTargetInfluences, index });
      }
    });
    this.values = {};
    for (const name of this.morphs.keys()) this.values[name] = 0;
    this.hasVisemes = this.morphs.has("viseme_aa");

    // state
    this.state = "idle";
    this.p = { ...PRESETS.idle };
    this.visemeTarget = new Float32Array(VISEMES.length);
    this.viseme = new Float32Array(VISEMES.length);
    this.speechEnergy = 0;
    this.gaze = new THREE.Vector2();
    this.gazeTarget = new THREE.Vector2();
    this.nextSaccade = 0.6;
    this.blinkT = -1;
    this.nextBlink = 1.2;
    this.doubleBlink = false;
    this.breath = 0;
    this.gestures = [];
    this.lagYaw = 0;
    this.lagPitch = 0;
  }

  /** Brings the arms down from the A/T bind pose to a relaxed stance. */
  relaxPose() {
    const b = this.bones;
    this.root.updateMatrixWorld(true);
    const upper = (x) => new THREE.Vector3(x * 0.2, -1, 0.04);
    const fore = (x) => new THREE.Vector3(x * 0.1, -0.8, 0.45);
    aimBone(b.LeftArm, b.LeftForeArm, upper(1));
    aimBone(b.RightArm, b.RightForeArm, upper(-1));
    aimBone(b.LeftForeArm, b.LeftHand, fore(1));
    aimBone(b.RightForeArm, b.RightHand, fore(-1));
    const hand = (side) => {
      const fa = b[`${side}ForeArm`];
      const h = b[`${side}Hand`];
      const tip = b[`${side}HandMiddle1`];
      if (!fa || !h || !tip) return;
      h.getWorldPosition(_a);
      fa.getWorldPosition(_b);
      const dir = _a.clone().sub(_b).normalize();
      dir.y -= 0.25;
      aimBone(h, tip, dir);
    };
    hand("Left");
    hand("Right");
  }

  setState(state) {
    if (!PRESETS[state] || state === this.state) return;
    const prev = this.state;
    this.state = state;
    if (state === "thinking") {
      this.gesture("nod", 0.06, 0.6);
      this.gesture("brow", 0.35, 0.9);
    } else if (state === "listening") {
      this.gesture("brow", 0.25, 0.8);
    } else if (state === "speaking") {
      this.gesture("brow", 0.22, 0.7);
    } else if (state === "attentive" && prev === "idle") {
      this.gesture("smile", 0.12, 1.2);
    }
    this.nextSaccade = Math.min(this.nextSaccade, 0.15);
  }

  /** Short one-shot gestures: "nod", "brow", "smile". */
  gesture(type, amplitude, duration) {
    this.gestures.push({ type, amp: amplitude * (this.motionScale < 1 ? 0.6 : 1), dur: duration, t: 0 });
  }

  /** Acknowledges a new answer: soft nod and smile. */
  react() {
    this.gesture("nod", 0.045, 0.7);
    this.gesture("smile", 0.14, 1.6);
  }

  update(dt, elapsed, speech) {
    const preset = PRESETS[this.state];
    const p = this.p;
    for (const k of BLEND_KEYS) p[k] = damp(p[k], preset[k], 3.2, dt);
    const ms = this.motionScale;

    // ---- gestures
    let gNod = 0;
    let gBrow = 0;
    let gSmile = 0;
    this.gestures = this.gestures.filter((g) => {
      g.t += dt;
      const x = g.t / g.dur;
      if (x >= 1) return false;
      const env = Math.sin(Math.PI * x) ** 2;
      if (g.type === "nod") gNod += g.amp * Math.sin(Math.PI * x * 2) * (1 - x) + g.amp * env * 0.5;
      else if (g.type === "brow") gBrow += g.amp * env;
      else if (g.type === "smile") gSmile += g.amp * env;
      return true;
    });

    // ---- speech
    let energy = 0;
    if (speech && this.hasVisemes) energy = speech.sample(this.visemeTarget);
    else this.visemeTarget.fill(0);
    let mouth = 0;
    for (let i = 0; i < VISEMES.length; i++) {
      const target = this.visemeTarget[i];
      const lambda = target > this.viseme[i] ? 30 : 18;
      this.viseme[i] = damp(this.viseme[i], target, lambda, dt);
      mouth = Math.max(mouth, this.viseme[i]);
    }
    this.speechEnergy = damp(this.speechEnergy, energy, 8, dt);
    const talking = this.state === "speaking" ? 1 : 0;

    // ---- breathing
    const breathHz = this.state === "speaking" ? 0.3 : 0.23;
    this.breath += dt * breathHz * Math.PI * 2;
    const br = Math.sin(this.breath);

    // ---- head and body
    const m = p.motion * ms;
    let yaw = p.yaw + m * 0.05 * fbm(elapsed * 0.21 + 3.1);
    let pitch = p.pitch + m * 0.03 * fbm(elapsed * 0.27 + 9.7) + gNod;
    let roll = p.roll + m * 0.025 * fbm(elapsed * 0.17 + 21.3);
    if (talking) {
      pitch += ms * 0.03 * this.speechEnergy * (0.6 + 0.4 * Math.sin(elapsed * 5.1));
      yaw += ms * 0.018 * fbm(elapsed * 0.9 + 40);
    }
    if (this.state === "listening") {
      pitch += ms * 0.022 * Math.max(0, Math.sin(elapsed * 2.2)) ** 6;
    }
    pitch -= 0.004 * br;

    const { d } = this;
    d.neck && d.neck.apply(pitch * 0.4, yaw * 0.4, roll * 0.4);
    d.head && d.head.apply(pitch * 0.6, yaw * 0.6, roll * 0.6);
    d.spine2 && d.spine2.apply(-0.011 * br * ms, 0.012 * m * fbm(elapsed * 0.13 + 7), 0.008 * m * fbm(elapsed * 0.11 + 5));
    d.spine1 && d.spine1.apply(-0.006 * br * ms, 0.006 * m * fbm(elapsed * 0.1 + 2), 0);
    d.spine && d.spine.apply(0, 0.006 * m * fbm(elapsed * 0.07 + 11), 0.004 * m * fbm(elapsed * 0.09 + 13));
    d.lShoulder && d.lShoulder.apply(0, 0, 0.012 * br * ms);
    d.rShoulder && d.rShoulder.apply(0, 0, -0.012 * br * ms);

    // ponytail follows head motion with lag
    this.lagYaw = damp(this.lagYaw, yaw, 3, dt);
    this.lagPitch = damp(this.lagPitch, pitch, 3, dt);
    const swayYaw = (yaw - this.lagYaw) * 1.6;
    const swayPitch = (pitch - this.lagPitch) * 1.2;
    d.pony1 && d.pony1.apply(swayPitch * 0.5, 0, -swayYaw * 0.6 + 0.01 * fbm(elapsed * 0.5));
    d.pony2 && d.pony2.apply(swayPitch * 0.4, 0, -swayYaw * 0.4);

    // ---- eyes: saccades + vestibulo-ocular compensation
    this.nextSaccade -= dt;
    if (this.nextSaccade <= 0) {
      const away = Math.random() < p.lookAway;
      const spread = away ? 0.34 : 0.06;
      this.gazeTarget.set(
        p.gazeYaw + (Math.random() * 2 - 1) * spread,
        p.gazePitch + (Math.random() * 2 - 1) * spread * 0.55
      );
      this.nextSaccade = away ? 0.5 + Math.random() * 0.8 : 0.45 + Math.random() * 2.2;
      if (away && Math.random() < 0.4) this.startBlink();
    }
    this.gaze.x = damp(this.gaze.x, this.gazeTarget.x, 22, dt);
    this.gaze.y = damp(this.gaze.y, this.gazeTarget.y, 22, dt);
    const eyeYaw = clamp(this.gaze.x - yaw * EYE_UNITS_PER_RAD * 0.85, -1, 1);
    const eyePitch = clamp(this.gaze.y + pitch * EYE_UNITS_PER_RAD * 0.85, -1, 1);

    // ---- blinking
    this.nextBlink -= dt;
    if (this.nextBlink <= 0 && this.blinkT < 0) this.startBlink();
    let blink = 0;
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      const t = this.blinkT;
      if (t < 0.07) blink = t / 0.07;
      else if (t < 0.1) blink = 1;
      else if (t < 0.24) blink = 1 - (t - 0.1) / 0.14;
      else {
        this.blinkT = -1;
        if (this.doubleBlink) {
          this.doubleBlink = false;
          this.nextBlink = 0.12;
        } else {
          this.nextBlink = preset.blinkMin + Math.random() * (preset.blinkMax - preset.blinkMin);
        }
      }
      blink = blink * blink * (3 - 2 * blink);
    }

    // ---- face
    const v = this.values;
    for (const k in v) v[k] = 0;
    const micro = 0.025 * fbm(elapsed * 0.6 + 70);
    const smile = clamp((p.smile + gSmile + micro) * (1 - 0.45 * mouth), 0, 1);
    v.mouthSmileLeft = smile;
    v.mouthSmileRight = smile * 0.94;
    v.mouthDimpleLeft = smile * 0.25;
    v.mouthDimpleRight = smile * 0.25;
    v.cheekSquintLeft = p.cheekSquint + gSmile * 0.4;
    v.cheekSquintRight = p.cheekSquint + gSmile * 0.4;
    v.eyeSquintLeft = p.eyeSquint + gSmile * 0.3;
    v.eyeSquintRight = p.eyeSquint + gSmile * 0.3;
    const emphasis = talking * 0.16 * this.speechEnergy * (0.5 + 0.5 * Math.sin(elapsed * 2.7));
    v.browInnerUp = clamp(p.browInnerUp + gBrow + emphasis + 0.03 * fbm(elapsed * 0.4 + 90), 0, 1);
    v.browOuterUpLeft = clamp(p.browOuterUp + gBrow * 0.7 + emphasis * 0.6, 0, 1);
    v.browOuterUpRight = clamp(p.browOuterUp + gBrow * 0.7 + emphasis * 0.6, 0, 1);
    v.browDownLeft = p.browDownLeft;
    v.mouthPressLeft = p.mouthPress;
    v.mouthPressRight = p.mouthPress;
    v.mouthLeft = p.mouthSide;

    v.eyeLookOutLeft = Math.max(0, eyeYaw);
    v.eyeLookInRight = Math.max(0, eyeYaw);
    v.eyeLookInLeft = Math.max(0, -eyeYaw);
    v.eyeLookOutRight = Math.max(0, -eyeYaw);
    v.eyeLookUpLeft = Math.max(0, eyePitch);
    v.eyeLookUpRight = Math.max(0, eyePitch);
    v.eyeLookDownLeft = Math.max(0, -eyePitch);
    v.eyeLookDownRight = Math.max(0, -eyePitch);
    const lid = Math.max(0, -eyePitch) * 0.25;
    v.eyeBlinkLeft = clamp(blink + lid, 0, 1);
    v.eyeBlinkRight = clamp(blink + lid, 0, 1);

    for (let i = 0; i < VISEMES.length; i++) v[VISEMES[i]] = this.viseme[i] * VISEME_GAIN;
    v.jawOpen = (this.viseme[10] + this.viseme[13] * 0.7 + this.viseme[11] * 0.4) * 0.08;

    for (const [name, targets] of this.morphs) {
      const value = v[name] || 0;
      for (let i = 0; i < targets.length; i++) targets[i].influences[targets[i].index] = value;
    }
  }

  startBlink() {
    if (this.blinkT >= 0) return;
    this.blinkT = 0;
    this.doubleBlink = Math.random() < 0.15;
  }
}

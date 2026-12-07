import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { AvatarAnimator } from "./animation/AvatarAnimator";

const extendLoader = (loader) => loader.setMeshoptDecoder(MeshoptDecoder);

/** Upgrades the source materials for close-up realism. Returns created materials. */
function prepareMaterials(root) {
  const created = [];
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    // Bounds come from the bind pose; the head-and-shoulders camera never
    // leaves the body, so culling only risks popping.
    obj.frustumCulled = false;
    const src = obj.material;
    const name = src.name || "";
    // Thin strands (brows, lashes) would only add shadow noise.
    const solid = name.includes("body") || name.includes("clinical_outfit") || name.includes("ponytail");
    obj.castShadow = solid;
    obj.receiveShadow = !name.includes("eyebrows") && !name.includes("eyelashes");
    let mat;
    if (name.includes("body")) {
      // skin: soft sheen reads as natural micro-surface (peach fuzz)
      mat = new THREE.MeshPhysicalMaterial({
        name,
        map: src.map,
        roughness: 0.56,
        metalness: 0,
        sheen: 0.35,
        sheenRoughness: 0.5,
        sheenColor: new THREE.Color("#ffd6c8"),
        specularIntensity: 0.55,
        envMapIntensity: 0.85,
        side: src.side,
      });
    } else if (name.includes("clinical_outfit")) {
      // cotton coat: sheen gives the soft fabric falloff
      mat = new THREE.MeshPhysicalMaterial({
        name,
        map: src.map,
        normalMap: src.normalMap,
        normalScale: src.normalScale ? src.normalScale.clone() : new THREE.Vector2(1, 1),
        roughness: 0.84,
        metalness: 0,
        sheen: 0.55,
        sheenRoughness: 0.75,
        sheenColor: new THREE.Color("#ffffff"),
        envMapIntensity: 0.9,
        side: src.side,
      });
    } else {
      mat = src.clone();
      if (name.includes("high-poly")) {
        // eyes: glossy so they pick up catch-lights
        mat.roughness = 0.08;
        mat.envMapIntensity = 1.6;
      } else if (name.includes("ponytail")) {
        mat.roughness = 0.55;
        mat.envMapIntensity = 0.7;
        mat.alphaToCoverage = true;
      } else if (name.includes("teeth")) {
        // natural enamel tone instead of bright white
        mat.roughness = 0.35;
        mat.color.setRGB(0.82, 0.78, 0.72);
        mat.envMapIntensity = 0.5;
      } else if (name.includes("tongue")) {
        mat.roughness = 0.45;
      }
    }
    obj.material = mat;
    created.push(mat);
  });
  return created;
}

/**
 * The animated assistant. Suspends while the GLB loads.
 * @param {{ state: string, speech: object, reactionKey: number,
 *           reducedMotion: boolean, url: string, onProgress?: Function,
 *           onLoaded?: Function }} props
 */
export default function AvatarModel({ url, state, speech, reactionKey, reducedMotion, onProgress, onLoaded }) {
  const gltf = useLoader(GLTFLoader, url, extendLoader, onProgress);
  const scene = useMemo(() => cloneSkinned(gltf.scene), [gltf.scene]);
  const animatorRef = useRef(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useLayoutEffect(() => {
    const materials = prepareMaterials(scene);
    animatorRef.current = new AvatarAnimator(scene, { reducedMotion });
    animatorRef.current.setState(stateRef.current);
    return () => {
      animatorRef.current = null;
      materials.forEach((m) => m.dispose());
    };
  }, [scene, reducedMotion]);

  useEffect(() => {
    if (onLoaded) onLoaded();
  }, [scene, onLoaded]);

  useEffect(() => {
    if (animatorRef.current) animatorRef.current.setState(state);
  }, [state]);

  const firstReaction = useRef(true);
  useEffect(() => {
    if (firstReaction.current) {
      firstReaction.current = false;
      return;
    }
    if (animatorRef.current) animatorRef.current.react();
  }, [reactionKey]);

  useFrame((frame, delta) => {
    const animator = animatorRef.current;
    if (animator) animator.update(Math.min(delta, 0.1), frame.clock.elapsedTime, speech);
  });

  return <primitive object={scene} dispose={null} />;
}

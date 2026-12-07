import React, { Suspense, useLayoutEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { Canvas, useLoader, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import AvatarModel from "./AvatarModel";
import { AVATAR_MODEL_URL, FRAMING } from "./avatarConfig";

/** Drops a failed or stale model download so the next mount fetches again. */
export function clearAvatarCache() {
  useLoader.clear(GLTFLoader, AVATAR_MODEL_URL);
}

/** Keeps a head-and-shoulders shot for any container aspect ratio. */
function CameraRig() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    const aspect = Math.max(0.3, size.width / Math.max(1, size.height));
    const halfH = Math.max(FRAMING.height / 2, FRAMING.width / 2 / aspect);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfH / FRAMING.distance));
    camera.near = 0.1;
    camera.far = 20;
    camera.position.set(0, FRAMING.centerY + FRAMING.cameraLift, FRAMING.distance);
    camera.lookAt(0, FRAMING.centerY, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

/** Key light with a tight soft-shadow frustum around the head and shoulders. */
function KeyLight() {
  const target = useMemo(() => new THREE.Object3D(), []);
  return (
    <>
      <primitive object={target} position={[0, FRAMING.centerY + 0.05, 0.05]} />
      <directionalLight
        position={[1.3, 2.75, 2.6]}
        target={target}
        intensity={1.9}
        color="#fff7f0"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.012}
        shadow-radius={4}
        shadow-camera-left={-0.45}
        shadow-camera-right={0.45}
        shadow-camera-top={0.45}
        shadow-camera-bottom={-0.45}
        shadow-camera-near={0.5}
        shadow-camera-far={6}
      />
    </>
  );
}

/** Soft clinical studio: warm key, cool fill, cyan rims, IBL for skin and eyes. */
function StudioLighting() {
  return (
    <>
      <hemisphereLight args={["#f5fbff", "#cbd8e6", 0.45]} />
      <KeyLight />
      <directionalLight position={[-2.2, 1.9, 1.6]} intensity={0.6} color="#dbeafe" />
      <directionalLight position={[-0.9, 2.3, -2.2]} intensity={1.7} color="#bdefff" />
      <directionalLight position={[1.1, 2.1, -2.0]} intensity={1.1} color="#e0f2fe" />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.4} color="#ffffff" position={[0, 4, 3]} scale={[6, 2.5, 1]} />
        <Lightformer form="ring" intensity={2.2} color="#ffffff" position={[0.35, 1.9, 3.2]} scale={0.7} />
        <Lightformer form="rect" intensity={0.9} color="#d6f1ff" position={[-3.5, 1.8, 0.8]} scale={[3, 2, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#e8f8ff" position={[3.5, 1.8, -0.6]} scale={[3, 2, 1]} />
        <Lightformer form="rect" intensity={0.7} color="#a5e9ff" position={[0, 1.6, -3.5]} scale={[5, 2.5, 1]} />
        <Lightformer form="rect" intensity={0.35} color="#e2e8f0" position={[0, -2.5, 1]} scale={[6, 3, 1]} />
      </Environment>
    </>
  );
}

/**
 * WebGL stage for the assistant (code-split; loaded on demand).
 * @param {{ state: string, speech: object, reactionKey: number,
 *           reducedMotion: boolean, active: boolean,
 *           onProgress: Function, onLoaded: Function }} props
 */
export default function AvatarStage({ state, speech, reactionKey, reducedMotion, active, onProgress, onLoaded }) {
  const maxDpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const [dpr, setDpr] = useState(maxDpr);

  return (
    <Canvas
      className="avatar-canvas"
      style={{ position: "absolute", inset: 0 }}
      aria-hidden="true"
      dpr={dpr}
      shadows="soft"
      frameloop={active ? "always" : "never"}
      camera={{ fov: 20, position: [0, FRAMING.centerY, FRAMING.distance] }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
        toneMapping: THREE.NeutralToneMapping,
        toneMappingExposure: 1.05,
      }}
    >
      <PerformanceMonitor
        onDecline={() => setDpr(1)}
        onIncline={() => setDpr(maxDpr)}
        flipflops={3}
        onFallback={() => setDpr(1)}
      />
      <CameraRig />
      <StudioLighting />
      <Suspense fallback={null}>
        <AvatarModel
          url={AVATAR_MODEL_URL}
          state={state}
          speech={speech}
          reactionKey={reactionKey}
          reducedMotion={reducedMotion}
          onProgress={onProgress}
          onLoaded={onLoaded}
        />
      </Suspense>
    </Canvas>
  );
}

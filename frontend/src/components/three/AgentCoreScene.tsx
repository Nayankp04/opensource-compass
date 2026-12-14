import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export interface AgentCoreMotionState {
  assemble: number;
  branchProgress: number;
  scrollOrbit: number;
}

interface AgentCoreSceneProps {
  motionRef: React.MutableRefObject<AgentCoreMotionState>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  compact?: boolean;
  reducedMotion?: boolean;
}

function createPartialCurve(points: THREE.Vector3[], t: number): THREE.CatmullRomCurve3 {
  const clamped = Math.max(0.02, Math.min(1, t));
  const fullCurve = new THREE.CatmullRomCurve3(points);
  const sampleCount = Math.max(4, Math.round(clamped * 28));
  const sampled: THREE.Vector3[] = [];
  for (let i = 0; i <= sampleCount; i += 1) {
    sampled.push(fullCurve.getPointAt((i / sampleCount) * clamped));
  }
  return new THREE.CatmullRomCurve3(sampled);
}

function AmbientGitLayer({
  motionRef,
  pointerRef,
  compact = false,
  reducedMotion = false,
}: AgentCoreSceneProps) {
  const groupRef = useRef<THREE.Group>(null);
  const branchMeshRef = useRef<THREE.Mesh>(null);
  const issueNodeRef = useRef<THREE.Mesh>(null);
  const prNodeRef = useRef<THREE.Mesh>(null);
  const mergeNodeRef = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);
  const lastBranchProgress = useRef(-1);

  const { camera } = useThree();

  // Subtle warm amber motes drifting gently around the laptop
  const particleGeo = useMemo(() => {
    const count = compact ? 22 : 42;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = 0.2 + Math.random() * 1.45;
      positions[i * 3 + 1] = -0.75 + Math.random() * 1.75;
      positions[i * 3 + 2] = -0.35 + Math.random() * 0.85;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [compact]);

  useEffect(() => {
    return () => {
      particleGeo.dispose();
    };
  }, [particleGeo]);

  // Architectural git graph curving cleanly along the lower-right perimeter
  const trunkGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.35, -1.16, 0.2),
      new THREE.Vector3(-0.25, -1.24, 0.55),
      new THREE.Vector3(0.85, -1.04, 0.65),
      new THREE.Vector3(1.62, -0.42, 0.25),
    ]);
    return new THREE.TubeGeometry(curve, compact ? 24 : 44, 0.013, 8, false);
  }, [compact]);

  const branchPoints = useMemo(
    () => [
      new THREE.Vector3(-0.92, -1.2, 0.35),
      new THREE.Vector3(0.05, -1.02, 0.7),
      new THREE.Vector3(1.02, -0.74, 0.72),
      new THREE.Vector3(1.58, -0.02, 0.4),
    ],
    [],
  );

  useEffect(() => {
    return () => {
      trunkGeo.dispose();
    };
  }, [trunkGeo]);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const { assemble, branchProgress, scrollOrbit } = motionRef.current;

    if (groupRef.current) {
      const targetScale = 0.72 + 0.28 * assemble;
      groupRef.current.scale.setScalar(
        THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, 0.08),
      );

      const px = pointerRef.current.x;
      const py = pointerRef.current.y;
      const targetRotY = (reducedMotion ? 0 : px * 0.14) + scrollOrbit * 0.24;
      const targetRotX = reducedMotion ? 0 : -py * 0.09;

      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetRotY,
        0.07,
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        targetRotX,
        0.07,
      );
    }

    if (!reducedMotion && particlesRef.current) {
      particlesRef.current.rotation.y = Math.sin(t * 0.25) * 0.08;
    }

    const targetCamZ = compact ? 5.6 : 4.85 - scrollOrbit * 0.32;
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, 0.05);
    camera.lookAt(0, 0.05, 0);

    // Dynamic branch growth from Issue -> PR -> Merged on scroll
    const clampedBranch = Math.max(0.08, Math.min(1, branchProgress));
    if (
      branchMeshRef.current &&
      Math.abs(clampedBranch - lastBranchProgress.current) > 0.015
    ) {
      lastBranchProgress.current = clampedBranch;
      const partial = createPartialCurve(branchPoints, clampedBranch);
      const nextGeo = new THREE.TubeGeometry(partial, compact ? 24 : 44, 0.018, 8, false);
      branchMeshRef.current.geometry.dispose();
      branchMeshRef.current.geometry = nextGeo;
    }

    if (issueNodeRef.current) {
      const s = 0.75 + Math.min(1, clampedBranch * 3) * 0.32;
      issueNodeRef.current.scale.setScalar(s);
    }
    if (prNodeRef.current) {
      const s = 0.45 + Math.max(0, Math.min(1, (clampedBranch - 0.32) * 2.5)) * 0.65;
      prNodeRef.current.scale.setScalar(s);
    }
    if (mergeNodeRef.current) {
      const s = 0.4 + Math.max(0, Math.min(1, (clampedBranch - 0.72) * 3.5)) * 0.75;
      mergeNodeRef.current.scale.setScalar(s);
    }
  });

  return (
    <group ref={groupRef}>
      {/* Soft amber particles drifting subtly from laptop */}
      <points ref={particlesRef} geometry={particleGeo}>
        <pointsMaterial
          color="#FFB347"
          size={0.032}
          transparent
          opacity={0.62}
          sizeAttenuation
        />
      </points>

      {/* Subtle 3D Git Graph (Issue -> PR -> Merged) along base perimeter */}
      <group>
        <mesh geometry={trunkGeo}>
          <meshStandardMaterial
            color="#D9BC85"
            emissive="#D9BC85"
            emissiveIntensity={0.55}
            roughness={0.3}
            metalness={0.5}
          />
        </mesh>

        <mesh ref={branchMeshRef}>
          <tubeGeometry
            args={[
              new THREE.CatmullRomCurve3(branchPoints.slice(0, 2)),
              compact ? 22 : 42,
              0.018,
              8,
              false,
            ]}
          />
          <meshStandardMaterial
            color="#FFB347"
            emissive="#F07D24"
            emissiveIntensity={1.9}
            toneMapped={false}
          />
        </mesh>

        {/* Node 1: Issue */}
        <mesh ref={issueNodeRef} position={[-0.92, -1.2, 0.35]}>
          <sphereGeometry args={[0.062, 18, 18]} />
          <meshStandardMaterial color="#FFB347" emissive="#F07D24" emissiveIntensity={2.0} toneMapped={false} />
        </mesh>

        {/* Node 2: Pull Request */}
        <mesh ref={prNodeRef} position={[0.48, -0.9, 0.7]}>
          <sphereGeometry args={[0.066, 18, 18]} />
          <meshStandardMaterial color="#7DD3FC" emissive="#38BDF8" emissiveIntensity={2.0} toneMapped={false} />
        </mesh>

        {/* Node 3: Merged */}
        <mesh ref={mergeNodeRef} position={[1.58, -0.02, 0.4]}>
          <sphereGeometry args={[0.074, 18, 18]} />
          <meshStandardMaterial color="#FFE3A8" emissive="#FFB347" emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

export default function AgentCoreScene({
  motionRef,
  pointerRef,
  compact = false,
  reducedMotion = false,
}: AgentCoreSceneProps) {
  return (
    <Canvas
      dpr={compact ? [1, 1.4] : [1, 1.85]}
      camera={{ position: [0, 0.05, compact ? 5.6 : 4.85], fov: 39 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
      }}
      style={{ background: 'transparent' }}
    >
      <ambientLight intensity={0.6} color="#D9BC85" />
      <pointLight position={[2.4, 0.8, 2.2]} intensity={14} distance={9} color="#FFB347" />
      <pointLight position={[-2.4, 1.2, 1.4]} intensity={10} distance={8} color="#38BDF8" />

      <AmbientGitLayer
        motionRef={motionRef}
        pointerRef={pointerRef}
        compact={compact}
        reducedMotion={reducedMotion}
      />
    </Canvas>
  );
}

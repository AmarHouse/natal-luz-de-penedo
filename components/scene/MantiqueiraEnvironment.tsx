/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GRID_SIZE } from '../../constants';
import { TimeOfDay } from '../../types';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface MantiqueiraEnvironmentProps {
  timeOfDay: TimeOfDay;
  paradeActive: boolean;
  showtime?: boolean;
  isSoftwareGl: boolean;
}

const Fireflies = ({ count = 90, active, showtime = false }: { count?: number; active: boolean; showtime?: boolean }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    return Array.from({ length: count }).map((_, i) => ({
      x: Math.sin(i * 19.3) * (GRID_SIZE * 0.85),
      y: 0.15 + ((i * 7.13) % 1.8),
      z: Math.cos(i * 23.7) * (GRID_SIZE * 0.85),
      speed: 0.6 + (i % 5) * 0.25,
      phase: i * 1.37,
    }));
  }, [count]);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    meshRef.current.visible = active;
    if (!active) return;

    const t = clock.elapsedTime * (showtime ? 1.35 : 1);
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.5 + s.phase);
      _dummy.position.set(
        s.x + Math.sin(t * s.speed + s.phase) * 0.7,
        s.y + Math.sin(t * s.speed * 1.4 + s.phase) * 0.28,
        s.z + Math.cos(t * s.speed * 0.9 + s.phase) * 0.7
      );
      _dummy.scale.setScalar((showtime ? 0.042 : 0.035) + pulse * (showtime ? 0.05 : 0.042));
      _dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, _dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color="#fde047" transparent opacity={0.9} />
    </instancedMesh>
  );
};

// Sweeping Festival Sky Searchlights during Santa's Parade & Showtime
const ParadeSearchlights = ({ active }: { active: boolean }) => {
  const beamsRef = useRef<THREE.Group>(null);
  const origins: [number, number, number, string][] = [
    [-5.8, -0.3, -5.6, '#fde047'],
    [5.8, -0.3, -5.6, '#38bdf8'],
    [-5.8, -0.3, 5.6, '#fb7185'],
    [5.8, -0.3, 5.6, '#34d399'],
    [0.0, -0.3, -6.8, '#fbbf24'],
    [0.0, -0.3, 6.8, '#a78bfa'],
  ];

  useFrame(({ clock }) => {
    if (!beamsRef.current || !active) return;
    const t = clock.elapsedTime;
    beamsRef.current.children.forEach((beam, i) => {
      beam.rotation.z = Math.sin(t * 1.45 + i * 1.15) * 0.36;
      beam.rotation.x = Math.cos(t * 1.1 + i * 0.95) * 0.32;
    });
  });

  if (!active) return null;

  return (
    <group ref={beamsRef} raycast={() => null}>
      {origins.map(([x, y, z, col], i) => (
        <group key={i} position={[x, y, z]}>
          <mesh position={[0, 7.0, 0]}>
            <coneGeometry args={[1.75, 14, 12, 1, true]} />
            <meshBasicMaterial
              color={col}
              transparent
              opacity={0.09}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// Zero-PBR-cost soft sweeping festival glow pools gliding over rooftops & plazas
const SWEEP_RIGS = [
  { speedX: 0.42, speedZ: 0.31, phase: 0, radiusX: 5.2, radiusZ: 4.8, color: '#fde68a' },
  { speedX: 0.36, speedZ: 0.47, phase: 2.35, radiusX: 5.0, radiusZ: 5.2, color: '#fed7aa' },
] as const;

const SweepingStageSpotlights = ({ active }: { active: boolean }) => {
  const poolRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    if (!active) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < SWEEP_RIGS.length; i++) {
      const rig = SWEEP_RIGS[i];
      const mesh = poolRefs.current[i];
      if (!mesh) continue;
      mesh.position.set(
        Math.sin(t * rig.speedX + rig.phase) * rig.radiusX,
        -0.23,
        Math.cos(t * rig.speedZ + rig.phase * 0.7) * rig.radiusZ
      );
    }
  });

  if (!active) return null;

  return (
    <group raycast={() => null}>
      {SWEEP_RIGS.map((rig, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            poolRefs.current[idx] = el;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, -0.23, 0]}
        >
          <circleGeometry args={[2.2, 16]} />
          <meshBasicMaterial
            color={rig.color}
            transparent
            opacity={0.075}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
};

// Instanced Mata Atlantica surrounding forest (Araucarias + Tropical Broadleaf trees)
const AtlanticForestPerimeter = ({ timeOfDay }: { timeOfDay: TimeOfDay }) => {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);
  const araucariaCrownRef = useRef<THREE.InstancedMesh>(null);

  const trees = useMemo(() => {
    const items: { x: number; y: number; z: number; scale: number; isAraucaria: boolean; tint: number }[] = [];
    const half = GRID_SIZE / 2;

    for (let i = 0; i < 165; i++) {
      const angle = (i / 165) * Math.PI * 2 + Math.sin(i * 3.1) * 0.08;
      const ring = half + 1.4 + ((i * 17.3) % 10.5);
      const x = Math.cos(angle) * ring * 1.12;
      const z = Math.sin(angle) * ring * 1.12;

      const distFromEdge = Math.max(0, ring - half - 1.2);
      const y = -0.35 + distFromEdge * 0.28;

      items.push({
        x,
        y,
        z,
        scale: 0.75 + ((i * 11.7) % 0.65),
        isAraucaria: i % 3 === 0,
        tint: ((i * 29) % 100) / 100,
      });
    }
    return items;
  }, []);

  const araucariaTrees = useMemo(() => trees.filter((t) => t.isAraucaria), [trees]);
  const broadleafTrees = useMemo(() => trees.filter((t) => !t.isAraucaria), [trees]);

  useEffect(() => {
    if (trunkRef.current) {
      trees.forEach((t, i) => {
        const trunkH = t.isAraucaria ? 1.55 * t.scale : 0.65 * t.scale;
        _dummy.position.set(t.x, t.y + trunkH / 2, t.z);
        _dummy.rotation.set(0, t.tint * Math.PI, 0);
        _dummy.scale.set(0.11 * t.scale, trunkH, 0.11 * t.scale);
        _dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      trunkRef.current.computeBoundingSphere();
    }

    if (crownRef.current) {
      broadleafTrees.forEach((t, i) => {
        _dummy.position.set(t.x, t.y + 0.95 * t.scale, t.z);
        _dummy.rotation.set(0, t.tint * Math.PI * 2, 0);
        _dummy.scale.set(0.65 * t.scale, 0.78 * t.scale, 0.65 * t.scale);
        _dummy.updateMatrix();
        crownRef.current!.setMatrixAt(i, _dummy.matrix);
        _color
          .set(timeOfDay === 'night' ? '#1c6b4f' : '#228b4f')
          .offsetHSL(t.tint * 0.04 - 0.02, 0, t.tint * 0.08 - 0.04);
        crownRef.current!.setColorAt(i, _color);
      });
      crownRef.current.instanceMatrix.needsUpdate = true;
      if (crownRef.current.instanceColor) crownRef.current.instanceColor.needsUpdate = true;
      crownRef.current.computeBoundingSphere();
    }

    if (araucariaCrownRef.current) {
      araucariaTrees.forEach((t, i) => {
        _dummy.position.set(t.x, t.y + 1.52 * t.scale, t.z);
        _dummy.rotation.set(0, t.tint * Math.PI, 0);
        _dummy.scale.set(0.88 * t.scale, 0.24 * t.scale, 0.88 * t.scale);
        _dummy.updateMatrix();
        araucariaCrownRef.current!.setMatrixAt(i, _dummy.matrix);
        _color.set(timeOfDay === 'night' ? '#165540' : '#166534').offsetHSL(0, 0, t.tint * 0.06);
        araucariaCrownRef.current!.setColorAt(i, _color);
      });
      araucariaCrownRef.current.instanceMatrix.needsUpdate = true;
      if (araucariaCrownRef.current.instanceColor) araucariaCrownRef.current.instanceColor.needsUpdate = true;
      araucariaCrownRef.current.computeBoundingSphere();
    }
  }, [trees, broadleafTrees, araucariaTrees, timeOfDay]);

  return (
    <group raycast={() => null}>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]}>
        <cylinderGeometry args={[0.8, 1.1, 1, 6]} />
        <meshStandardMaterial color="#4a3222" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={crownRef} args={[undefined, undefined, broadleafTrees.length]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial flatShading roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={araucariaCrownRef} args={[undefined, undefined, araucariaTrees.length]}>
        <cylinderGeometry args={[1, 0.35, 1, 7]} />
        <meshStandardMaterial flatShading roughness={0.85} />
      </instancedMesh>
    </group>
  );
};

const mountainConeGeo = new THREE.ConeGeometry(1, 1, 7);
const cloudSphereGeo = new THREE.SphereGeometry(1, 7, 7);
const valleyDayMat = new THREE.MeshStandardMaterial({ color: '#2d7a4f', roughness: 0.95 });
const valleyNightMat = new THREE.MeshStandardMaterial({ color: '#143a2e', roughness: 0.95 });
const hillDayMat = new THREE.MeshStandardMaterial({ color: '#206342', flatShading: true, roughness: 0.92 });
const hillNightMat = new THREE.MeshStandardMaterial({ color: '#11362f', flatShading: true, roughness: 0.92 });
const rockDayMat = new THREE.MeshStandardMaterial({ color: '#64748b', flatShading: true, roughness: 0.92 });
const rockNightMat = new THREE.MeshStandardMaterial({ color: '#394657', flatShading: true, roughness: 0.92 });
const cloudDayMat = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, flatShading: true });
const cloudNightMat = new THREE.MeshStandardMaterial({ color: '#334155', transparent: true, opacity: 0.17, flatShading: true });

// Serra da Mantiqueira mountain ridges & Agulhas Negras granite peaks
const MantiqueiraMountains = ({ timeOfDay }: { timeOfDay: TimeOfDay }) => {
  const mountains = useMemo(() => {
    const peaks: { x: number; z: number; r: number; h: number; rot: number; rocky: boolean }[] = [];
    const ringRadius = GRID_SIZE * 1.15;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const dist = ringRadius + (i % 3) * 3.5;
      peaks.push({
        x: Math.cos(a) * dist,
        z: Math.sin(a) * dist,
        r: 5.5 + (i % 4) * 1.8,
        h: 4.5 + ((i * 7) % 5) * 1.35,
        rot: i * 0.7,
        rocky: i % 4 === 1,
      });
    }
    return peaks;
  }, []);

  const isNight = timeOfDay === 'night';
  const hillMat = isNight ? hillNightMat : hillDayMat;
  const valleyMat = isNight ? valleyNightMat : valleyDayMat;
  const rockMat = isNight ? rockNightMat : rockDayMat;

  return (
    <group raycast={() => null}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.56, 0]} receiveShadow material={valleyMat}>
        <circleGeometry args={[GRID_SIZE * 2.5, 48]} />
      </mesh>

      {mountains.map((m, idx) => (
        <mesh
          key={idx}
          geometry={mountainConeGeo}
          material={m.rocky ? rockMat : hillMat}
          position={[m.x, -0.6 + m.h / 2, m.z]}
          rotation={[0, m.rot, 0]}
          scale={[m.r, m.h, m.r]}
        />
      ))}
    </group>
  );
};

// Twinkling stars in the Serra da Mantiqueira night sky
const StarField = ({ visible }: { visible: boolean }) => {
  const starGeo = useMemo(() => {
    const positions = new Float32Array(280 * 3);
    for (let i = 0; i < 280; i++) {
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const phi = 0.15 + ((i * 23.1) % 1.1);
      const r = 46;
      positions[i * 3] = r * Math.cos(theta) * Math.cos(phi);
      positions[i * 3 + 1] = 10 + r * Math.sin(phi);
      positions[i * 3 + 2] = r * Math.sin(theta) * Math.cos(phi);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, []);

  if (!visible) return null;

  return (
    <points geometry={starGeo} raycast={() => null}>
      <pointsMaterial color="#fef9c3" size={0.34} transparent opacity={0.9} sizeAttenuation />
    </points>
  );
};

const SkyCloud = ({
  position,
  scale,
  speed,
  night,
}: {
  position: [number, number, number];
  scale: number;
  speed: number;
  night: boolean;
}) => {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (!ref.current) return;
    ref.current.position.x += speed * delta;
    if (ref.current.position.x > GRID_SIZE * 1.4) {
      ref.current.position.x = -GRID_SIZE * 1.4;
    }
  });

  const cloudMat = night ? cloudNightMat : cloudDayMat;

  return (
    <group ref={ref} position={position} scale={scale} raycast={() => null}>
      <mesh geometry={cloudSphereGeo} material={cloudMat} scale={1.1} />
      <mesh geometry={cloudSphereGeo} material={cloudMat} position={[1.1, -0.1, 0.3]} scale={0.85} />
      <mesh geometry={cloudSphereGeo} material={cloudMat} position={[-1.0, -0.15, -0.2]} scale={0.8} />
    </group>
  );
};

export const MantiqueiraEnvironment: React.FC<MantiqueiraEnvironmentProps> = ({
  timeOfDay,
  paradeActive,
  showtime = false,
  isSoftwareGl,
}) => {
  const isNight = timeOfDay === 'night';

  return (
    <group raycast={() => null}>
      <MantiqueiraMountains timeOfDay={timeOfDay} />
      <AtlanticForestPerimeter timeOfDay={timeOfDay} />
      <StarField visible={isNight} />
      <Fireflies count={isSoftwareGl ? 32 : 55} active={isNight} showtime={showtime} />
      <ParadeSearchlights active={isNight && (paradeActive || showtime)} />
      <SweepingStageSpotlights active={isNight && (paradeActive || showtime) && !isSoftwareGl} />

      <SkyCloud position={[-12, 7.0, -9]} scale={1.3} speed={0.22} night={isNight} />
      <SkyCloud position={[7, 7.6, 10]} scale={1.5} speed={0.16} night={isNight} />
      <SkyCloud position={[14, 6.5, -4]} scale={1.1} speed={0.26} night={isNight} />
    </group>
  );
};

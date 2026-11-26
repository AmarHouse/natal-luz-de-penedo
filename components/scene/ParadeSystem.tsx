/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BuildingType, Grid, TimeOfDay } from '../../types';
import { computeParadeCurve, gridToWorld } from '../../utils/festivalLogic';

const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _look = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
const coneGeo = new THREE.ConeGeometry(1, 1, 6);
const sphereGeo = new THREE.SphereGeometry(1, 8, 8);

interface ParadeSystemProps {
  grid: Grid;
  paradeActive: boolean;
  timeOfDay: TimeOfDay;
  followParade: boolean;
  onParadePosition?: (x: number, y: number, z: number) => void;
  onParadeProgress?: (pct: number) => void;
  onParadeComplete?: () => void;
}

// Unit 1: Star Herald Float (Batedor Estrela Guia)
const StarHeraldUnit = ({ night }: { night: boolean }) => (
  <group>
    <pointLight position={[0, 0.45, 0]} color="#38bdf8" intensity={night ? 2.4 : 0.6} distance={3.5} decay={2} />
    <mesh castShadow geometry={boxGeo} position={[0, 0.08, 0]} scale={[0.3, 0.1, 0.36]}>
      <meshStandardMaterial color="#1e3a8a" roughness={0.5} />
    </mesh>
    <mesh geometry={boxGeo} position={[0, 0.28, 0]} scale={[0.14, 0.14, 0.04]} rotation={[0, 0, Math.PI / 4]}>
      <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={night ? 2.8 : 0.8} />
    </mesh>
    <mesh geometry={boxGeo} position={[0, 0.28, 0]} scale={[0.14, 0.14, 0.04]}>
      <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={night ? 2.8 : 0.8} />
    </mesh>
  </group>
);

// Unit 2: Royal Santa Sleigh + 4 Illuminated Reindeer
const SantaSleighUnit = ({
  night,
  wavingRef,
}: {
  night: boolean;
  wavingRef: React.RefObject<THREE.Group | null>;
}) => (
  <group>
    <pointLight position={[0, 0.65, 0]} color="#fbbf24" intensity={night ? 4.2 : 1.0} distance={5.5} decay={2} />

    {/* Sleigh Runners */}
    {[-0.15, 0.15].map((rx) => (
      <mesh key={rx} geometry={boxGeo} position={[rx, 0.04, -0.05]} scale={[0.03, 0.03, 0.6]}>
        <meshStandardMaterial color="#fbbf24" metalness={0.8} roughness={0.2} emissive="#f59e0b" emissiveIntensity={night ? 0.9 : 0.1} />
      </mesh>
    ))}

    {/* Sleigh Body */}
    <mesh castShadow geometry={boxGeo} position={[0, 0.15, -0.06]} scale={[0.34, 0.18, 0.46]}>
      <meshStandardMaterial color="#b91c1c" roughness={0.35} emissive="#7f1d1d" emissiveIntensity={night ? 0.55 : 0.05} />
    </mesh>
    <mesh geometry={boxGeo} position={[0, 0.26, -0.22]} scale={[0.36, 0.12, 0.1]}>
      <meshStandardMaterial color="#fbbf24" metalness={0.7} roughness={0.25} emissive="#f59e0b" emissiveIntensity={night ? 0.6 : 0.05} />
    </mesh>

    {/* Gift Sack */}
    <mesh castShadow geometry={sphereGeo} position={[0, 0.28, -0.15]} scale={[0.12, 0.13, 0.12]}>
      <meshStandardMaterial color="#15803d" roughness={0.8} />
    </mesh>

    {/* Papai Noel */}
    <group position={[0, 0.26, 0.01]}>
      <mesh castShadow geometry={cylGeo} position={[0, 0.08, 0]} scale={[0.095, 0.16, 0.095]}>
        <meshStandardMaterial color="#dc2626" roughness={0.6} />
      </mesh>
      <mesh geometry={sphereGeo} position={[0, 0.21, 0]} scale={0.07}>
        <meshStandardMaterial color="#fed7aa" roughness={0.7} />
      </mesh>
      <mesh geometry={coneGeo} position={[0, 0.18, 0.04]} rotation={[Math.PI, 0, 0]} scale={[0.06, 0.09, 0.05]}>
        <meshStandardMaterial color="#f8fafc" roughness={0.8} />
      </mesh>
      <mesh geometry={coneGeo} position={[0, 0.29, -0.01]} rotation={[-0.2, 0, 0]} scale={[0.075, 0.12, 0.075]}>
        <meshStandardMaterial color="#dc2626" roughness={0.6} />
      </mesh>
      <mesh geometry={sphereGeo} position={[0, 0.35, -0.03]} scale={0.025}>
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <group ref={wavingRef} position={[0.1, 0.13, 0]}>
        <mesh geometry={boxGeo} position={[0.04, 0.06, 0]} scale={[0.045, 0.13, 0.045]}>
          <meshStandardMaterial color="#dc2626" roughness={0.6} />
        </mesh>
      </group>
    </group>

    {/* 4 Reindeer in 2 rows */}
    {[0.36, 0.62].map((rz, rowIdx) =>
      [-0.095, 0.095].map((dx, colIdx) => (
        <group key={`${rowIdx}-${colIdx}`} position={[dx, 0.11, rz]}>
          <mesh castShadow geometry={boxGeo} scale={[0.075, 0.09, 0.19]}>
            <meshStandardMaterial color="#92400e" roughness={0.7} />
          </mesh>
          <mesh castShadow geometry={boxGeo} position={[0, 0.09, 0.08]} scale={[0.055, 0.1, 0.065]}>
            <meshStandardMaterial color="#92400e" roughness={0.7} />
          </mesh>
          <mesh geometry={boxGeo} position={[0, 0.17, 0.07]} scale={[0.11, 0.04, 0.02]}>
            <meshStandardMaterial color="#fbbf24" metalness={0.8} roughness={0.2} emissive="#f59e0b" emissiveIntensity={night ? 0.8 : 0.1} />
          </mesh>
          {rowIdx === 1 && colIdx === 0 && (
            <mesh geometry={sphereGeo} position={[0, 0.1, 0.13]} scale={0.028}>
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={night ? 3.2 : 1.0} />
            </mesh>
          )}
        </group>
      ))
    )}
  </group>
);

// Unit 3: Finnish Elves Marching Band (Fanfarra dos Tonttu)
const ElfTroupeUnit = ({ night }: { night: boolean }) => {
  const groupRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.elapsedTime;
    groupRef.current.children.forEach((child, i) => {
      child.position.y = Math.abs(Math.sin(t * 7.5 + i * 1.3)) * 0.055;
    });
  });

  return (
    <group ref={groupRef}>
      {[
        [-0.14, 0.06],
        [0.14, 0.06],
        [-0.14, -0.14],
        [0.14, -0.14],
      ].map(([ex, ez], i) => (
        <group key={i} position={[ex, 0, ez]}>
          <mesh castShadow geometry={cylGeo} position={[0, 0.09, 0]} scale={[0.048, 0.14, 0.048]}>
            <meshStandardMaterial color={i % 2 === 0 ? '#b91c1c' : '#15803d'} roughness={0.7} />
          </mesh>
          <mesh geometry={sphereGeo} position={[0, 0.18, 0]} scale={0.04}>
            <meshStandardMaterial color="#fed7aa" />
          </mesh>
          <mesh geometry={coneGeo} position={[0, 0.25, 0]} scale={[0.045, 0.09, 0.045]}>
            <meshStandardMaterial color="#dc2626" />
          </mesh>
          <mesh geometry={sphereGeo} position={[0.05, 0.12, 0.04]} scale={0.026}>
            <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={night ? 2.6 : 0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// Unit 4: Porvoo & Chocolate Heritage Float
const PorvooFloatUnit = ({ night }: { night: boolean }) => (
  <group>
    <pointLight position={[0, 0.45, 0]} color="#fb7185" intensity={night ? 2.0 : 0.4} distance={3.5} decay={2} />
    <mesh castShadow geometry={boxGeo} position={[0, 0.1, 0]} scale={[0.38, 0.12, 0.48]}>
      <meshStandardMaterial color="#78350f" roughness={0.75} />
    </mesh>
    {/* Mini Red Porvoo House */}
    <mesh castShadow geometry={boxGeo} position={[0, 0.25, -0.05]} scale={[0.24, 0.18, 0.24]}>
      <meshStandardMaterial color="#b8332a" roughness={0.7} />
    </mesh>
    <mesh geometry={coneGeo} position={[0, 0.4, -0.05]} scale={[0.22, 0.16, 0.22]}>
      <meshStandardMaterial color="#1e293b" />
    </mesh>
    <mesh geometry={boxGeo} position={[0, 0.25, 0.08]} scale={[0.09, 0.09, 0.02]}>
      <meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={night ? 2.4 : 0.4} />
    </mesh>
  </group>
);

// Unit 5: Giant Crystal Christmas Tree Finale Float
const FestivalFloatUnit = ({ night }: { night: boolean }) => {
  const treeRef = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (treeRef.current) treeRef.current.rotation.y += delta * 1.4;
  });

  return (
    <group>
      <pointLight position={[0, 0.5, 0]} color="#4ade80" intensity={night ? 2.4 : 0.4} distance={3.8} decay={2} />
      <mesh castShadow geometry={boxGeo} position={[0, 0.1, 0]} scale={[0.38, 0.12, 0.48]}>
        <meshStandardMaterial color="#f5ebd6" roughness={0.65} />
      </mesh>
      <mesh geometry={boxGeo} position={[0, 0.17, 0]} scale={[0.4, 0.04, 0.5]}>
        <meshStandardMaterial color="#b91c1c" emissive="#991b1b" emissiveIntensity={night ? 0.6 : 0.1} />
      </mesh>
      <group ref={treeRef} position={[0, 0.2, 0]}>
        <mesh castShadow geometry={coneGeo} position={[0, 0.17, 0]} scale={[0.18, 0.34, 0.18]}>
          <meshStandardMaterial color="#15803d" emissive="#166534" emissiveIntensity={night ? 0.7 : 0.1} flatShading />
        </mesh>
        <mesh geometry={sphereGeo} position={[0, 0.37, 0]} scale={0.055}>
          <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={night ? 2.8 : 0.7} />
        </mesh>
      </group>
    </group>
  );
};

// Multi-cluster Sky Fireworks Show during the Parade
const ParadeSparkles = ({ active }: { active: boolean }) => {
  const count = 64;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        angle: (i / 16) * Math.PI * 2,
        speed: 0.65 + (i % 4) * 0.18,
        phase: Math.floor(i / 16) * 0.25 + (i % 3) * 0.04,
        cx: ((Math.floor(i / 16) % 2 === 0 ? -1 : 1) * (2.5 + (i % 3))),
        cz: ((Math.floor(i / 16) < 2 ? -1 : 1) * (2.5 + ((i + 1) % 3))),
        height: 2.6 + (Math.floor(i / 16) * 0.45),
      })),
    []
  );

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    if (!active) {
      meshRef.current.visible = false;
      return;
    }
    meshRef.current.visible = true;
    const t = clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const life = (t * s.speed + s.phase) % 1;
      const r = life * 2.4;
      _dummy.position.set(
        s.cx + Math.cos(s.angle) * r,
        s.height + Math.sin(life * Math.PI) * 2.3,
        s.cz + Math.sin(s.angle) * r
      );
      _dummy.scale.setScalar((1 - life) * 0.12);
      _dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, _dummy.matrix);
      _color.set(i % 4 === 0 ? '#fde047' : i % 4 === 1 ? '#fb7185' : i % 4 === 2 ? '#38bdf8' : '#4ade80');
      meshRef.current.setColorAt(i, _color);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[sphereGeo, undefined, count]} frustumCulled={false}>
      <meshBasicMaterial transparent opacity={0.95} />
    </instancedMesh>
  );
};

export const ParadeSystem: React.FC<ParadeSystemProps> = ({
  grid,
  paradeActive,
  timeOfDay,
  followParade,
  onParadePosition,
  onParadeProgress,
  onParadeComplete,
}) => {
  const night = timeOfDay === 'night';
  const { curve } = useMemo(() => computeParadeCurve(grid), [grid]);

  const heraldRef = useRef<THREE.Group>(null);
  const santaRef = useRef<THREE.Group>(null);
  const elvesRef = useRef<THREE.Group>(null);
  const porvooRef = useRef<THREE.Group>(null);
  const floatRef = useRef<THREE.Group>(null);
  const wavingRef = useRef<THREE.Group>(null);
  const progressRef = useRef(0);
  const completedRef = useRef(false);
  const lastPctRef = useRef(-1);

  useEffect(() => {
    if (paradeActive) {
      progressRef.current = 0;
      completedRef.current = false;
      lastPctRef.current = -1;
    } else {
      completedRef.current = false;
      lastPctRef.current = -1;
    }
  }, [paradeActive]);

  const orientGroup = (group: THREE.Group | null, unitU: number, bobPhase: number) => {
    if (!group || !curve) return;
    if (unitU < 0 || unitU > 1) {
      group.visible = false;
      return;
    }
    group.visible = true;
    const clamped = Math.min(Math.max(unitU, 0), 1);
    curve.getPointAt(clamped, _pos);
    curve.getTangentAt(clamped, _tan);
    group.position.set(_pos.x, _pos.y + Math.abs(Math.sin(bobPhase)) * 0.025, _pos.z);
    _look.copy(_pos).add(_tan);
    group.lookAt(_look.x, group.position.y, _look.z);
  };

  useFrame(({ clock }, delta) => {
    if (!paradeActive || !curve) return;

    const totalLen = Math.max(curve.getLength(), 4);
    const stepSpacing = Math.min(0.85 / totalLen, 0.095);
    const finishU = 1 + stepSpacing * 3;
    const speedTilesPerSec = 1.65;

    if (!completedRef.current) {
      progressRef.current += (Math.min(delta, 0.1) * speedTilesPerSec) / totalLen;
    }

    const u = progressRef.current;

    orientGroup(heraldRef.current, u + stepSpacing, clock.elapsedTime * 4);
    orientGroup(santaRef.current, u, clock.elapsedTime * 6);
    orientGroup(elvesRef.current, u - stepSpacing, clock.elapsedTime * 8);
    orientGroup(porvooRef.current, u - stepSpacing * 2, clock.elapsedTime * 4);
    orientGroup(floatRef.current, u - stepSpacing * 3, clock.elapsedTime * 5);

    if (wavingRef.current) {
      wavingRef.current.rotation.z = -0.5 + Math.sin(clock.elapsedTime * 7) * 0.45;
    }

    if (followParade && onParadePosition) {
      const camU = Math.min(Math.max(u, 0), 1);
      curve.getPointAt(camU, _pos);
      onParadePosition(_pos.x, _pos.y, _pos.z);
    }

    const pct = Math.min(100, Math.round((u / finishU) * 100));
    if (pct !== lastPctRef.current) {
      lastPctRef.current = pct;
      onParadeProgress?.(pct);
    }

    if (u >= finishU && !completedRef.current) {
      completedRef.current = true;
      onParadeComplete?.();
    }
  });

  if (!paradeActive || !curve) return null;

  return (
    <group raycast={() => null}>
      <group ref={heraldRef}>
        <StarHeraldUnit night={night} />
      </group>
      <group ref={santaRef}>
        <SantaSleighUnit night={night} wavingRef={wavingRef} />
      </group>
      <group ref={elvesRef}>
        <ElfTroupeUnit night={night} />
      </group>
      <group ref={porvooRef}>
        <PorvooFloatUnit night={night} />
      </group>
      <group ref={floatRef}>
        <FestivalFloatUnit night={night} />
      </group>
      <ParadeSparkles active={paradeActive} />
    </group>
  );
};

// Visitors strolling around Penedo (cheer & jump during Parade!)
const visitorPalette = ['#dc2626', '#16a34a', '#eab308', '#f8fafc', '#2563eb', '#f97316'];

export const VisitorsSystem = ({
  tourists,
  grid,
  paradeActive,
}: {
  tourists: number;
  grid: Grid;
  paradeActive: boolean;
}) => {
  const agentCount = Math.min(Math.max(Math.floor(tourists / 3), 10), 120);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const agentsState = useRef<Float32Array>(new Float32Array(0));

  const walkableTiles = useMemo(() => {
    const tiles: { x: number; y: number }[] = [];
    grid.forEach((row) =>
      row.forEach((t) => {
        if (
          !t.isRiver &&
          (t.buildingType === BuildingType.Road ||
            t.buildingType === BuildingType.AtlanticGarden ||
            t.buildingType === BuildingType.None)
        ) {
          tiles.push({ x: t.x, y: t.y });
        }
      })
    );
    return tiles;
  }, [grid]);

  useEffect(() => {
    if (agentCount === 0 || walkableTiles.length === 0) return;
    agentsState.current = new Float32Array(agentCount * 6);
    const colors = new Float32Array(agentCount * 3);

    for (let i = 0; i < agentCount; i++) {
      const start = walkableTiles[i % walkableTiles.length];
      const next = walkableTiles[(i * 7 + 3) % walkableTiles.length];
      agentsState.current[i * 6 + 0] = start.x + ((i % 5) - 2) * 0.14;
      agentsState.current[i * 6 + 1] = start.y + (((i * 3) % 5) - 2) * 0.14;
      agentsState.current[i * 6 + 2] = next.x;
      agentsState.current[i * 6 + 3] = next.y;
      agentsState.current[i * 6 + 4] = 0.008 + (i % 4) * 0.003;
      agentsState.current[i * 6 + 5] = i * 0.7;

      const c = new THREE.Color(visitorPalette[i % visitorPalette.length]);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    if (meshRef.current) {
      meshRef.current.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
    }
  }, [agentCount, walkableTiles]);

  useFrame(({ clock }) => {
    if (!meshRef.current || agentsState.current.length === 0 || walkableTiles.length === 0) return;
    const t = clock.elapsedTime;

    for (let i = 0; i < agentCount; i++) {
      const idx = i * 6;
      let x = agentsState.current[idx];
      let y = agentsState.current[idx + 1];
      let tx = agentsState.current[idx + 2];
      let ty = agentsState.current[idx + 3];
      const speed = agentsState.current[idx + 4];
      const phase = agentsState.current[idx + 5];

      const dx = tx - x;
      const dy = ty - y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 0.12) {
        const nextTile = walkableTiles[Math.floor(Math.random() * walkableTiles.length)];
        tx = nextTile.x + (Math.random() - 0.5) * 0.5;
        ty = nextTile.y + (Math.random() - 0.5) * 0.5;
        agentsState.current[idx + 2] = tx;
        agentsState.current[idx + 3] = ty;
      } else if (!paradeActive) {
        x += (dx / dist) * speed;
        y += (dy / dist) * speed;
        agentsState.current[idx] = x;
        agentsState.current[idx + 1] = y;
      }

      const [wx, , wz] = gridToWorld(x, y);
      const bounce = paradeActive
        ? Math.abs(Math.sin(t * 9 + phase)) * 0.08
        : Math.abs(Math.sin(t * 7 + phase)) * 0.02;

      _dummy.position.set(wx, -0.22 + bounce, wz);
      _dummy.rotation.set(0, -Math.atan2(dy, dx), 0);
      _dummy.scale.set(0.075, 0.18, 0.075);
      _dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, _dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (agentCount === 0) return null;

  return (
    <instancedMesh ref={meshRef} args={[boxGeo, undefined, agentCount]} castShadow frustumCulled={false}>
      <meshStandardMaterial roughness={0.75} />
    </instancedMesh>
  );
};

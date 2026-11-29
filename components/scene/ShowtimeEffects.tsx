/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GRID_SIZE } from '../../constants';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const flakeGeo = new THREE.OctahedronGeometry(1, 0);

let cachedGlowTexture: THREE.CanvasTexture | null = null;

export function getGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedGlowTexture) return cachedGlowTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 245, 210, 0.72)');
  grad.addColorStop(0.65, 'rgba(253, 224, 71, 0.18)');
  grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedGlowTexture = tex;
  return tex;
}

export const FestiveHalo: React.FC<{
  position: [number, number, number];
  color?: string;
  scale?: number;
  opacity?: number;
}> = React.memo(({ position, color = '#fde047', scale = 0.45, opacity = 0.65 }) => {
  const tex = useMemo(() => getGlowTexture(), []);
  if (!tex) return null;

  return (
    <sprite position={position} scale={[scale, scale, 1]} raycast={() => null}>
      <spriteMaterial
        map={tex}
        color={color}
        transparent
        opacity={opacity}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </sprite>
  );
});

// Showtime-only atmospheric snowfall & golden magic motes across the whole Penedo valley (2 draw calls total!)
export const ShowtimeAtmosphere: React.FC<{ active: boolean }> = ({ active }) => {
  const snowRef = useRef<THREE.InstancedMesh>(null);
  const magicRef = useRef<THREE.InstancedMesh>(null);

  const snowCount = 120;
  const magicCount = 48;

  const snowSeeds = useMemo(
    () =>
      Array.from({ length: snowCount }).map((_, i) => ({
        x: (Math.sin(i * 17.3) * 0.5 + ((i * 37) % 100) / 100 - 0.5) * (GRID_SIZE + 2),
        z: (Math.cos(i * 23.7) * 0.5 + ((i * 53) % 100) / 100 - 0.5) * (GRID_SIZE + 2),
        speed: 0.45 + (i % 5) * 0.14,
        phase: (i * 0.19) % 1,
        sway: 0.25 + (i % 4) * 0.1,
        size: 0.024 + (i % 3) * 0.011,
      })),
    []
  );

  const magicSeeds = useMemo(
    () =>
      Array.from({ length: magicCount }).map((_, i) => ({
        x: (((i * 29) % 100) / 100 - 0.5) * (GRID_SIZE - 1),
        z: (((i * 43) % 100) / 100 - 0.5) * (GRID_SIZE - 1),
        baseY: 0.25 + (i % 7) * 0.35,
        speed: 0.5 + (i % 4) * 0.22,
        phase: i * 0.9,
      })),
    []
  );

  useFrame(({ clock }) => {
    if (!active) return;
    const t = clock.elapsedTime;

    if (snowRef.current) {
      for (let i = 0; i < snowCount; i++) {
        const s = snowSeeds[i];
        const fall = (t * s.speed * 0.22 + s.phase) % 1;
        const y = 5.6 - fall * 5.85;
        _dummy.position.set(
          s.x + Math.sin(t * 1.4 + i) * s.sway,
          y,
          s.z + Math.cos(t * 1.1 + i * 0.7) * s.sway
        );
        _dummy.rotation.set(t + i, t * 0.7, 0);
        _dummy.scale.setScalar(s.size);
        _dummy.updateMatrix();
        snowRef.current.setMatrixAt(i, _dummy.matrix);
      }
      snowRef.current.instanceMatrix.needsUpdate = true;
    }

    if (magicRef.current) {
      for (let i = 0; i < magicCount; i++) {
        const m = magicSeeds[i];
        const pulse = 0.5 + 0.5 * Math.sin(t * 3.4 + m.phase);
        _dummy.position.set(
          m.x + Math.sin(t * m.speed + m.phase) * 0.55,
          m.baseY + Math.sin(t * 1.6 + m.phase) * 0.32,
          m.z + Math.cos(t * m.speed * 0.9 + m.phase) * 0.55
        );
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(0.022 + pulse * 0.028);
        _dummy.updateMatrix();
        magicRef.current.setMatrixAt(i, _dummy.matrix);
        _color.set(i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#fb7185' : '#38bdf8');
        magicRef.current.setColorAt(i, _color);
      }
      magicRef.current.instanceMatrix.needsUpdate = true;
      if (magicRef.current.instanceColor) magicRef.current.instanceColor.needsUpdate = true;
    }
  });

  if (!active) return null;

  return (
    <group raycast={() => null}>
      <instancedMesh ref={snowRef} args={[flakeGeo, undefined, snowCount]} frustumCulled={false}>
        <meshBasicMaterial color="#f1f5f9" transparent opacity={0.8} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={magicRef} args={[flakeGeo, undefined, magicCount]} frustumCulled={false}>
        <meshBasicMaterial
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
};

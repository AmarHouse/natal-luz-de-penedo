/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BuildingType, Grid, ParadeTelemetry, TimeOfDay } from '../../types';
import { computeParadeCurve, gridToWorld } from '../../utils/festivalLogic';
import { soundEngine } from '../../utils/sound';
import { FestiveHalo } from './ShowtimeEffects';
import { getChristmasAtlasMaterial, useChristmasPackModel } from './ChristmasPackAssets';

const SPOTLIGHT_SOURCE: [number, number, number] = [1.95, 3.85, 2.35];
const SPOTLIGHT_TARGET: [number, number, number] = [0, 0.24, 0.14];

const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _look = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
const coneGeo = new THREE.ConeGeometry(1, 1, 8);
const sphereGeo = new THREE.SphereGeometry(1, 10, 10);
const torusGeo = new THREE.TorusGeometry(1, 0.16, 6, 18);

const torsoPivotGeo = new THREE.BoxGeometry(1, 1, 1);
torsoPivotGeo.translate(0, 0.5, 0);
const limbPivotGeo = new THREE.BoxGeometry(1, 1, 1);
limbPivotGeo.translate(0, -0.5, 0);
const visitorHeadGeo = new THREE.SphereGeometry(1, 6, 5);
const visitorHatGeo = new THREE.ConeGeometry(1, 1, 5);
const _personRoot = new THREE.Object3D();
const _limbLocal = new THREE.Object3D();

// Sculpted Royal Sleigh side-profile extruded cleanly along X
function createSleighHullGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.26, 0.04); // rear base
  shape.quadraticCurveTo(-0.3, 0.24, -0.18, 0.28); // curved high backrest
  shape.lineTo(-0.08, 0.15); // seat dip
  shape.lineTo(0.14, 0.15); // front footwell
  shape.quadraticCurveTo(0.28, 0.16, 0.3, 0.26); // scrolled prow top
  shape.quadraticCurveTo(0.26, 0.06, 0.18, 0.04); // curved lower prow
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.32,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  // Rotate so profile runs along Z (+Z is forward) and width is centered on X
  geo.translate(0, 0, -0.16);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

const sleighHullGeo = createSleighHullGeo();

interface ParadeSystemProps {
  grid: Grid;
  paradeActive: boolean;
  timeOfDay: TimeOfDay;
  followParade: boolean;
  durationOverrideSec?: number | null;
  telemetryRef?: React.MutableRefObject<ParadeTelemetry>;
  onParadePosition?: (x: number, y: number, z: number) => void;
  onParadeProgress?: (pct: number) => void;
  onParadeComplete?: () => void;
}

// Unit 2: Royal Sculpted Santa Sleigh + Detailed Santa + Galloping Reindeer + Stardust Trail
const SantaSleighUnit = ({
  night,
  wavingRef,
}: {
  night: boolean;
  wavingRef: React.RefObject<THREE.Group | null>;
}) => {
  const sleighGeo = useChristmasPackModel('santa_sleigh');
  const santaGeo = useChristmasPackModel('santa');
  const reindeerGeo = useChristmasPackModel('reindeer');
  const giftSackGeo = useChristmasPackModel('gift_sack');
  const giftBoxGeo = useChristmasPackModel('gift_box');
  const atlasMat = useMemo(() => getChristmasAtlasMaterial(), []);

  const hasGlbSleigh = Boolean(sleighGeo && santaGeo);
  const hasGlbReindeer = Boolean(reindeerGeo);

  const santaSwayRef = useRef<THREE.Group>(null);
  const reindeerGroupRef = useRef<THREE.Group>(null);
  const trailRef = useRef<THREE.InstancedMesh>(null);
  const spotLightRef = useRef<THREE.SpotLight>(null);
  const spotTarget = useMemo(() => {
    const obj = new THREE.Object3D();
    obj.position.set(...SPOTLIGHT_TARGET);
    return obj;
  }, []);

  const spotBeamTransform = useMemo(() => {
    const src = new THREE.Vector3(...SPOTLIGHT_SOURCE);
    const dst = new THREE.Vector3(...SPOTLIGHT_TARGET);
    const mid = src.clone().add(dst).multiplyScalar(0.5);
    const dirToSrc = src.clone().sub(dst);
    const length = dirToSrc.length();
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dirToSrc.normalize()
    );
    return {
      position: [mid.x, mid.y, mid.z] as [number, number, number],
      quaternion: quat,
      length,
    };
  }, []);

  useEffect(() => {
    if (spotLightRef.current) {
      spotLightRef.current.target = spotTarget;
      spotTarget.updateMatrixWorld();
    }
  }, [spotTarget]);

  const trailCount = 14;

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (santaSwayRef.current) {
      santaSwayRef.current.position.y = 0.095 + Math.sin(t * 7.5) * 0.008;
      santaSwayRef.current.rotation.z = Math.sin(t * 4.5) * 0.06;
      santaSwayRef.current.rotation.y = Math.sin(t * 3.0) * 0.09;
    }

    if (reindeerGroupRef.current) {
      const baseDeerY = hasGlbReindeer ? 0.02 : 0.1;
      reindeerGroupRef.current.children.forEach((deer, idx) => {
        const row = Math.floor(idx / 2);
        const side = idx % 2;
        const phase = t * 9.5 + row * 1.15 + side * 0.45;
        deer.position.y = baseDeerY + Math.max(0, Math.sin(phase)) * 0.06;
        deer.rotation.x = Math.cos(phase) * 0.14;
      });
    }

    if (trailRef.current) {
      for (let i = 0; i < trailCount; i++) {
        const life = (t * 1.4 + i / trailCount) % 1;
        _dummy.position.set(
          Math.sin(t * 5 + i * 1.7) * (0.14 + life * 0.18),
          0.14 + Math.sin(life * Math.PI) * 0.24 + life * 0.15,
          -0.25 - life * 0.72
        );
        _dummy.scale.setScalar((1 - life) * 0.026);
        _dummy.updateMatrix();
        trailRef.current.setMatrixAt(i, _dummy.matrix);
      }
      trailRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Distant Theatrical Follow-Spot (~4.7 units away) with soft penumbra so Santa shines warmly without clipping */}
      <primitive object={spotTarget} />
      <spotLight
        ref={spotLightRef}
        position={SPOTLIGHT_SOURCE}
        color="#fff3d6"
        intensity={night ? 32 : 4}
        distance={13}
        angle={0.31}
        penumbra={0.86}
        decay={2}
      />

      {/* Subtle theatrical sky follow-spot shaft */}
      {night && (
        <mesh position={spotBeamTransform.position} quaternion={spotBeamTransform.quaternion}>
          <cylinderGeometry args={[0.06, 0.88, spotBeamTransform.length, 12, 1, true]} />
          <meshBasicMaterial
            color="#fef08a"
            transparent
            opacity={0.032}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}

      {hasGlbSleigh ? (
        <group>
          <mesh castShadow geometry={sleighGeo!} material={atlasMat} scale={0.0020} position={[0, 0, 0]} />
          <group ref={santaSwayRef} position={[0, 0.095, 0.02]}>
            <mesh castShadow geometry={santaGeo!} material={atlasMat} scale={0.0019} />
          </group>
          {giftSackGeo && (
            <mesh
              geometry={giftSackGeo}
              material={atlasMat}
              position={[0.04, 0.11, -0.15]}
              rotation={[0, -0.3, 0]}
              scale={0.0016}
            />
          )}
          {giftBoxGeo && (
            <mesh
              geometry={giftBoxGeo}
              material={atlasMat}
              position={[-0.08, 0.12, -0.12]}
              rotation={[0.15, 0.45, -0.1]}
              scale={0.0018}
            />
          )}
          {/* Hanging Brass Lanterns with Additive Halos */}
          {[-0.195, 0.195].map((lx) => (
            <group key={lx}>
              <mesh geometry={sphereGeo} position={[lx, 0.19, 0.18]} scale={0.026}>
                <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={night ? 2.8 : 0.6} />
              </mesh>
              {night && (
                <FestiveHalo position={[lx, 0.19, 0.18]} color="#fde047" scale={0.26} opacity={0.58} />
              )}
            </group>
          ))}
        </group>
      ) : (
        <group>
          {/* Ornate Golden Curved Sleigh Runners */}
          {[-0.145, 0.145].map((rx) => (
            <group key={rx} position={[rx, 0, 0]}>
              <mesh geometry={boxGeo} position={[0, 0.022, -0.02]} scale={[0.025, 0.025, 0.62]}>
                <meshStandardMaterial color="#fbbf24" metalness={0.88} roughness={0.18} emissive="#f59e0b" emissiveIntensity={night ? 0.9 : 0.12} />
              </mesh>
              <mesh geometry={torusGeo} position={[0, 0.075, 0.29]} rotation={[0, Math.PI / 2, 0]} scale={0.055}>
                <meshStandardMaterial color="#fbbf24" metalness={0.88} roughness={0.18} />
              </mesh>
              <mesh geometry={boxGeo} position={[0, 0.06, -0.14]} scale={[0.02, 0.06, 0.025]}>
                <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} />
              </mesh>
              <mesh geometry={boxGeo} position={[0, 0.06, 0.12]} scale={[0.02, 0.06, 0.025]}>
                <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} />
              </mesh>
            </group>
          ))}

          {/* Sculpted Beveled Crimson Sleigh Hull */}
          <mesh castShadow geometry={sleighHullGeo} position={[0, 0.03, 0]}>
            <meshStandardMaterial
              color="#b91c1c"
              roughness={0.28}
              metalness={0.18}
              emissive="#7f1d1d"
              emissiveIntensity={night ? 0.6 : 0.08}
            />
          </mesh>

          {/* Gold Side Trim & Hanging Brass Lanterns with Additive Halos */}
          {[-0.175, 0.175].map((lx) => (
            <group key={lx}>
              <mesh geometry={boxGeo} position={[lx, 0.19, -0.02]} scale={[0.02, 0.025, 0.42]}>
                <meshStandardMaterial color="#fde047" metalness={0.85} roughness={0.2} emissive="#f59e0b" emissiveIntensity={night ? 0.8 : 0.1} />
              </mesh>
              <mesh geometry={sphereGeo} position={[lx * 1.1, 0.19, 0.2]} scale={0.028}>
                <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={night ? 3.0 : 0.6} />
              </mesh>
              {night && (
                <FestiveHalo position={[lx * 1.1, 0.19, 0.2]} color="#fde047" scale={0.28} opacity={0.6} />
              )}
            </group>
          ))}

          {/* Velvet Bench + Overflowing Sack & Colorful Wrapped Gifts */}
          <mesh geometry={boxGeo} position={[0, 0.18, -0.02]} scale={[0.26, 0.06, 0.16]}>
            <meshStandardMaterial color="#14532d" roughness={0.8} />
          </mesh>
          <mesh castShadow geometry={sphereGeo} position={[0, 0.25, -0.17]} scale={[0.125, 0.135, 0.11]}>
            <meshStandardMaterial color="#15803d" roughness={0.85} />
          </mesh>
          <mesh castShadow geometry={boxGeo} position={[-0.08, 0.25, -0.14]} scale={[0.07, 0.07, 0.07]} rotation={[0.2, 0.4, 0]}>
            <meshStandardMaterial color="#fbbf24" roughness={0.4} />
          </mesh>
          <mesh castShadow geometry={boxGeo} position={[0.08, 0.24, -0.15]} scale={[0.065, 0.065, 0.065]} rotation={[-0.15, -0.3, 0.2]}>
            <meshStandardMaterial color="#38bdf8" roughness={0.4} />
          </mesh>

          {/* Procedural Fallback Papai Noel */}
          <group position={[0, 0.21, 0.01]}>
            <mesh castShadow geometry={cylGeo} position={[0, 0.085, 0]} scale={[0.098, 0.17, 0.098]}>
              <meshStandardMaterial color="#dc2626" roughness={0.55} />
            </mesh>
            <mesh geometry={boxGeo} position={[0, 0.095, 0.092]} scale={[0.026, 0.14, 0.016]}>
              <meshStandardMaterial color="#f8fafc" roughness={0.85} />
            </mesh>
            <mesh geometry={cylGeo} position={[0, 0.06, 0]} scale={[0.102, 0.032, 0.102]}>
              <meshStandardMaterial color="#1e293b" roughness={0.5} />
            </mesh>
            <mesh geometry={boxGeo} position={[0, 0.06, 0.096]} scale={[0.042, 0.042, 0.02]}>
              <meshStandardMaterial color="#fde047" metalness={0.9} roughness={0.18} />
            </mesh>
            <mesh geometry={torusGeo} position={[0, 0.165, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.076, 0.076, 0.18]}>
              <meshStandardMaterial color="#f8fafc" roughness={0.85} />
            </mesh>
            <group position={[0, 0.238, 0.005]}>
              <mesh geometry={sphereGeo} scale={0.086}>
                <meshStandardMaterial color="#e89b6c" roughness={0.92} metalness={0} />
              </mesh>
              <mesh geometry={sphereGeo} position={[0, -0.002, 0.089]} scale={0.0185}>
                <meshStandardMaterial color="#dc2626" roughness={0.72} />
              </mesh>
              <mesh geometry={sphereGeo} position={[0, -0.056, 0.05]} scale={[0.078, 0.072, 0.056]}>
                <meshStandardMaterial color="#ebe7df" roughness={0.95} />
              </mesh>
              <mesh geometry={torusGeo} position={[0, 0.052, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.078, 0.078, 0.18]}>
                <meshStandardMaterial color="#ebe7df" roughness={0.95} />
              </mesh>
              <mesh geometry={coneGeo} position={[0, 0.118, -0.018]} rotation={[-0.25, 0, 0]} scale={[0.082, 0.14, 0.082]}>
                <meshStandardMaterial color="#b91c1c" roughness={0.72} />
              </mesh>
              <mesh geometry={sphereGeo} position={[0, 0.182, -0.046]} scale={0.028}>
                <meshStandardMaterial color="#ebe7df" roughness={0.95} />
              </mesh>
            </group>
            <group ref={wavingRef} position={[0.1, 0.135, 0.01]}>
              <mesh geometry={cylGeo} position={[0.03, 0.048, 0]} rotation={[0, 0, -0.45]} scale={[0.024, 0.11, 0.024]}>
                <meshStandardMaterial color="#b91c1c" roughness={0.68} />
              </mesh>
              <mesh geometry={sphereGeo} position={[0.056, 0.116, 0.005]} scale={0.031}>
                <meshStandardMaterial color="#ebe7df" roughness={0.85} />
              </mesh>
            </group>
          </group>
        </group>
      )}

      {/* Golden Reins connecting Sleigh to the Reindeer Team */}
      {[-0.08, 0.08].map((rx) => (
        <mesh
          key={rx}
          geometry={boxGeo}
          position={[rx, hasGlbSleigh ? 0.2 : 0.24, hasGlbReindeer ? 0.48 : 0.46]}
          rotation={[0.08, 0, 0]}
          scale={[0.008, 0.008, hasGlbReindeer ? 0.56 : 0.72]}
        >
          <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={night ? 1.2 : 0.2} />
        </mesh>
      ))}

      {/* Galloping Reindeer Team (shared GLB BufferGeometry when loaded, procedural fallback otherwise) */}
      <group ref={reindeerGroupRef}>
        {hasGlbReindeer
          ? [0.42, 0.72].map((rz, rowIdx) =>
              [-0.1, 0.1].map((dx, colIdx) => {
                const isRudolph = rowIdx === 1 && colIdx === 0;
                return (
                  <group key={`${rowIdx}-${colIdx}`} position={[dx, 0.02, rz]}>
                    <mesh geometry={reindeerGeo!} material={atlasMat} scale={0.00175} />
                    {isRudolph && (
                      <>
                        <mesh geometry={sphereGeo} position={[0, 0.18, 0.112]} scale={0.018}>
                          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={night ? 3.8 : 1.2} />
                        </mesh>
                        {night && (
                          <FestiveHalo position={[0, 0.18, 0.116]} color="#f87171" scale={0.28} opacity={0.75} />
                        )}
                      </>
                    )}
                  </group>
                );
              })
            )
          : [0.34, 0.58, 0.82].map((rz, rowIdx) =>
              [-0.095, 0.095].map((dx, colIdx) => {
                const isRudolph = rowIdx === 2 && colIdx === 0;
                return (
                  <group key={`${rowIdx}-${colIdx}`} position={[dx, 0.1, rz]}>
                    <mesh geometry={boxGeo} scale={[0.07, 0.082, 0.17]}>
                      <meshStandardMaterial color="#92400e" roughness={0.68} />
                    </mesh>
                    <mesh geometry={boxGeo} position={[0, 0.01, 0.05]} scale={[0.078, 0.09, 0.028]}>
                      <meshStandardMaterial color="#dc2626" roughness={0.5} />
                    </mesh>
                    <mesh geometry={boxGeo} position={[0, 0.075, 0.075]} rotation={[-0.2, 0, 0]} scale={[0.048, 0.09, 0.055]}>
                      <meshStandardMaterial color="#92400e" roughness={0.68} />
                    </mesh>
                    <mesh geometry={boxGeo} position={[0, 0.115, 0.105]} scale={[0.052, 0.048, 0.072]}>
                      <meshStandardMaterial color="#92400e" roughness={0.68} />
                    </mesh>
                    {isRudolph && (
                      <>
                        <mesh geometry={sphereGeo} position={[0, 0.115, 0.148]} scale={0.032}>
                          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={night ? 3.8 : 1.2} />
                        </mesh>
                        {night && (
                          <FestiveHalo position={[0, 0.115, 0.155]} color="#f87171" scale={0.32} opacity={0.75} />
                        )}
                      </>
                    )}
                  </group>
                );
              })
            )}
      </group>

      {/* Trailing Golden Stardust Behind the Sleigh */}
      <instancedMesh ref={trailRef} args={[sphereGeo, undefined, trailCount]} frustumCulled={false}>
        <meshBasicMaterial
          color="#fde047"
          transparent
          opacity={night ? 0.9 : 0.35}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
};

// Unit 3: Royal Finnish Elves Marching Band + Cheerful Gingerbread Mascots
const ElfTroupeUnit = ({ night }: { night: boolean }) => {
  const elfGeo = useChristmasPackModel('elf');
  const gingerGeo = useChristmasPackModel('gingerbread');
  const atlasMat = useMemo(() => getChristmasAtlasMaterial(), []);

  const groupRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.elapsedTime;
    groupRef.current.children.forEach((child, i) => {
      child.position.y = Math.abs(Math.sin(t * 8.2 + i * 1.1)) * 0.06;
      child.rotation.z = Math.sin(t * 4.1 + i) * 0.07;
    });
  });

  if (elfGeo) {
    const elfPositions: [number, number][] = [
      [-0.14, 0.16],
      [0.14, 0.16],
      [-0.14, -0.05],
      [0.14, -0.05],
    ];
    const gingerPositions: [number, number][] = [
      [-0.14, -0.25],
      [0.14, -0.25],
    ];
    return (
      <group ref={groupRef}>
        {elfPositions.map(([ex, ez], i) => {
          const row = Math.floor(i / 2);
          return (
            <group key={`elf-${i}`} position={[ex, 0, ez]}>
              <mesh geometry={elfGeo} material={atlasMat} scale={0.00215} />
              {row === 0 && (
                <mesh geometry={coneGeo} position={[0, 0.15, 0.062]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.022, 0.06, 0.022]}>
                  <meshStandardMaterial color="#fde047" metalness={0.85} emissive="#f59e0b" emissiveIntensity={night ? 1.2 : 0.2} />
                </mesh>
              )}
              {row === 1 && (
                <>
                  <mesh geometry={cylGeo} position={[0.052, 0.14, 0.02]} scale={[0.008, 0.2, 0.008]}>
                    <meshStandardMaterial color="#d97706" />
                  </mesh>
                  <mesh geometry={sphereGeo} position={[0.052, 0.245, 0.02]} scale={0.022}>
                    <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={night ? 2.8 : 0.6} />
                  </mesh>
                </>
              )}
            </group>
          );
        })}
        {gingerGeo &&
          gingerPositions.map(([gx, gz], idx) => (
            <group key={`ginger-${idx}`} position={[gx, 0, gz]}>
              <mesh geometry={gingerGeo} material={atlasMat} scale={0.0019} />
            </group>
          ))}
      </group>
    );
  }

  const fallbackPositions: [number, number][] = [
    [-0.14, 0.16],
    [0.14, 0.16],
    [-0.14, -0.02],
    [0.14, -0.02],
    [-0.14, -0.2],
    [0.14, -0.2],
  ];

  return (
    <group ref={groupRef}>
      {fallbackPositions.map(([ex, ez], i) => {
        const row = Math.floor(i / 2);
        return (
          <group key={i} position={[ex, 0, ez]}>
            <mesh castShadow geometry={cylGeo} position={[0, 0.085, 0]} scale={[0.048, 0.14, 0.048]}>
              <meshStandardMaterial color={i % 2 === 0 ? '#b91c1c' : '#15803d'} roughness={0.65} />
            </mesh>
            <mesh geometry={sphereGeo} position={[0, 0.175, 0]} scale={0.038}>
              <meshStandardMaterial color="#fed7aa" />
            </mesh>
            <mesh geometry={coneGeo} position={[0, 0.245, 0]} scale={[0.044, 0.095, 0.044]}>
              <meshStandardMaterial color={i % 2 === 0 ? '#dc2626' : '#16a34a'} />
            </mesh>
            <mesh geometry={sphereGeo} position={[0, 0.295, 0]} scale={0.015}>
              <meshStandardMaterial color="#fde047" emissive="#fbbf24" emissiveIntensity={night ? 2.2 : 0.4} />
            </mesh>
            {row === 0 && (
              <mesh geometry={coneGeo} position={[0, 0.165, 0.065]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.026, 0.07, 0.026]}>
                <meshStandardMaterial color="#fde047" metalness={0.85} emissive="#f59e0b" emissiveIntensity={night ? 1.2 : 0.2} />
              </mesh>
            )}
            {row === 1 && (
              <mesh geometry={cylGeo} position={[0, 0.1, 0.055]} scale={[0.036, 0.045, 0.036]}>
                <meshStandardMaterial color="#f8fafc" emissive="#fbbf24" emissiveIntensity={night ? 0.5 : 0.05} />
              </mesh>
            )}
            {row === 2 && (
              <>
                <mesh geometry={cylGeo} position={[0.045, 0.16, 0.02]} scale={[0.01, 0.22, 0.01]}>
                  <meshStandardMaterial color="#d97706" />
                </mesh>
                <mesh geometry={sphereGeo} position={[0.045, 0.275, 0.02]} scale={0.025}>
                  <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={night ? 2.8 : 0.6} />
                </mesh>
              </>
            )}
          </group>
        );
      })}
    </group>
  );
};

// Unit 4: Penedo Lojinha & Hot Chocolate Heritage Float
const PorvooFloatUnit = ({ night }: { night: boolean }) => {
  const giftBoxGeo = useChristmasPackModel('gift_box');
  const gingerGeo = useChristmasPackModel('gingerbread');
  const atlasMat = useMemo(() => getChristmasAtlasMaterial(), []);

  return (
    <group>
      <mesh castShadow geometry={boxGeo} position={[0, 0.09, 0]} scale={[0.4, 0.11, 0.54]}>
        <meshStandardMaterial color="#78350f" emissive="#78350f" emissiveIntensity={night ? 0.22 : 0} roughness={0.72} />
      </mesh>
      <mesh geometry={boxGeo} position={[0, 0.155, 0]} scale={[0.42, 0.025, 0.56]}>
        <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={night ? 0.9 : 0.1} />
      </mesh>

      {/* Mini Colorful Lojinha de Porvoo */}
      <mesh castShadow geometry={boxGeo} position={[0, 0.27, -0.09]} scale={[0.26, 0.2, 0.24]}>
        <meshStandardMaterial color="#b8332a" emissive="#b8332a" emissiveIntensity={night ? 0.34 : 0} roughness={0.68} />
      </mesh>
      <mesh geometry={coneGeo} position={[0, 0.43, -0.09]} scale={[0.23, 0.16, 0.23]}>
        <meshStandardMaterial color="#334155" emissive="#334155" emissiveIntensity={night ? 0.22 : 0} />
      </mesh>
      <mesh geometry={boxGeo} position={[0, 0.26, 0.035]} scale={[0.1, 0.1, 0.02]}>
        <meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={night ? 2.5 : 0.4} />
      </mesh>

      {/* Giant Penedo Hot Chocolate Mug on Front */}
      <mesh castShadow geometry={cylGeo} position={[0, 0.23, 0.15]} scale={[0.075, 0.12, 0.075]}>
        <meshStandardMaterial color="#f8fafc" emissive="#e2e8f0" emissiveIntensity={night ? 0.24 : 0} roughness={0.4} />
      </mesh>
      <mesh geometry={cylGeo} position={[0, 0.29, 0.15]} scale={[0.064, 0.015, 0.064]}>
        <meshStandardMaterial color="#5c2d16" roughness={0.3} />
      </mesh>
      <mesh geometry={sphereGeo} position={[0, 0.35, 0.15]} scale={0.03}>
        <meshStandardMaterial color="#fef3c7" transparent opacity={0.65} />
      </mesh>

      {/* Festive Gift Boxes & Gingerbread Mascot beside the Hot Chocolate */}
      {giftBoxGeo && (
        <>
          <mesh geometry={giftBoxGeo} material={atlasMat} position={[-0.13, 0.168, 0.16]} rotation={[0, 0.4, 0]} scale={0.0014} />
          <mesh geometry={giftBoxGeo} material={atlasMat} position={[0.13, 0.168, 0.12]} rotation={[0, -0.3, 0]} scale={0.0012} />
        </>
      )}
      {gingerGeo && (
        <mesh geometry={gingerGeo} material={atlasMat} position={[0.12, 0.168, 0.21]} rotation={[0, -0.25, 0]} scale={0.0013} />
      )}
    </group>
  );
};

// Unit 5: Giant Crystal Christmas Tree Finale Float
const FestivalFloatUnit = ({ night }: { night: boolean }) => {
  const treeRef = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (treeRef.current) treeRef.current.rotation.y += delta * 1.4;
  });

  return (
    <group>
      <mesh castShadow geometry={boxGeo} position={[0, 0.09, 0]} scale={[0.4, 0.11, 0.54]}>
        <meshStandardMaterial color="#f5ebd6" emissive="#e2d2b0" emissiveIntensity={night ? 0.24 : 0} roughness={0.6} />
      </mesh>
      <mesh geometry={boxGeo} position={[0, 0.16, 0]} scale={[0.42, 0.04, 0.56]}>
        <meshStandardMaterial color="#b91c1c" emissive="#991b1b" emissiveIntensity={night ? 0.7 : 0.1} />
      </mesh>
      <group ref={treeRef} position={[0, 0.19, 0]}>
        <mesh castShadow geometry={coneGeo} position={[0, 0.12, 0]} scale={[0.2, 0.22, 0.2]}>
          <meshStandardMaterial color="#14532d" emissive="#166534" emissiveIntensity={night ? 0.6 : 0.1} flatShading />
        </mesh>
        <mesh castShadow geometry={coneGeo} position={[0, 0.25, 0]} scale={[0.15, 0.2, 0.15]}>
          <meshStandardMaterial color="#166534" emissive="#15803d" emissiveIntensity={night ? 0.65 : 0.1} flatShading />
        </mesh>
        <mesh castShadow geometry={coneGeo} position={[0, 0.36, 0]} scale={[0.1, 0.16, 0.1]}>
          <meshStandardMaterial color="#15803d" emissive="#22c55e" emissiveIntensity={night ? 0.7 : 0.1} flatShading />
        </mesh>
        {/* Glowing Tree Ornaments */}
        {[
          [0.14, 0.14, 0, '#fde047'],
          [-0.14, 0.14, 0, '#fb7185'],
          [0, 0.24, 0.11, '#38bdf8'],
          [0, 0.24, -0.11, '#fde047'],
        ].map(([ox, oy, oz, col], idx) => (
          <mesh key={idx} geometry={sphereGeo} position={[ox as number, oy as number, oz as number]} scale={0.025}>
            <meshStandardMaterial color={col as string} emissive={col as string} emissiveIntensity={night ? 2.4 : 0.5} />
          </mesh>
        ))}
        {/* Crown Star */}
        <mesh geometry={sphereGeo} position={[0, 0.47, 0]} scale={0.048}>
          <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={night ? 3.0 : 0.8} />
        </mesh>
      </group>
    </group>
  );
};

// Multi-cluster Sky Fireworks Show during the Parade (1 single additive InstancedMesh)
const ParadeSparkles = ({ active }: { active: boolean }) => {
  const count = 72;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        angle: ((i % 12) / 12) * Math.PI * 2,
        speed: 0.72 + (i % 5) * 0.16,
        phase: Math.floor(i / 12) * 0.17 + (i % 3) * 0.03,
        cx: (Math.floor(i / 12) % 2 === 0 ? -1 : 1) * (2.2 + (i % 4) * 0.9),
        cz: (Math.floor(i / 12) < 3 ? -1 : 1) * (2.4 + ((i + 1) % 3)),
        height: 2.8 + Math.floor(i / 12) * 0.35,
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
      const r = life * 2.8;
      _dummy.position.set(
        s.cx + Math.cos(s.angle) * r,
        s.height + Math.sin(life * Math.PI) * 2.5,
        s.cz + Math.sin(s.angle) * r
      );
      _dummy.scale.setScalar((1 - life) * 0.145);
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
      <meshBasicMaterial transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} />
    </instancedMesh>
  );
};

export const ParadeSystem: React.FC<ParadeSystemProps> = ({
  grid,
  paradeActive,
  timeOfDay,
  followParade,
  durationOverrideSec,
  telemetryRef,
  onParadePosition,
  onParadeProgress,
  onParadeComplete,
}) => {
  const night = timeOfDay === 'night';
  const { curve } = useMemo(() => computeParadeCurve(grid), [grid]);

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
      if (telemetryRef) {
        telemetryRef.current.active = false;
      }
    }
  }, [paradeActive, telemetryRef]);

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
    group.position.set(_pos.x, _pos.y + Math.abs(Math.sin(bobPhase)) * 0.022, _pos.z);
    _look.copy(_pos).add(_tan);
    group.lookAt(_look.x, group.position.y, _look.z);
  };

  useFrame(({ clock }, delta) => {
    if (!paradeActive || !curve) return;

    const totalLen = Math.max(curve.getLength(), 4);
    const stepSpacing = Math.min(1.08 / totalLen, 0.11);
    const finishU = 1 + stepSpacing * 3;
    const safeDelta = Math.min(delta, 0.1);

    if (!completedRef.current) {
      if (durationOverrideSec && durationOverrideSec > 0) {
        progressRef.current += (safeDelta * finishU) / durationOverrideSec;
      } else {
        const speedTilesPerSec = 1.65;
        progressRef.current += (safeDelta * speedTilesPerSec) / totalLen;
      }
    }

    const u = progressRef.current;

    orientGroup(santaRef.current, u, clock.elapsedTime * 6);
    orientGroup(elvesRef.current, u - stepSpacing * 0.95, clock.elapsedTime * 8);
    orientGroup(porvooRef.current, u - stepSpacing * 1.95, clock.elapsedTime * 4);
    orientGroup(floatRef.current, u - stepSpacing * 2.95, clock.elapsedTime * 5);

    if (wavingRef.current) {
      wavingRef.current.rotation.z = -0.45 + Math.sin(clock.elapsedTime * 8) * 0.5;
    }

    const clampedCamU = Math.min(Math.max(u, 0), 1);
    curve.getPointAt(clampedCamU, _pos);
    curve.getTangentAt(clampedCamU, _tan);

    if (telemetryRef) {
      telemetryRef.current.active = true;
      telemetryRef.current.u = clampedCamU;
      telemetryRef.current.x = _pos.x;
      telemetryRef.current.y = _pos.y;
      telemetryRef.current.z = _pos.z;
      telemetryRef.current.tx = _tan.x;
      telemetryRef.current.tz = _tan.z;
    }

    if (followParade && onParadePosition) {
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

// Articulated low-poly visitors in 5 fast Lambert instanced draw calls (torso, head, beanie, arms, legs)
// Strictly stays on off-road sidewalks & gardens, never entering Rua das Velas or Rio das Pedras
const MAX_VISITORS = 26;
const coatPalette = ['#dc2626', '#16a34a', '#eab308', '#2563eb', '#f97316', '#0ea5e9', '#be185d'];
const hatPalette = ['#ef4444', '#22c55e', '#fde047', '#38bdf8', '#f8fafc', '#fb7185'];
const skinPalette = ['#fde2c8', '#f5cba7', '#e0ac69', '#c68642', '#8d5524'];
const pantsPalette = ['#1e293b', '#334155', '#1e3a8a', '#3f2e21'];

function isSafeWalkTile(grid: Grid, gx: number, gy: number): boolean {
  const t = grid[gy]?.[gx];
  if (!t || t.isRiver) return false;
  return t.buildingType === BuildingType.None || t.buildingType === BuildingType.AtlanticGarden;
}

export const VisitorsSystem = ({
  tourists,
  grid,
  paradeActive,
  telemetryRef,
}: {
  tourists: number;
  grid: Grid;
  paradeActive: boolean;
  telemetryRef?: React.MutableRefObject<ParadeTelemetry>;
}) => {
  const agentCount = Math.min(Math.max(Math.floor(tourists / 10), 10), MAX_VISITORS);
  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const hatRef = useRef<THREE.InstancedMesh>(null);
  const armsRef = useRef<THREE.InstancedMesh>(null);
  const legsRef = useRef<THREE.InstancedMesh>(null);
  const cheerMeshRef = useRef<THREE.InstancedMesh>(null);
  const agentsState = useRef<Float32Array>(new Float32Array(0));
  const lastCheerSoundRef = useRef(0);

  const { walkableTiles, safeSet, neighborMap } = useMemo(() => {
    const sidewalkTiles: { x: number; y: number }[] = [];
    const innerTiles: { x: number; y: number }[] = [];
    const set = new Set<string>();
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    grid.forEach((row) =>
      row.forEach((t) => {
        if (!isSafeWalkTile(grid, t.x, t.y)) return;
        set.add(`${t.x},${t.y}`);
        const nearRoad = dirs.some(
          ([dx, dy]) => grid[t.y + dy]?.[t.x + dx]?.buildingType === BuildingType.Road
        );
        if (nearRoad) {
          sidewalkTiles.push({ x: t.x, y: t.y });
        } else {
          innerTiles.push({ x: t.x, y: t.y });
        }
      })
    );

    const ordered = [...sidewalkTiles, ...innerTiles];
    const nMap = new Map<string, { x: number; y: number }[]>();
    for (const tile of ordered) {
      const nbs: { x: number; y: number }[] = [];
      for (const [dx, dy] of dirs) {
        const nx = tile.x + dx;
        const ny = tile.y + dy;
        if (set.has(`${nx},${ny}`)) {
          nbs.push({ x: nx, y: ny });
        }
      }
      nMap.set(`${tile.x},${tile.y}`, nbs);
    }

    return { walkableTiles: ordered, safeSet: set, neighborMap: nMap };
  }, [grid]);

  useEffect(() => {
    if (walkableTiles.length === 0) return;

    const needsReset = agentsState.current.length !== MAX_VISITORS * 7;
    if (needsReset) {
      agentsState.current = new Float32Array(MAX_VISITORS * 7);
    }

    for (let i = 0; i < MAX_VISITORS; i++) {
      const idx = i * 7;
      const curGx = Math.round(agentsState.current[idx]);
      const curGy = Math.round(agentsState.current[idx + 1]);
      if (needsReset || !safeSet.has(`${curGx},${curGy}`)) {
        const start = walkableTiles[(i * 3) % walkableTiles.length];
        const nbs = neighborMap.get(`${start.x},${start.y}`);
        const next = nbs && nbs.length > 0 ? nbs[i % nbs.length] : start;
        const jitterX = ((i % 5) - 2) * 0.1;
        const jitterY = (((i * 3) % 5) - 2) * 0.1;
        agentsState.current[idx + 0] = start.x + jitterX;
        agentsState.current[idx + 1] = start.y + jitterY;
        agentsState.current[idx + 2] = next.x + jitterX * 0.8;
        agentsState.current[idx + 3] = next.y + jitterY * 0.8;
        agentsState.current[idx + 4] = 0.0085 + (i % 4) * 0.0022;
        agentsState.current[idx + 5] = i * 0.95;
        agentsState.current[idx + 6] = 0.92 + (i % 5) * 0.04;
      }
    }

    if (torsoRef.current && headRef.current && hatRef.current && armsRef.current && legsRef.current) {
      for (let i = 0; i < MAX_VISITORS; i++) {
        _color.set(coatPalette[i % coatPalette.length]);
        torsoRef.current.setColorAt(i, _color);
        armsRef.current.setColorAt(i * 2, _color);
        armsRef.current.setColorAt(i * 2 + 1, _color);

        _color.set(skinPalette[(i * 3) % skinPalette.length]);
        headRef.current.setColorAt(i, _color);

        _color.set(hatPalette[(i * 5 + 1) % hatPalette.length]);
        hatRef.current.setColorAt(i, _color);

        _color.set(pantsPalette[(i * 2) % pantsPalette.length]);
        legsRef.current.setColorAt(i * 2, _color);
        legsRef.current.setColorAt(i * 2 + 1, _color);
      }

      torsoRef.current.count = agentCount;
      headRef.current.count = agentCount;
      hatRef.current.count = agentCount;
      armsRef.current.count = agentCount * 2;
      legsRef.current.count = agentCount * 2;
      if (cheerMeshRef.current) cheerMeshRef.current.count = agentCount;

      [torsoRef.current, headRef.current, hatRef.current, armsRef.current, legsRef.current].forEach(
        (m) => {
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
        }
      );
    }
  }, [agentCount, walkableTiles, safeSet, neighborMap]);

  useFrame(({ clock }, delta) => {
    if (
      !torsoRef.current ||
      !headRef.current ||
      !hatRef.current ||
      !armsRef.current ||
      !legsRef.current ||
      agentsState.current.length === 0 ||
      walkableTiles.length === 0
    ) {
      return;
    }

    const t = clock.elapsedTime;
    const stepScale = delta > 0 ? Math.min(delta * 60, 2.5) : 1;
    const tel = telemetryRef?.current;
    const hasSanta = paradeActive && tel?.active;
    const sx = tel?.x ?? 0;
    const sz = tel?.z ?? 0;
    let excitedCount = 0;

    if (cheerMeshRef.current) {
      cheerMeshRef.current.visible = Boolean(hasSanta);
    }

    for (let i = 0; i < agentCount; i++) {
      const idx = i * 7;
      let x = agentsState.current[idx];
      let y = agentsState.current[idx + 1];
      let tx = agentsState.current[idx + 2];
      let ty = agentsState.current[idx + 3];
      const speed = agentsState.current[idx + 4] * stepScale;
      const phase = agentsState.current[idx + 5];
      const scale = agentsState.current[idx + 6];

      const dx = tx - x;
      const dy = ty - y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const [wx, , wz] = gridToWorld(x, y);
      const dSanta = hasSanta ? Math.hypot(sx - wx, sz - wz) : 99;
      const isWatchingParade = hasSanta && dSanta < 4.8;

      let isWalking = false;
      if (dist < 0.08) {
        const curGx = Math.round(x);
        const curGy = Math.round(y);
        const nbs = neighborMap.get(`${curGx},${curGy}`);
        if (nbs && nbs.length > 0) {
          const nextTile = nbs[Math.floor(Math.random() * nbs.length)];
          tx = nextTile.x + (Math.random() - 0.5) * 0.42;
          ty = nextTile.y + (Math.random() - 0.5) * 0.42;
        } else {
          tx = curGx + (Math.random() - 0.5) * 0.36;
          ty = curGy + (Math.random() - 0.5) * 0.36;
        }
        agentsState.current[idx + 2] = tx;
        agentsState.current[idx + 3] = ty;
      } else if (!isWatchingParade) {
        const nextX = x + (dx / dist) * speed;
        const nextY = y + (dy / dist) * speed;
        if (safeSet.has(`${Math.round(nextX)},${Math.round(nextY)}`)) {
          x = nextX;
          y = nextY;
          agentsState.current[idx] = x;
          agentsState.current[idx + 1] = y;
          isWalking = true;
        } else {
          // Turn back smoothly onto current safe tile if hitting edge of road or river
          agentsState.current[idx + 2] = Math.round(x);
          agentsState.current[idx + 3] = Math.round(y);
        }
      }

      const [curWx, , curWz] = gridToWorld(x, y);
      const groundY = -0.295;

      let yaw = dist > 0.001 ? Math.atan2(dx, dy) : 0;
      let hopY = 0;
      let legSwing = 0;
      let armSwingL = 0;
      let armSwingR = 0;
      let armOutL = -0.14;
      let armOutR = 0.14;
      let torsoTiltX = 0;
      let torsoRollZ = 0;
      let excited = 0;

      if (hasSanta && dSanta < 4.2) {
        excited = 1 - dSanta / 4.2;
        excitedCount++;
        yaw = Math.atan2(sx - curWx, sz - curWz);
        const jumpWave = Math.max(0, Math.sin(t * 9.5 + phase));
        hopY = jumpWave * (0.045 + excited * 0.095);
        const waveOsc = Math.sin(t * 14 + phase);
        armSwingL = -2.55;
        armSwingR = i % 2 === 0 ? -2.55 : -0.35 + Math.sin(t * 8 + phase) * 0.25;
        armOutL = -0.28 + waveOsc * 0.38;
        armOutR = i % 2 === 0 ? 0.28 - waveOsc * 0.38 : 0.22;
        legSwing = jumpWave * 0.32;
        torsoTiltX = -0.06;
        torsoRollZ = waveOsc * 0.08 * excited;
      } else if (isWatchingParade) {
        yaw = Math.atan2(sx - curWx, sz - curWz);
        const idleBreath = Math.sin(t * 2.4 + phase);
        hopY = Math.max(0, idleBreath) * 0.006;
        armSwingL = -0.08 + idleBreath * 0.05;
        armSwingR = -0.08 - idleBreath * 0.05;
      } else if (isWalking) {
        const stride = Math.sin(t * 9.5 + phase);
        legSwing = stride * 0.62;
        armSwingL = -stride * 0.48;
        armSwingR = stride * 0.48;
        hopY = Math.abs(stride) * 0.014;
        torsoTiltX = 0.06;
        torsoRollZ = stride * 0.045;
      }

      _personRoot.position.set(curWx, groundY + hopY, curWz);
      _personRoot.rotation.set(torsoTiltX, yaw, torsoRollZ);
      _personRoot.scale.setScalar(scale);
      _personRoot.updateMatrix();

      // 1. Torso
      _limbLocal.position.set(0, 0.084, 0);
      _limbLocal.rotation.set(0, 0, 0);
      _limbLocal.scale.set(0.072, 0.094, 0.046);
      _limbLocal.updateMatrix();
      _dummy.matrix.copy(_personRoot.matrix).multiply(_limbLocal.matrix);
      torsoRef.current.setMatrixAt(i, _dummy.matrix);

      // 2. Head
      _limbLocal.position.set(0, 0.214, 0);
      _limbLocal.rotation.set(excited > 0.2 ? -0.15 : 0, 0, 0);
      _limbLocal.scale.setScalar(0.036);
      _limbLocal.updateMatrix();
      _dummy.matrix.copy(_personRoot.matrix).multiply(_limbLocal.matrix);
      headRef.current.setMatrixAt(i, _dummy.matrix);

      // 3. Festive Winter Beanie
      _limbLocal.position.set(0, 0.255, -0.004);
      _limbLocal.rotation.set(-0.12, 0, 0);
      _limbLocal.scale.set(0.037, 0.046, 0.037);
      _limbLocal.updateMatrix();
      _dummy.matrix.copy(_personRoot.matrix).multiply(_limbLocal.matrix);
      hatRef.current.setMatrixAt(i, _dummy.matrix);

      // 4. Left & Right Arms (pivoted at shoulders)
      _limbLocal.position.set(-0.05, 0.172, 0);
      _limbLocal.rotation.set(armSwingL, 0, armOutL);
      _limbLocal.scale.set(0.023, 0.082, 0.023);
      _limbLocal.updateMatrix();
      _dummy.matrix.copy(_personRoot.matrix).multiply(_limbLocal.matrix);
      armsRef.current.setMatrixAt(i * 2, _dummy.matrix);

      _limbLocal.position.set(0.05, 0.172, 0);
      _limbLocal.rotation.set(armSwingR, 0, armOutR);
      _limbLocal.scale.set(0.023, 0.082, 0.023);
      _limbLocal.updateMatrix();
      _dummy.matrix.copy(_personRoot.matrix).multiply(_limbLocal.matrix);
      armsRef.current.setMatrixAt(i * 2 + 1, _dummy.matrix);

      // 5. Left & Right Legs (pivoted at hips)
      _limbLocal.position.set(-0.02, 0.088, 0);
      _limbLocal.rotation.set(legSwing, 0, 0);
      _limbLocal.scale.set(0.027, 0.088, 0.027);
      _limbLocal.updateMatrix();
      _dummy.matrix.copy(_personRoot.matrix).multiply(_limbLocal.matrix);
      legsRef.current.setMatrixAt(i * 2, _dummy.matrix);

      _limbLocal.position.set(0.02, 0.088, 0);
      _limbLocal.rotation.set(-legSwing, 0, 0);
      _limbLocal.scale.set(0.027, 0.088, 0.027);
      _limbLocal.updateMatrix();
      _dummy.matrix.copy(_personRoot.matrix).multiply(_limbLocal.matrix);
      legsRef.current.setMatrixAt(i * 2 + 1, _dummy.matrix);

      if (cheerMeshRef.current && hasSanta) {
        if (excited > 0.1) {
          const sparkLife = (t * 2.4 + phase) % 1;
          _dummy.position.set(
            curWx + Math.sin(t * 10 + phase) * 0.09,
            0.03 + hopY + sparkLife * (0.42 + excited * 0.35),
            curWz + Math.cos(t * 9 + phase) * 0.09
          );
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar((1 - sparkLife * 0.55) * (0.034 + excited * 0.026));
          _dummy.updateMatrix();
          cheerMeshRef.current.setMatrixAt(i, _dummy.matrix);
          _color.set(i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#fb7185' : '#38bdf8');
          cheerMeshRef.current.setColorAt(i, _color);
        } else {
          _dummy.position.set(curWx, -5, curWz);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(0.0001);
          _dummy.updateMatrix();
          cheerMeshRef.current.setMatrixAt(i, _dummy.matrix);
        }
      }
    }

    torsoRef.current.instanceMatrix.needsUpdate = true;
    headRef.current.instanceMatrix.needsUpdate = true;
    hatRef.current.instanceMatrix.needsUpdate = true;
    armsRef.current.instanceMatrix.needsUpdate = true;
    legsRef.current.instanceMatrix.needsUpdate = true;

    if (cheerMeshRef.current && hasSanta) {
      cheerMeshRef.current.instanceMatrix.needsUpdate = true;
      if (cheerMeshRef.current.instanceColor) {
        cheerMeshRef.current.instanceColor.needsUpdate = true;
      }
      if (excitedCount >= 3 && t - lastCheerSoundRef.current > 3.6) {
        lastCheerSoundRef.current = t;
        soundEngine.playCrowdCheer();
      }
    }
  });

  if (agentCount === 0) return null;

  return (
    <>
      <instancedMesh ref={torsoRef} args={[torsoPivotGeo, undefined, MAX_VISITORS]} frustumCulled={false}>
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[visitorHeadGeo, undefined, MAX_VISITORS]} frustumCulled={false}>
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={hatRef} args={[visitorHatGeo, undefined, MAX_VISITORS]} frustumCulled={false}>
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={armsRef} args={[limbPivotGeo, undefined, MAX_VISITORS * 2]} frustumCulled={false}>
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={legsRef} args={[limbPivotGeo, undefined, MAX_VISITORS * 2]} frustumCulled={false}>
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={cheerMeshRef} args={[sphereGeo, undefined, MAX_VISITORS]} frustumCulled={false}>
        <meshBasicMaterial transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>
    </>
  );
};

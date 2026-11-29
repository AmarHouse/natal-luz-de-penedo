/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BuildingType, Grid, TimeOfDay } from '../../types';
import { GRID_SIZE, PORVOO_COLORS } from '../../constants';
import { FestiveHalo } from './ShowtimeEffects';
import {
  getChristmasAtlasMaterial,
  getChristmasAtlasMaterialTransparent,
  setChristmasAtlasNight,
  useChristmasPackModel,
} from './ChristmasPackAssets';

const _snowDummy = new THREE.Object3D();

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
const coneGeo = new THREE.ConeGeometry(1, 1, 6);
const sphereGeo = new THREE.SphereGeometry(1, 8, 8);
const torusGeo = new THREE.TorusGeometry(1, 0.25, 6, 12);
const tunnelArcGeo = new THREE.TorusGeometry(0.47, 0.02, 6, 20, Math.PI);
const archHalfGeo = new THREE.TorusGeometry(0.45, 0.024, 6, 18, Math.PI);

function createGableRoofGeo(width: number, height: number, depth: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(0, height);
  shape.lineTo(width / 2, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

const porvooRoofGeo = createGableRoofGeo(0.84, 0.42, 0.78);
const santaRoofGeo = createGableRoofGeo(1.14, 0.56, 1.0);
const workshopRoofGeo = createGableRoofGeo(0.92, 0.44, 0.84);

const stdMatPool = new Map<string, THREE.MeshStandardMaterial>();
function getStdMat(
  color: string,
  roughness = 0.75,
  metalness = 0,
  flatShading = false,
  emissive = '#000000',
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}|${metalness}|${flatShading ? 1 : 0}|${emissive}|${emissiveIntensity}`;
  let mat = stdMatPool.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      flatShading,
      emissive,
      emissiveIntensity,
    });
    stdMatPool.set(key, mat);
  }
  return mat;
}

const CozySmoke = ({ position }: { position: [number, number, number] }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    ref.current.children.forEach((c, idx) => {
      const p = (t * 0.45 + idx * 0.33) % 1;
      c.position.y = p * 0.75;
      c.position.x = Math.sin(t * 1.5 + idx) * 0.05;
      c.scale.setScalar(0.06 + p * 0.1);
      const mat = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (mat) mat.opacity = (1 - p) * 0.45;
    });
  });

  return (
    <group ref={ref} position={position}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} geometry={sphereGeo}>
          <meshStandardMaterial color="#f1f5f9" transparent opacity={0.4} roughness={1} />
        </mesh>
      ))}
    </group>
  );
};

const windowFrameMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
const windowGlassDayMat = new THREE.MeshStandardMaterial({
  color: '#bfdbfe',
  emissive: '#fef3c7',
  emissiveIntensity: 0.22,
  roughness: 0.2,
});
const windowGlassNightWarmMat = new THREE.MeshStandardMaterial({
  color: '#fde68a',
  emissive: '#fde68a',
  emissiveIntensity: 2.2,
  roughness: 0.2,
});
const windowGlassNightGoldMat = new THREE.MeshStandardMaterial({
  color: '#fcd34d',
  emissive: '#fcd34d',
  emissiveIntensity: 2.35,
  roughness: 0.2,
});

const WarmWindow = ({
  position,
  scale,
  night,
  color = '#fde68a',
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  scale: [number, number, number];
  night: boolean;
  color?: string;
  rotation?: [number, number, number];
}) => {
  const glassMat = !night
    ? windowGlassDayMat
    : color === '#fcd34d'
    ? windowGlassNightGoldMat
    : windowGlassNightWarmMat;

  return (
    <group position={position} rotation={rotation}>
      <mesh
        geometry={boxGeo}
        scale={[scale[0] + 0.04, scale[1] + 0.04, scale[2] * 0.7]}
        material={windowFrameMat}
      />
      <mesh
        geometry={boxGeo}
        position={[0, 0, scale[2] * 0.25]}
        scale={scale}
        material={glassMat}
      />
    </group>
  );
};

const FAIRY_BULB_PALETTE = [
  '#fde047',
  '#ef4444',
  '#22c55e',
  '#38bdf8',
  '#fb923c',
  '#f8fafc',
  '#fb7185',
  '#4ade80',
  '#fef9c3',
] as const;

const bulbBaseColors: Record<string, THREE.Color> = {};
const bulbDayMaterials: Record<string, THREE.MeshBasicMaterial> = {};
const bulbNightMaterials: Record<string, THREE.MeshBasicMaterial> = {};

FAIRY_BULB_PALETTE.forEach((hex) => {
  bulbBaseColors[hex] = new THREE.Color(hex);
  bulbDayMaterials[hex] = new THREE.MeshBasicMaterial({ color: hex });
  bulbNightMaterials[hex] = new THREE.MeshBasicMaterial({ color: hex });
});

function getSharedBulbMaterial(hex: string, night: boolean): THREE.MeshBasicMaterial {
  const pool = night ? bulbNightMaterials : bulbDayMaterials;
  if (!pool[hex]) {
    bulbBaseColors[hex] = new THREE.Color(hex);
    bulbDayMaterials[hex] = new THREE.MeshBasicMaterial({ color: hex });
    bulbNightMaterials[hex] = new THREE.MeshBasicMaterial({ color: hex });
  }
  return pool[hex];
}

const starOuterNightMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
const starOuterDayMat = new THREE.MeshBasicMaterial({ color: '#eab308' });
const starInnerNightMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
const starInnerDayMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
const wreathGreenMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.8 });
const wreathBerryMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 });

// Single village-wide twinkle & Showtime wave controller replacing dozens of individual loops
export const SharedFestivalLightAnimator: React.FC<{ night: boolean; showtime?: boolean }> = ({
  night,
  showtime = false,
}) => {
  useEffect(() => {
    setChristmasAtlasNight(night, showtime);
  }, [night, showtime]);

  useFrame(({ clock }) => {
    if (!night) return;
    const t = clock.elapsedTime;
    const keys = Object.keys(bulbNightMaterials);
    const speed = showtime ? 6.2 : 3.4;
    const amp = showtime ? 0.35 : 0.18;
    const baseLevel = showtime ? 1.05 : 0.92;
    for (let i = 0; i < keys.length; i++) {
      const hex = keys[i];
      const base = bulbBaseColors[hex];
      const mat = bulbNightMaterials[hex];
      if (!base || !mat) continue;
      const pulse = baseLevel + amp * Math.sin(t * speed + i * 1.45);
      mat.color.copy(base).multiplyScalar(pulse);
    }
  });
  return null;
};

const FairyLightsRow = ({
  positions,
  night,
  phaseOffset = 0,
  colors = ['#fde047', '#ef4444', '#22c55e', '#38bdf8'],
  bulbScale = 0.032,
}: {
  positions: [number, number, number][];
  night: boolean;
  phaseOffset?: number;
  colors?: string[];
  bulbScale?: number;
}) => {
  const offset = Math.floor(phaseOffset) % colors.length;
  return (
    <group>
      {positions.map((pos, i) => {
        const col = colors[(i + offset) % colors.length];
        return (
          <mesh
            key={i}
            position={pos}
            geometry={sphereGeo}
            scale={bulbScale}
            material={getSharedBulbMaterial(col, night)}
          />
        );
      })}
    </group>
  );
};

const Wreath = ({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) => (
  <group position={position} rotation={rotation}>
    <mesh geometry={torusGeo} scale={0.07} material={wreathGreenMat} />
    <mesh geometry={sphereGeo} position={[0, -0.06, 0.02]} scale={0.028} material={wreathBerryMat} />
  </group>
);

const GlowingStar = ({
  position,
  scale = 1,
  night,
}: {
  position: [number, number, number];
  scale?: number;
  night: boolean;
}) => {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = clock.elapsedTime * 1.2;
    }
  });

  return (
    <group ref={ref} position={position} scale={scale}>
      <mesh
        geometry={boxGeo}
        scale={[0.14, 0.14, 0.04]}
        rotation={[0, 0, Math.PI / 4]}
        material={night ? starOuterNightMat : starOuterDayMat}
      />
      <mesh
        geometry={boxGeo}
        scale={[0.14, 0.14, 0.04]}
        material={night ? starInnerNightMat : starInnerDayMat}
      />
    </group>
  );
};

interface PenedoModelProps {
  type: BuildingType;
  level: 1 | 2 | 3;
  variant: number;
  x: number;
  y: number;
  grid?: Grid;
  timeOfDay: TimeOfDay;
  showtime?: boolean;
  hasArch?: boolean;
  hasTunnel?: boolean;
  transparent?: boolean;
  opacity?: number;
}

export const PenedoModel: React.FC<PenedoModelProps> = React.memo(
  ({
    type,
    level,
    variant,
    x,
    y,
    grid,
    timeOfDay,
    showtime = false,
    hasArch,
    hasTunnel,
    transparent = false,
    opacity = 1,
  }) => {
    const isNight = timeOfDay === 'night';
    const hash = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
    const dirRotation =
      type === BuildingType.SantaHouse ||
      type === BuildingType.Road ||
      type === BuildingType.LightArch ||
      type === BuildingType.LightTunnel
        ? 0
        : (Math.floor(hash * 4) * Math.PI) / 2;

    const porvooHex = PORVOO_COLORS[variant % PORVOO_COLORS.length];
    const sharedMatProps = { transparent, opacity };
    const baseY = -0.28;

    // Determine street orientation for LightArch & LightTunnel
    const alignAlongX = useMemo(() => {
      if (!grid) return true;
      const leftRoad = x > 0 && grid[y][x - 1].buildingType === BuildingType.Road;
      const rightRoad = x < GRID_SIZE - 1 && grid[y][x + 1].buildingType === BuildingType.Road;
      const upRoad = y > 0 && grid[y - 1][x].buildingType === BuildingType.Road;
      const downRoad = y < GRID_SIZE - 1 && grid[y + 1][x].buildingType === BuildingType.Road;
      // If horizontal road, align tunnel along X (rotate Y by Math.PI/2 so arches span across Z!)
      if (leftRoad || rightRoad) return true;
      if (upRoad || downRoad) return false;
      return true;
    }, [grid, x, y]);

    if (type === BuildingType.Road) {
      return (
        <>
          {hasTunnel && (
            <LightTunnelMesh
              baseY={baseY}
              level={level}
              night={isNight}
              showtime={showtime}
              alignAlongX={alignAlongX}
              {...sharedMatProps}
            />
          )}
          {hasArch && !hasTunnel && (
            <LightArchMesh
              baseY={baseY}
              level={level}
              night={isNight}
              alignAlongX={alignAlongX}
              {...sharedMatProps}
            />
          )}
        </>
      );
    }

    return (
      <group position={[0, baseY, 0]} rotation={[0, dirRotation, 0]}>
        {type === BuildingType.SantaHouse && (
          <SantaHouseMesh level={level} night={isNight} showtime={showtime} {...sharedMatProps} />
        )}
        {type === BuildingType.PorvooHouse && (
          <PorvooHouseMesh
            wallColor={porvooHex}
            level={level}
            night={isNight}
            phase={hash * 6}
            {...sharedMatProps}
          />
        )}
        {type === BuildingType.ChocolateShop && (
          <ChocolateShopMesh level={level} night={isNight} phase={hash * 6} {...sharedMatProps} />
        )}
        {type === BuildingType.SerraLodge && (
          <SerraLodgeMesh level={level} night={isNight} phase={hash * 6} {...sharedMatProps} />
        )}
        {type === BuildingType.FinnishStage && (
          <FinnishStageMesh level={level} night={isNight} {...sharedMatProps} />
        )}
        {type === BuildingType.ToyWorkshop && (
          <ToyWorkshopMesh level={level} night={isNight} phase={hash * 6} {...sharedMatProps} />
        )}
        {type === BuildingType.ChristmasTree && (
          <ChristmasTreeMesh level={level} night={isNight} showtime={showtime} phase={hash * 6} {...sharedMatProps} />
        )}
        {type === BuildingType.LightArch && (
          <LightArchMesh baseY={0} level={level} night={isNight} alignAlongX={alignAlongX} {...sharedMatProps} />
        )}
        {type === BuildingType.LightTunnel && (
          <LightTunnelMesh baseY={0} level={level} night={isNight} showtime={showtime} alignAlongX={alignAlongX} {...sharedMatProps} />
        )}
        {type === BuildingType.SnowCannon && (
          <SnowCannonMesh level={level} night={isNight} isPreview={transparent} {...sharedMatProps} />
        )}
        {type === BuildingType.LightFountain && (
          <LightFountainMesh level={level} night={isNight} {...sharedMatProps} />
        )}
        {type === BuildingType.GiantStar && (
          <GiantStarMesh level={level} night={isNight} showtime={showtime} {...sharedMatProps} />
        )}
        {type === BuildingType.SnowmanDisplay && (
          <SnowmanDisplayMesh level={level} night={isNight} {...sharedMatProps} />
        )}
        {type === BuildingType.LampPost && (
          <LampPostMesh level={level} night={isNight} {...sharedMatProps} />
        )}
        {type === BuildingType.SleighDisplay && (
          <SleighDisplayMesh level={level} night={isNight} {...sharedMatProps} />
        )}
        {type === BuildingType.AtlanticGarden && (
          <AtlanticGardenMesh level={level} night={isNight} variant={variant} {...sharedMatProps} />
        )}
      </group>
    );
  }
);

// 1. A CASA DO PAPAI NOEL (Marco Real Monumental de Penedo)
const SantaHouseMesh = ({
  level,
  night,
  showtime = false,
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
  showtime?: boolean;
  transparent?: boolean;
  opacity?: number;
}) => {
  const eaveLights: [number, number, number][] = [
    [-0.5, 0.74, 0.49],
    [-0.25, 0.74, 0.49],
    [0, 0.74, 0.49],
    [0.25, 0.74, 0.49],
    [0.5, 0.74, 0.49],
    [-0.5, 0.74, -0.52],
    [0, 0.74, -0.52],
    [0.5, 0.74, -0.52],
  ];

  return (
    <group>
      {/* Grand stone & timber terrace */}
      <mesh
        castShadow
        receiveShadow
        geometry={boxGeo}
        position={[0, 0.06, 0]}
        scale={[1.04, 0.12, 1.02]}
        material={transparent ? undefined : getStdMat('#78350f', 0.9, 0, false, night ? '#78350f' : '#000000', night ? 0.18 : 0)}
      >
        {transparent && <meshStandardMaterial color="#78350f" roughness={0.9} transparent opacity={opacity} />}
      </mesh>
      <mesh
        receiveShadow
        geometry={boxGeo}
        position={[0, 0.13, 0.44]}
        scale={[0.56, 0.04, 0.24]}
        material={transparent ? undefined : getStdMat('#cbd5e1', 0.85, 0, false, night ? '#94a3b8' : '#000000', night ? 0.18 : 0)}
      >
        {transparent && <meshStandardMaterial color="#cbd5e1" roughness={0.85} transparent opacity={opacity} />}
      </mesh>

      {/* Main 2-story Finnish Red Lodge */}
      <mesh
        castShadow
        receiveShadow
        geometry={boxGeo}
        position={[0, 0.44, -0.05]}
        scale={[0.96, 0.62, 0.84]}
        material={transparent ? undefined : getStdMat('#b91c1c', 0.72, 0, false, night ? '#b91c1c' : '#000000', night ? 0.28 : 0)}
      >
        {transparent && <meshStandardMaterial color="#b91c1c" roughness={0.72} transparent opacity={opacity} />}
      </mesh>

      {/* Upper timber dormer / balcony */}
      <mesh
        castShadow
        receiveShadow
        geometry={boxGeo}
        position={[0, 0.88, 0.12]}
        scale={[0.5, 0.34, 0.42]}
        material={transparent ? undefined : getStdMat('#991b1b', 0.7, 0, false, night ? '#991b1b' : '#000000', night ? 0.28 : 0)}
      >
        {transparent && <meshStandardMaterial color="#991b1b" roughness={0.7} transparent opacity={opacity} />}
      </mesh>

      {/* White Nordic corner trims */}
      {[-0.47, 0.47].map((cx) =>
        [-0.45, 0.35].map((cz) => (
          <mesh
            key={`${cx}-${cz}`}
            geometry={boxGeo}
            position={[cx, 0.44, cz]}
            scale={[0.06, 0.64, 0.06]}
            material={getStdMat('#f8fafc', 0.55, 0, false, night ? '#e2e8f0' : '#000000', night ? 0.2 : 0)}
          />
        ))
      )}

      {/* Grand Gable Roof with snow trim */}
      <mesh
        castShadow
        receiveShadow
        geometry={santaRoofGeo}
        position={[0, 0.74, -0.05]}
        material={transparent ? undefined : getStdMat('#334155', 0.68, 0, false, night ? '#334155' : '#000000', night ? 0.24 : 0)}
      >
        {transparent && <meshStandardMaterial color="#334155" roughness={0.68} transparent opacity={opacity} />}
      </mesh>
      <mesh geometry={boxGeo} position={[0, 0.75, 0.45]} scale={[1.08, 0.05, 0.06]} material={getStdMat('#f8fafc', 0.45, 0, false, night ? '#dbeafe' : '#000000', night ? 0.24 : 0)} />

      {/* Porch Roof & Candy-Cane Pillars */}
      <mesh castShadow receiveShadow geometry={boxGeo} position={[0, 0.56, 0.44]} scale={[0.84, 0.06, 0.24]} material={getStdMat('#7f1d1d', 0.68, 0, false, night ? '#7f1d1d' : '#000000', night ? 0.26 : 0)} />
      {[-0.34, 0.34].map((px) => (
        <group key={px} position={[px, 0.32, 0.5]}>
          <mesh
            geometry={cylGeo}
            scale={[0.04, 0.46, 0.04]}
            material={getStdMat('#f8fafc', 0.75, 0, false, '#fee2e2', night ? 0.55 : 0.05)}
          />
          <mesh
            geometry={torusGeo}
            position={[0, 0.08, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={0.045}
            material={getStdMat('#dc2626')}
          />
          <mesh
            geometry={torusGeo}
            position={[0, -0.08, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={0.045}
            material={getStdMat('#dc2626')}
          />
        </group>
      ))}

      {/* Grand Arched Doorway + Wreath + Golden Marquee Sign */}
      <mesh geometry={boxGeo} position={[0, 0.3, 0.375]} scale={[0.22, 0.36, 0.03]} material={getStdMat('#451a03', 0.65)} />
      <Wreath position={[0, 0.36, 0.4]} />
      <mesh geometry={boxGeo} position={[0, 0.62, 0.56]} scale={[0.52, 0.1, 0.04]} material={getStdMat('#15803d', 0.6)} />
      <mesh
        geometry={boxGeo}
        position={[0, 0.62, 0.585]}
        scale={[0.46, 0.05, 0.015]}
        material={getStdMat('#fde047', 0.5, 0, false, '#f59e0b', night ? 2.4 : 0.5)}
      />

      {/* Illuminated Windows on ALL 4 Sides (Ground + Dormer) */}
      <WarmWindow position={[-0.28, 0.38, 0.375]} scale={[0.16, 0.17, 0.03]} night={night} />
      <WarmWindow position={[0.28, 0.38, 0.375]} scale={[0.16, 0.17, 0.03]} night={night} />
      <WarmWindow position={[-0.28, 0.38, -0.475]} scale={[0.16, 0.17, 0.03]} rotation={[0, Math.PI, 0]} night={night} />
      <WarmWindow position={[0, 0.38, -0.475]} scale={[0.18, 0.17, 0.03]} rotation={[0, Math.PI, 0]} night={night} color="#fcd34d" />
      <WarmWindow position={[0.28, 0.38, -0.475]} scale={[0.16, 0.17, 0.03]} rotation={[0, Math.PI, 0]} night={night} />
      <WarmWindow position={[0.485, 0.38, -0.22]} scale={[0.16, 0.17, 0.03]} rotation={[0, Math.PI / 2, 0]} night={night} />
      <WarmWindow position={[0.485, 0.38, 0.14]} scale={[0.16, 0.17, 0.03]} rotation={[0, Math.PI / 2, 0]} night={night} />
      <WarmWindow position={[-0.485, 0.38, -0.22]} scale={[0.16, 0.17, 0.03]} rotation={[0, -Math.PI / 2, 0]} night={night} />
      <WarmWindow position={[-0.485, 0.38, 0.14]} scale={[0.16, 0.17, 0.03]} rotation={[0, -Math.PI / 2, 0]} night={night} />
      <WarmWindow position={[0, 0.94, 0.335]} scale={[0.22, 0.16, 0.03]} night={night} />
      <WarmWindow position={[0.255, 0.94, 0.12]} scale={[0.16, 0.14, 0.03]} rotation={[0, Math.PI / 2, 0]} night={night} />
      <WarmWindow position={[-0.255, 0.94, 0.12]} scale={[0.16, 0.14, 0.03]} rotation={[0, -Math.PI / 2, 0]} night={night} />

      {/* Presents & Santa's Red Mailbox */}
      <mesh geometry={boxGeo} position={[0.42, 0.21, 0.48]} scale={[0.09, 0.18, 0.09]} material={getStdMat('#dc2626', 0.45)} />
      <mesh geometry={boxGeo} position={[-0.4, 0.17, 0.48]} scale={[0.1, 0.1, 0.1]} material={getStdMat('#16a34a', 0.45)} />
      <mesh geometry={boxGeo} position={[-0.31, 0.16, 0.5]} scale={[0.08, 0.08, 0.08]} material={getStdMat('#fbbf24', 0.4)} />

      {/* Tall Stone Chimney & Smoke */}
      <mesh castShadow geometry={boxGeo} position={[-0.32, 0.98, -0.22]} scale={[0.18, 0.6, 0.18]} material={getStdMat('#57534e', 0.95)} />
      <CozySmoke position={[-0.32, 1.3, -0.22]} />

      {/* Level 2: Eave Fairy Lights + Twin Lit Pines */}
      {level >= 2 && (
        <>
          <FairyLightsRow positions={eaveLights} night={night} bulbScale={0.036} />
          {[-0.46, 0.46].map((tx) => (
            <group key={tx} position={[tx, 0.12, 0.48]}>
              <mesh
                geometry={coneGeo}
                position={[0, 0.15, 0]}
                scale={[0.1, 0.28, 0.1]}
                material={getStdMat('#15803d', 0.75, 0, false, '#22c55e', night ? 0.55 : 0.05)}
              />
              <mesh
                geometry={sphereGeo}
                position={[0, 0.31, 0]}
                scale={0.032}
                material={getStdMat('#fde047', 0.5, 0, false, '#f59e0b', night ? 2.4 : 0.6)}
              />
            </group>
          ))}
        </>
      )}

      {/* Level 3: Monumental Crystal Ridge & Giant Rotating Star */}
      {level >= 3 && (
        <>
          <GlowingStar position={[0, 1.54, -0.05]} scale={1.7} night={night} />
          {showtime && night && !transparent && (
            <FestiveHalo position={[0, 1.54, -0.05]} color="#fde047" scale={0.95} opacity={0.55} />
          )}
          <mesh
            geometry={boxGeo}
            position={[0, 1.31, -0.05]}
            scale={[0.05, 0.05, 1.02]}
            material={getStdMat('#fde047', 0.5, 0, false, '#f59e0b', night ? 2.5 : 0.6)}
          />
          <mesh
            geometry={boxGeo}
            position={[0, 1.07, 0.12]}
            scale={[0.52, 0.04, 0.44]}
            material={getStdMat('#fde047', 0.5, 0, false, '#f59e0b', night ? 1.8 : 0.3)}
          />
        </>
      )}
    </group>
  );
};

// 2. CASINHA COLORIDA DE PORVOO
const PorvooHouseMesh = ({
  wallColor,
  level,
  night,
  phase,
  transparent,
  opacity,
}: {
  wallColor: string;
  level: 1 | 2 | 3;
  night: boolean;
  phase: number;
  transparent?: boolean;
  opacity?: number;
}) => {
  const eaveLights: [number, number, number][] = [
    [-0.34, 0.56, 0.39],
    [-0.17, 0.56, 0.39],
    [0, 0.56, 0.39],
    [0.17, 0.56, 0.39],
    [0.34, 0.56, 0.39],
  ];

  return (
    <group>
      <mesh
        castShadow
        receiveShadow
        geometry={boxGeo}
        position={[0, 0.05, 0]}
        scale={[0.78, 0.1, 0.76]}
        material={transparent ? undefined : getStdMat('#64748b', 0.9, 0, false, night ? '#475569' : '#000000', night ? 0.16 : 0)}
      >
        {transparent && <meshStandardMaterial color="#64748b" roughness={0.9} transparent opacity={opacity} />}
      </mesh>
      <mesh
        castShadow
        receiveShadow
        geometry={boxGeo}
        position={[0, 0.33, 0]}
        scale={[0.74, 0.48, 0.7]}
        material={transparent ? undefined : getStdMat(wallColor, 0.72, 0, false, night ? wallColor : '#000000', night ? 0.28 : 0)}
      >
        {transparent && <meshStandardMaterial color={wallColor} roughness={0.72} transparent opacity={opacity} />}
      </mesh>
      {[-0.35, 0.35].map((cx) =>
        [-0.33, 0.33].map((cz) => (
          <mesh key={`${cx}-${cz}`} geometry={boxGeo} position={[cx, 0.33, cz]} scale={[0.04, 0.48, 0.04]} material={getStdMat('#f8fafc', 0.65, 0, false, night ? '#e2e8f0' : '#000000', night ? 0.18 : 0)} />
        ))
      )}
      <mesh
        castShadow
        receiveShadow
        geometry={porvooRoofGeo}
        position={[0, 0.56, 0]}
        material={transparent ? undefined : getStdMat('#3b495e', 0.75, 0, false, night ? '#3b495e' : '#000000', night ? 0.24 : 0)}
      >
        {transparent && <meshStandardMaterial color="#3b495e" roughness={0.75} transparent opacity={opacity} />}
      </mesh>
      <WarmWindow position={[-0.18, 0.35, 0.355]} scale={[0.14, 0.16, 0.03]} night={night} />
      <WarmWindow position={[0.18, 0.35, 0.355]} scale={[0.14, 0.16, 0.03]} night={night} />
      <WarmWindow position={[0, 0.72, 0.39]} scale={[0.11, 0.11, 0.03]} night={night} />
      <WarmWindow position={[-0.18, 0.35, -0.355]} scale={[0.14, 0.16, 0.03]} rotation={[0, Math.PI, 0]} night={night} />
      <WarmWindow position={[0.18, 0.35, -0.355]} scale={[0.14, 0.16, 0.03]} rotation={[0, Math.PI, 0]} night={night} />
      <WarmWindow position={[0, 0.72, -0.39]} scale={[0.11, 0.11, 0.03]} rotation={[0, Math.PI, 0]} night={night} />
      <WarmWindow position={[0.375, 0.35, -0.15]} scale={[0.14, 0.16, 0.03]} rotation={[0, Math.PI / 2, 0]} night={night} />
      <WarmWindow position={[0.375, 0.35, 0.15]} scale={[0.14, 0.16, 0.03]} rotation={[0, Math.PI / 2, 0]} night={night} />
      <WarmWindow position={[-0.375, 0.35, -0.15]} scale={[0.14, 0.16, 0.03]} rotation={[0, -Math.PI / 2, 0]} night={night} />
      <WarmWindow position={[-0.375, 0.35, 0.15]} scale={[0.14, 0.16, 0.03]} rotation={[0, -Math.PI / 2, 0]} night={night} />
      <mesh geometry={boxGeo} position={[0, 0.22, 0.355]} scale={[0.12, 0.24, 0.03]} material={getStdMat('#78350f', 0.7)} />

      {level >= 2 && (
        <>
          <Wreath position={[0, 0.26, 0.38]} />
          <FairyLightsRow positions={eaveLights} night={night} phaseOffset={phase} />
        </>
      )}
      {level >= 3 && (
        <>
          <GlowingStar position={[0, 1.08, 0]} scale={0.9} night={night} />
          <FairyLightsRow
            positions={[
              [-0.38, 0.58, -0.39],
              [0, 0.99, 0.39],
              [0.38, 0.58, -0.39],
            ]}
            night={night}
            phaseOffset={phase + 1.5}
          />
        </>
      )}
    </group>
  );
};

// 3. CHOCOLATERIA ARTESANAL
const ChocolateShopMesh = ({
  level,
  night,
  phase,
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
  phase: number;
  transparent?: boolean;
  opacity?: number;
}) => (
  <group>
    <mesh
      castShadow
      receiveShadow
      geometry={boxGeo}
      position={[0, 0.05, 0]}
      scale={[0.84, 0.1, 0.8]}
      material={transparent ? undefined : getStdMat('#57534e', 0.9, 0, false, night ? '#57534e' : '#000000', night ? 0.16 : 0)}
    >
      {transparent && <meshStandardMaterial color="#57534e" roughness={0.9} transparent opacity={opacity} />}
    </mesh>
    <mesh
      castShadow
      receiveShadow
      geometry={boxGeo}
      position={[0, 0.35, 0]}
      scale={[0.78, 0.5, 0.72]}
      material={transparent ? undefined : getStdMat('#f5ebd6', 0.75, 0, false, night ? '#e7d5b4' : '#000000', night ? 0.22 : 0)}
    >
      {transparent && <meshStandardMaterial color="#f5ebd6" roughness={0.75} transparent opacity={opacity} />}
    </mesh>
    <mesh
      castShadow
      receiveShadow
      geometry={porvooRoofGeo}
      position={[0, 0.59, 0]}
      material={transparent ? undefined : getStdMat('#6b341a', 0.7, 0, false, night ? '#6b341a' : '#000000', night ? 0.28 : 0)}
    >
      {transparent && <meshStandardMaterial color="#6b341a" roughness={0.7} transparent opacity={opacity} />}
    </mesh>
    <mesh
      geometry={boxGeo}
      position={[0, 0.37, 0.44]}
      rotation={[0.35, 0, 0]}
      scale={[0.72, 0.05, 0.22]}
      material={getStdMat('#b91c1c', 0.6, 0, false, night ? '#b91c1c' : '#000000', night ? 0.28 : 0)}
    />
    <WarmWindow position={[0, 0.24, 0.365]} scale={[0.52, 0.18, 0.03]} night={night} color="#fcd34d" />
    <WarmWindow position={[0, 0.72, 0.39]} scale={[0.13, 0.11, 0.03]} night={night} color="#fcd34d" />
    <WarmWindow position={[-0.18, 0.34, -0.365]} scale={[0.16, 0.17, 0.03]} rotation={[0, Math.PI, 0]} night={night} color="#fcd34d" />
    <WarmWindow position={[0.18, 0.34, -0.365]} scale={[0.16, 0.17, 0.03]} rotation={[0, Math.PI, 0]} night={night} color="#fcd34d" />
    <WarmWindow position={[0, 0.72, -0.39]} scale={[0.13, 0.11, 0.03]} rotation={[0, Math.PI, 0]} night={night} color="#fcd34d" />
    <WarmWindow position={[0.395, 0.34, -0.15]} scale={[0.16, 0.18, 0.03]} rotation={[0, Math.PI / 2, 0]} night={night} color="#fcd34d" />
    <WarmWindow position={[0.395, 0.34, 0.15]} scale={[0.16, 0.18, 0.03]} rotation={[0, Math.PI / 2, 0]} night={night} color="#fcd34d" />
    <WarmWindow position={[-0.395, 0.34, -0.15]} scale={[0.16, 0.18, 0.03]} rotation={[0, -Math.PI / 2, 0]} night={night} color="#fcd34d" />
    <WarmWindow position={[-0.395, 0.34, 0.15]} scale={[0.16, 0.18, 0.03]} rotation={[0, -Math.PI / 2, 0]} night={night} color="#fcd34d" />
    <mesh geometry={cylGeo} position={[0, 0.96, 0.2]} scale={[0.09, 0.14, 0.09]} material={getStdMat('#78350f', 0.4, 0.2)} />

    {level >= 2 && (
      <FairyLightsRow
        positions={[
          [-0.36, 0.42, 0.48],
          [-0.12, 0.42, 0.48],
          [0.12, 0.42, 0.48],
          [0.36, 0.42, 0.48],
        ]}
        night={night}
        phaseOffset={phase}
        colors={['#fde047', '#fb923c', '#f8fafc']}
      />
    )}
    {level >= 3 && <GlowingStar position={[0, 1.15, 0.2]} scale={0.9} night={night} />}
  </group>
);

// 4. POUSADA DA SERRA
const SerraLodgeMesh = ({
  level,
  night,
  phase,
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
  phase: number;
  transparent?: boolean;
  opacity?: number;
}) => (
  <group>
    <mesh
      castShadow
      receiveShadow
      geometry={boxGeo}
      position={[0, 0.15, 0]}
      scale={[0.84, 0.3, 0.8]}
      material={transparent ? undefined : getStdMat('#64748b', 0.92, 0, false, night ? '#64748b' : '#000000', night ? 0.2 : 0)}
    >
      {transparent && <meshStandardMaterial color="#64748b" roughness={0.92} transparent opacity={opacity} />}
    </mesh>
    <mesh
      castShadow
      receiveShadow
      geometry={boxGeo}
      position={[0, 0.48, 0]}
      scale={[0.8, 0.36, 0.76]}
      material={transparent ? undefined : getStdMat('#0f766e', 0.75, 0, false, night ? '#0f766e' : '#000000', night ? 0.3 : 0)}
    >
      {transparent && <meshStandardMaterial color="#0f766e" roughness={0.75} transparent opacity={opacity} />}
    </mesh>
    <mesh geometry={boxGeo} position={[0, 0.35, 0.44]} scale={[0.74, 0.08, 0.14]} material={getStdMat('#78350f', 0.85, 0, false, night ? '#92400e' : '#000000', night ? 0.24 : 0)} />
    <mesh castShadow receiveShadow geometry={santaRoofGeo} position={[0, 0.65, 0]} material={getStdMat('#334155', 0.75, 0, false, night ? '#334155' : '#000000', night ? 0.24 : 0)} />
    <WarmWindow position={[-0.2, 0.5, 0.385]} scale={[0.14, 0.14, 0.03]} night={night} />
    <WarmWindow position={[0.2, 0.5, 0.385]} scale={[0.14, 0.14, 0.03]} night={night} />
    <WarmWindow position={[0, 0.18, 0.405]} scale={[0.22, 0.14, 0.03]} night={night} />
    <WarmWindow position={[-0.2, 0.5, -0.385]} scale={[0.14, 0.14, 0.03]} rotation={[0, Math.PI, 0]} night={night} />
    <WarmWindow position={[0.2, 0.5, -0.385]} scale={[0.14, 0.14, 0.03]} rotation={[0, Math.PI, 0]} night={night} />
    <WarmWindow position={[-0.2, 0.18, -0.405]} scale={[0.16, 0.14, 0.03]} rotation={[0, Math.PI, 0]} night={night} />
    <WarmWindow position={[0.2, 0.18, -0.405]} scale={[0.16, 0.14, 0.03]} rotation={[0, Math.PI, 0]} night={night} />
    <WarmWindow position={[0.405, 0.5, -0.17]} scale={[0.14, 0.14, 0.03]} rotation={[0, Math.PI / 2, 0]} night={night} />
    <WarmWindow position={[0.405, 0.5, 0.17]} scale={[0.14, 0.14, 0.03]} rotation={[0, Math.PI / 2, 0]} night={night} />
    <WarmWindow position={[0.425, 0.18, -0.17]} scale={[0.14, 0.13, 0.03]} rotation={[0, Math.PI / 2, 0]} night={night} />
    <WarmWindow position={[0.425, 0.18, 0.17]} scale={[0.14, 0.13, 0.03]} rotation={[0, Math.PI / 2, 0]} night={night} />
    <WarmWindow position={[-0.405, 0.5, -0.17]} scale={[0.14, 0.14, 0.03]} rotation={[0, -Math.PI / 2, 0]} night={night} />
    <WarmWindow position={[-0.405, 0.5, 0.17]} scale={[0.14, 0.14, 0.03]} rotation={[0, -Math.PI / 2, 0]} night={night} />
    <WarmWindow position={[-0.425, 0.18, -0.17]} scale={[0.14, 0.13, 0.03]} rotation={[0, -Math.PI / 2, 0]} night={night} />
    <WarmWindow position={[-0.425, 0.18, 0.17]} scale={[0.14, 0.13, 0.03]} rotation={[0, -Math.PI / 2, 0]} night={night} />

    {level >= 2 && (
      <FairyLightsRow
        positions={[
          [-0.35, 0.41, 0.5],
          [-0.12, 0.41, 0.5],
          [0.12, 0.41, 0.5],
          [0.35, 0.41, 0.5],
        ]}
        night={night}
        phaseOffset={phase}
      />
    )}
    {level >= 3 && <GlowingStar position={[0, 1.22, 0]} scale={1.0} night={night} />}
  </group>
);

// 5. CORETO FINLANDÊS
const FinnishStageMesh = ({
  level,
  night,
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
  transparent?: boolean;
  opacity?: number;
}) => {
  const ringLights: [number, number, number][] = Array.from({ length: 8 }).map((_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return [Math.cos(a) * 0.42, 0.56, Math.sin(a) * 0.42];
  });

  return (
    <group>
      <mesh
        castShadow
        receiveShadow
        geometry={cylGeo}
        position={[0, 0.08, 0]}
        scale={[0.44, 0.16, 0.44]}
        material={transparent ? undefined : getStdMat('#92400e', 0.85, 0, false, night ? '#92400e' : '#000000', night ? 0.24 : 0)}
      >
        {transparent && <meshStandardMaterial color="#92400e" roughness={0.85} transparent opacity={opacity} />}
      </mesh>
      {Array.from({ length: 6 }).map((_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return (
          <mesh
            key={i}
            geometry={cylGeo}
            position={[Math.cos(a) * 0.34, 0.36, Math.sin(a) * 0.34]}
            scale={[0.028, 0.42, 0.028]}
            material={getStdMat('#fef3c7', 0.6, 0, false, night ? '#fde68a' : '#000000', night ? 0.22 : 0)}
          />
        );
      })}
      <mesh castShadow receiveShadow geometry={coneGeo} position={[0, 0.74, 0]} scale={[0.48, 0.38, 0.48]} material={getStdMat('#b45309', 0.65, 0, false, night ? '#b45309' : '#000000', night ? 0.28 : 0)} />
      <mesh
        position={[0, 0.52, 0]}
        geometry={sphereGeo}
        scale={0.07}
        material={getStdMat('#fef08a', 0.5, 0, false, '#f59e0b', night ? 2.6 : 0.4)}
      />

      {level >= 2 && <FairyLightsRow positions={ringLights} night={night} />}
      {level >= 3 && <GlowingStar position={[0, 1.02, 0]} scale={1.1} night={night} />}
    </group>
  );
};

// 6. OFICINA DO NOEL
const ToyWorkshopMesh = ({
  level,
  night,
  phase,
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
  phase: number;
  transparent?: boolean;
  opacity?: number;
}) => {
  const gingerGeo = useChristmasPackModel('gingerbread');
  const giftBoxGeo = useChristmasPackModel('gift_box');
  const atlasMat = useMemo(
    () =>
      transparent
        ? getChristmasAtlasMaterialTransparent(opacity ?? 0.65)
        : getChristmasAtlasMaterial(),
    [transparent, opacity]
  );

  return (
    <group>
      <mesh
        castShadow
        receiveShadow
        geometry={boxGeo}
        position={[0, 0.3, 0]}
        scale={[0.84, 0.52, 0.78]}
        material={transparent ? undefined : getStdMat('#991b1b', 0.75, 0, false, night ? '#b91c1c' : '#000000', night ? 0.28 : 0)}
      >
        {transparent && <meshStandardMaterial color="#991b1b" roughness={0.75} transparent opacity={opacity} />}
      </mesh>
      <mesh castShadow receiveShadow geometry={workshopRoofGeo} position={[0, 0.56, 0]} material={getStdMat('#166534', 0.75, 0, false, night ? '#166534' : '#000000', night ? 0.26 : 0)} />
      <mesh
        geometry={cylGeo}
        position={[0, 0.76, 0.43]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.11, 0.03, 0.11]}
        material={getStdMat('#fbbf24', 0.25, 0.7, false, '#f59e0b', night ? 1.5 : 0.2)}
      />
      <WarmWindow position={[-0.22, 0.3, 0.395]} scale={[0.16, 0.2, 0.03]} night={night} />
      <WarmWindow position={[0.22, 0.3, 0.395]} scale={[0.16, 0.2, 0.03]} night={night} />
      <WarmWindow position={[-0.22, 0.3, -0.395]} scale={[0.16, 0.2, 0.03]} rotation={[0, Math.PI, 0]} night={night} />
      <WarmWindow position={[0.22, 0.3, -0.395]} scale={[0.16, 0.2, 0.03]} rotation={[0, Math.PI, 0]} night={night} />
      <WarmWindow position={[0.425, 0.3, -0.17]} scale={[0.16, 0.2, 0.03]} rotation={[0, Math.PI / 2, 0]} night={night} />
      <WarmWindow position={[0.425, 0.3, 0.17]} scale={[0.16, 0.2, 0.03]} rotation={[0, Math.PI / 2, 0]} night={night} />
      <WarmWindow position={[-0.425, 0.3, -0.17]} scale={[0.16, 0.2, 0.03]} rotation={[0, -Math.PI / 2, 0]} night={night} />
      <WarmWindow position={[-0.425, 0.3, 0.17]} scale={[0.16, 0.2, 0.03]} rotation={[0, -Math.PI / 2, 0]} night={night} />

      {giftBoxGeo ? (
        <mesh geometry={giftBoxGeo} material={atlasMat} position={[0.32, 0.02, 0.44]} rotation={[0, -0.35, 0]} scale={0.0024} />
      ) : (
        <mesh geometry={boxGeo} position={[0.32, 0.1, 0.43]} scale={[0.12, 0.12, 0.12]} material={getStdMat('#eab308', 0.5)} />
      )}
      {gingerGeo ? (
        <mesh geometry={gingerGeo} material={atlasMat} position={[-0.31, 0.02, 0.45]} rotation={[0, 0.25, 0]} scale={0.0021} />
      ) : (
        <mesh geometry={boxGeo} position={[-0.32, 0.09, 0.43]} scale={[0.1, 0.1, 0.1]} material={getStdMat('#38bdf8', 0.5)} />
      )}

      {level >= 2 && (
        <FairyLightsRow
          positions={[
            [-0.4, 0.56, 0.42],
            [-0.2, 0.56, 0.42],
            [0, 0.56, 0.42],
            [0.2, 0.56, 0.42],
            [0.4, 0.56, 0.42],
          ]}
          night={night}
          phaseOffset={phase}
        />
      )}
      {level >= 3 && <GlowingStar position={[0, 1.1, 0]} scale={1.05} night={night} />}
    </group>
  );
};

// 7. TÚNEL DE LUZES CONTÍNUO (Open-lattice Cathedral Light Tunnel over Road/Plaza)
const LightTunnelMesh = ({
  baseY,
  level,
  night,
  showtime = false,
  alignAlongX,
  transparent,
  opacity,
}: {
  baseY: number;
  level: 1 | 2 | 3;
  night: boolean;
  showtime?: boolean;
  alignAlongX: boolean;
  transparent?: boolean;
  opacity?: number;
}) => {
  // Two well-spaced tall slender arches per tile keep Santa & floats 100% visible inside!
  const ribOffsets = [-0.26, 0.26];
  const archBulbs: [number, number, number][] = useMemo(() => {
    const pts: [number, number, number][] = [];
    const bulbsPerRib = level === 1 ? 5 : level === 2 ? 7 : 9;
    ribOffsets.forEach((zOff) => {
      for (let i = 0; i < bulbsPerRib; i++) {
        const a = (i / (bulbsPerRib - 1)) * Math.PI;
        pts.push([Math.cos(a) * 0.47, 0.45 + Math.sin(a) * 0.47, zOff]);
      }
    });
    return pts;
  }, [level]);

  // If street runs along X, rotate tunnel 90deg around Y so arches span across Z and tunnel extends along X
  const rotY = alignAlongX ? Math.PI / 2 : 0;

  return (
    <group position={[0, baseY, 0]} rotation={[0, rotY, 0]}>
      {/* Tall slender curb columns at the outer edges of the street */}
      {[-0.47, 0.47].map((rx) =>
        ribOffsets.map((rz, i) => (
          <mesh
            key={`${rx}-${i}`}
            geometry={cylGeo}
            position={[rx, 0.23, rz]}
            scale={[0.024, 0.46, 0.024]}
            material={transparent ? undefined : getStdMat('#b45309', 0.35, 0.65)}
          >
            {transparent && <meshStandardMaterial color="#b45309" metalness={0.65} roughness={0.35} transparent opacity={opacity} />}
          </mesh>
        ))
      )}

      {/* Low illuminated curb rails (keeps center sightline totally clear) */}
      {[-0.47, 0.47].map((rx) => (
        <mesh
          key={`rail-${rx}`}
          geometry={boxGeo}
          position={[rx, 0.06, 0]}
          scale={[0.026, 0.03, 0.96]}
          material={
            transparent
              ? undefined
              : getStdMat('#fef08a', 0.75, 0, false, '#f59e0b', night ? (showtime ? 2.2 : 1.4) : 0.3)
          }
        >
          {transparent && (
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={night ? (showtime ? 2.2 : 1.4) : 0.3}
              transparent
              opacity={opacity}
            />
          )}
        </mesh>
      ))}

      {/* 2 Tall open half-arches forming an airy cathedral ceiling well above Santa's sleigh */}
      {ribOffsets.map((zOff, idx) => (
        <mesh
          key={idx}
          geometry={tunnelArcGeo}
          position={[0, 0.45, zOff]}
          material={
            transparent
              ? undefined
              : getStdMat(
                  '#fef08a',
                  0.25,
                  0,
                  false,
                  idx % 2 === 0 ? '#f59e0b' : showtime ? '#fb7185' : '#fde047',
                  night ? (showtime ? 2.5 : 2.1) : 0.4
                )
          }
        >
          {transparent && (
            <meshStandardMaterial
              color="#fef08a"
              emissive={idx % 2 === 0 ? '#f59e0b' : showtime ? '#fb7185' : '#fde047'}
              emissiveIntensity={night ? (showtime ? 2.5 : 2.1) : 0.4}
              roughness={0.25}
              transparent
              opacity={opacity}
            />
          )}
        </mesh>
      ))}

      {/* Delicate top ridge string connecting consecutive tiles */}
      <mesh
        geometry={boxGeo}
        position={[0, 0.92, 0]}
        scale={[0.025, 0.025, 0.98]}
        material={
          transparent
            ? undefined
            : getStdMat('#fef08a', 0.75, 0, false, '#fbbf24', night ? (showtime ? 2.6 : 2.2) : 0.4)
        }
      >
        {transparent && (
          <meshStandardMaterial
            color="#fef08a"
            emissive="#fbbf24"
            emissiveIntensity={night ? (showtime ? 2.6 : 2.2) : 0.4}
            transparent
            opacity={opacity}
          />
        )}
      </mesh>

      <FairyLightsRow
        positions={archBulbs}
        night={night}
        bulbScale={showtime ? 0.027 : 0.022}
        colors={level === 3 ? ['#fde047', '#38bdf8', '#fb7185', '#4ade80'] : ['#fde047', '#fb923c', '#fef9c3']}
      />

      {level >= 2 && (
        <GlowingStar position={[0, 1.02, 0]} scale={0.68} night={night} />
      )}
      {showtime && night && !transparent && (
        <FestiveHalo position={[0, 0.96, 0]} color="#fde047" scale={0.62} opacity={0.42} />
      )}
    </group>
  );
};

// 8. CANHÃO DE NEVE ARTIFICIAL (Animated 3D Snowflakes + Frosted Ground!)
const SnowCannonMesh = ({
  level,
  night,
  isPreview,
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
  isPreview?: boolean;
  transparent?: boolean;
  opacity?: number;
}) => {
  const count = level === 1 ? 20 : level === 2 ? 28 : 38;
  const flakesRef = useRef<THREE.InstancedMesh>(null);
  const nozzleRef = useRef<THREE.Group>(null);

  const seeds = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        angle: ((i * 137.5) % 360) * (Math.PI / 180),
        radius: 0.15 + ((i * 19.7) % 100) / 100 * (level === 1 ? 1.05 : level === 2 ? 1.35 : 1.65),
        speed: 0.45 + (i % 5) * 0.12,
        phase: (i * 0.27) % 1,
        size: 0.032 + (i % 3) * 0.012,
      })),
    [count, level]
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (nozzleRef.current) {
      nozzleRef.current.rotation.y = Math.sin(t * 0.7) * 0.85;
    }
    if (!flakesRef.current || isPreview) return;

    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const fall = (t * s.speed + s.phase) % 1;
      const y = 1.65 - fall * 1.6;
      const swirl = Math.sin(t * 2 + i) * 0.08;
      _snowDummy.position.set(
        Math.cos(s.angle) * s.radius + swirl,
        y,
        Math.sin(s.angle) * s.radius + swirl
      );
      _snowDummy.scale.setScalar(s.size * (fall < 0.1 ? fall * 10 : 1));
      _snowDummy.updateMatrix();
      flakesRef.current.setMatrixAt(i, _snowDummy.matrix);
    }
    flakesRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {/* Frosted Snow Patch Base */}
      <mesh receiveShadow geometry={cylGeo} position={[0, 0.02, 0]} scale={[0.52, 0.04, 0.52]}>
        <meshStandardMaterial color="#f1f5f9" emissive="#cbd5e1" emissiveIntensity={night ? 0.22 : 0} roughness={0.85} transparent={transparent} opacity={opacity} />
      </mesh>
      <mesh receiveShadow geometry={cylGeo} position={[0, 0.06, 0]} scale={[0.24, 0.08, 0.24]}>
        <meshStandardMaterial color="#475569" emissive="#475569" emissiveIntensity={night ? 0.2 : 0} roughness={0.6} />
      </mesh>

      {/* Rotating Snow Cannon Nozzle */}
      <group ref={nozzleRef} position={[0, 0.22, 0]}>
        <mesh castShadow geometry={cylGeo} position={[0, 0.05, 0.06]} rotation={[Math.PI / 3, 0, 0]} scale={[0.1, 0.28, 0.1]}>
          <meshStandardMaterial color="#dc2626" emissive="#b91c1c" emissiveIntensity={night ? 0.28 : 0} roughness={0.45} metalness={0.3} />
        </mesh>
        <mesh geometry={cylGeo} position={[0, 0.12, 0.18]} rotation={[Math.PI / 3, 0, 0]} scale={[0.12, 0.06, 0.12]}>
          <meshStandardMaterial color="#fbbf24" metalness={0.8} roughness={0.2} />
        </mesh>
        {/* Ice-blue illumination ring */}
        <mesh geometry={sphereGeo} position={[0, 0.18, 0]} scale={0.055}>
          <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={night ? 2.6 : 0.7} />
        </mesh>
      </group>

      {/* Falling 3D Artificial Snowflakes */}
      {!isPreview && (
        <instancedMesh ref={flakesRef} args={[sphereGeo, undefined, count]} frustumCulled={false}>
          <meshStandardMaterial
            color="#ffffff"
            emissive="#bae6fd"
            emissiveIntensity={night ? 0.85 : 0.2}
            roughness={0.4}
          />
        </instancedMesh>
      )}
    </group>
  );
};

// 9. FONTE LUMINOSA
const LightFountainMesh = ({
  level,
  night,
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
  transparent?: boolean;
  opacity?: number;
}) => {
  const sprayRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!sprayRef.current) return;
    const t = clock.elapsedTime;
    sprayRef.current.children.forEach((drop, i) => {
      const p = (t * 1.1 + i * 0.18) % 1;
      const angle = (i / 6) * Math.PI * 2;
      const r = p * 0.26;
      drop.position.set(Math.cos(angle) * r, 0.42 + Math.sin(p * Math.PI) * 0.28, Math.sin(angle) * r);
    });
  });

  return (
    <group>
      <mesh receiveShadow geometry={cylGeo} position={[0, 0.08, 0]} scale={[0.44, 0.16, 0.44]}>
        <meshStandardMaterial color="#cbd5e1" emissive="#94a3b8" emissiveIntensity={night ? 0.2 : 0} roughness={0.75} transparent={transparent} opacity={opacity} />
      </mesh>
      <mesh geometry={cylGeo} position={[0, 0.14, 0]} scale={[0.37, 0.06, 0.37]}>
        <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={night ? 1.5 : 0.3} roughness={0.15} />
      </mesh>
      <mesh castShadow geometry={cylGeo} position={[0, 0.28, 0]} scale={[0.1, 0.34, 0.1]}>
        <meshStandardMaterial color="#e2e8f0" emissive="#cbd5e1" emissiveIntensity={night ? 0.22 : 0} roughness={0.6} />
      </mesh>
      <mesh geometry={cylGeo} position={[0, 0.36, 0]} scale={[0.22, 0.06, 0.22]}>
        <meshStandardMaterial color="#f1f5f9" emissive="#cbd5e1" emissiveIntensity={night ? 0.22 : 0} roughness={0.5} />
      </mesh>
      <group ref={sprayRef}>
        {Array.from({ length: 6 }).map((_, i) => (
          <mesh key={i} geometry={sphereGeo} scale={0.032}>
            <meshStandardMaterial
              color={level >= 2 && i % 2 === 0 ? '#fde047' : '#bae6fd'}
              emissive={level >= 2 && i % 2 === 0 ? '#f59e0b' : '#38bdf8'}
              emissiveIntensity={night ? 2.4 : 0.5}
            />
          </mesh>
        ))}
      </group>
      {level >= 3 && <GlowingStar position={[0, 0.72, 0]} scale={0.85} night={night} />}
    </group>
  );
};

// 10. ESTRELA GIGANTE
const GiantStarMesh = ({
  level,
  night,
  showtime = false,
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
  showtime?: boolean;
  transparent?: boolean;
  opacity?: number;
}) => (
  <group>
    <mesh receiveShadow geometry={cylGeo} position={[0, 0.05, 0]} scale={[0.42, 0.1, 0.42]}>
      <meshStandardMaterial color="#e2e8f0" roughness={0.8} transparent={transparent} opacity={opacity} />
    </mesh>
    <mesh castShadow geometry={cylGeo} position={[0, 0.32, 0]} scale={[0.06, 0.5, 0.06]}>
      <meshStandardMaterial color="#b45309" metalness={0.7} roughness={0.3} />
    </mesh>
    <GlowingStar position={[0, 0.78, 0]} scale={level === 1 ? 2.1 : level === 2 ? 2.5 : 2.9} night={night} />
    {showtime && night && !transparent && (
      <FestiveHalo position={[0, 0.78, 0]} color="#fde047" scale={0.95} opacity={0.55} />
    )}
    {level >= 2 && (
      <FairyLightsRow
        positions={[
          [-0.28, 0.14, 0.28],
          [0.28, 0.14, 0.28],
          [-0.28, 0.14, -0.28],
          [0.28, 0.14, -0.28],
        ]}
        night={night}
      />
    )}
  </group>
);

// 11. BONECO DE NEVE ILUMINADO
const SnowmanDisplayMesh = ({
  level,
  night,
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
  transparent?: boolean;
  opacity?: number;
}) => {
  const snowmanGeo = useChristmasPackModel('snowman');
  const atlasMat = useMemo(
    () =>
      transparent
        ? getChristmasAtlasMaterialTransparent(opacity ?? 0.65)
        : getChristmasAtlasMaterial(),
    [transparent, opacity]
  );

  return (
    <group>
      <mesh receiveShadow geometry={cylGeo} position={[0, 0.03, 0]} scale={[0.4, 0.06, 0.4]}>
        <meshStandardMaterial color="#e2e8f0" emissive="#cbd5e1" emissiveIntensity={night ? 0.2 : 0} roughness={0.85} transparent={transparent} opacity={opacity} />
      </mesh>
      {snowmanGeo ? (
        <mesh castShadow geometry={snowmanGeo} material={atlasMat} position={[0, 0.055, 0]} scale={0.0038} />
      ) : (
        <>
          {/* Snowball tiers */}
          <mesh castShadow geometry={sphereGeo} position={[0, 0.2, 0]} scale={0.18}>
            <meshStandardMaterial color="#ffffff" emissive="#e2e8f0" emissiveIntensity={night ? 0.24 : 0} roughness={0.7} />
          </mesh>
          <mesh castShadow geometry={sphereGeo} position={[0, 0.42, 0]} scale={0.135}>
            <meshStandardMaterial color="#ffffff" emissive="#e2e8f0" emissiveIntensity={night ? 0.24 : 0} roughness={0.7} />
          </mesh>
          <mesh castShadow geometry={sphereGeo} position={[0, 0.59, 0]} scale={0.095}>
            <meshStandardMaterial color="#ffffff" emissive="#e2e8f0" emissiveIntensity={night ? 0.24 : 0} roughness={0.7} />
          </mesh>
          {/* Red Scarf */}
          <mesh geometry={torusGeo} position={[0, 0.51, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.095, 0.095, 0.12]}>
            <meshStandardMaterial color="#dc2626" emissive="#b91c1c" emissiveIntensity={night ? 0.26 : 0} roughness={0.6} />
          </mesh>
          {/* Carrot Nose */}
          <mesh geometry={coneGeo} position={[0, 0.59, 0.11]} rotation={[Math.PI / 2, 0, 0]} scale={[0.025, 0.08, 0.025]}>
            <meshStandardMaterial color="#f97316" />
          </mesh>
          {/* Top Hat */}
          <mesh geometry={cylGeo} position={[0, 0.67, 0]} scale={[0.11, 0.025, 0.11]}>
            <meshStandardMaterial color="#1e293b" roughness={0.6} />
          </mesh>
          <mesh geometry={cylGeo} position={[0, 0.73, 0]} scale={[0.075, 0.1, 0.075]}>
            <meshStandardMaterial color="#1e293b" roughness={0.6} />
          </mesh>
        </>
      )}
      {/* Lantern glow */}
      <mesh geometry={sphereGeo} position={[0.2, 0.42, 0.08]} scale={0.044}>
        <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={night ? 2.5 : 0.6} />
      </mesh>

      {level >= 2 && (
        <FairyLightsRow
          positions={[
            [-0.24, 0.12, 0.24],
            [0.24, 0.12, 0.24],
            [0, 0.12, -0.28],
          ]}
          night={night}
        />
      )}
      {level >= 3 && <GlowingStar position={[0, 0.9, 0]} scale={0.75} night={night} />}
    </group>
  );
};

// 12. ÁRVORE DE NATAL GIGANTE
const ChristmasTreeMesh = ({
  level,
  night,
  showtime = false,
  phase,
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
  showtime?: boolean;
  phase: number;
  transparent?: boolean;
  opacity?: number;
}) => {
  const ornaments: [number, number, number][] = useMemo(() => {
    const pts: [number, number, number][] = [];
    const tiers = level === 1 ? 10 : level === 2 ? 16 : 24;
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers;
      const angle = i * 2.1;
      const r = 0.36 * (1 - t * 0.72);
      pts.push([Math.cos(angle) * r, 0.26 + t * 0.92, Math.sin(angle) * r]);
    }
    return pts;
  }, [level]);

  return (
    <group>
      <mesh receiveShadow geometry={cylGeo} position={[0, 0.04, 0]} scale={[0.42, 0.08, 0.42]} material={transparent ? undefined : getStdMat('#cbd5e1', 0.9, 0, false, night ? '#cbd5e1' : '#000000', night ? 0.16 : 0)}>
        {transparent && <meshStandardMaterial color="#cbd5e1" roughness={0.9} transparent opacity={opacity} />}
      </mesh>
      <mesh castShadow geometry={cylGeo} position={[0, 0.18, 0]} scale={[0.09, 0.28, 0.09]} material={getStdMat('#78350f', 0.9)} />
      <mesh castShadow receiveShadow geometry={coneGeo} position={[0, 0.45, 0]} scale={[0.42, 0.46, 0.42]} material={getStdMat('#14532d', 0.85, 0, true, night ? '#15803d' : '#000000', night ? 0.22 : 0)} />
      <mesh castShadow receiveShadow geometry={coneGeo} position={[0, 0.74, 0]} scale={[0.33, 0.42, 0.33]} material={getStdMat('#166534', 0.85, 0, true, night ? '#16a34a' : '#000000', night ? 0.22 : 0)} />
      <mesh castShadow receiveShadow geometry={coneGeo} position={[0, 1.0, 0]} scale={[0.23, 0.36, 0.23]} material={getStdMat('#15803d', 0.85, 0, true, night ? '#22c55e' : '#000000', night ? 0.22 : 0)} />

      {[
        [-0.2, 0.13, 0.18, '#ef4444'],
        [0.2, 0.13, 0.15, '#eab308'],
        [0.02, 0.13, -0.22, '#3b82f6'],
      ].map(([gx, gy, gz, gcol], idx) => (
        <mesh
          key={idx}
          geometry={boxGeo}
          position={[gx as number, gy as number, gz as number]}
          scale={[0.11, 0.1, 0.11]}
          material={getStdMat(gcol as string, 0.5, 0, false, night ? (gcol as string) : '#000000', night ? 0.28 : 0)}
        />
      ))}

      <FairyLightsRow positions={ornaments} night={night} phaseOffset={phase} />
      <GlowingStar position={[0, 1.24, 0]} scale={level === 3 ? 1.35 : 1.0} night={night} />
      {showtime && night && !transparent && (
        <FestiveHalo position={[0, 1.24, 0]} color="#fde047" scale={0.78} opacity={0.5} />
      )}
    </group>
  );
};

// 13. ARCO ILUMINADO
const LightArchMesh = ({
  baseY,
  level,
  night,
  alignAlongX = true,
  transparent,
  opacity,
}: {
  baseY: number;
  level: 1 | 2 | 3;
  night: boolean;
  alignAlongX?: boolean;
  transparent?: boolean;
  opacity?: number;
}) => {
  const archBulbs: [number, number, number][] = useMemo(() => {
    const pts: [number, number, number][] = [];
    const count = level === 1 ? 5 : level === 2 ? 7 : 9;
    for (let i = 0; i < count; i++) {
      const a = (i / (count - 1)) * Math.PI;
      pts.push([Math.cos(a) * 0.45, 0.46 + Math.sin(a) * 0.45, 0]);
    }
    return pts;
  }, [level]);

  return (
    <group position={[0, baseY, 0]} rotation={[0, alignAlongX ? Math.PI / 2 : 0, 0]}>
      {[-0.45, 0.45].map((px) => (
        <mesh
          key={px}
          geometry={cylGeo}
          position={[px, 0.24, 0]}
          scale={[0.032, 0.48, 0.032]}
          material={transparent ? undefined : getStdMat('#b45309', 0.4, 0.5)}
        >
          {transparent && <meshStandardMaterial color="#b45309" metalness={0.5} roughness={0.4} transparent opacity={opacity} />}
        </mesh>
      ))}
      <mesh
        geometry={archHalfGeo}
        position={[0, 0.46, 0]}
        material={getStdMat('#166534', 0.45, 0, false, '#f59e0b', night ? 1.15 : 0.2)}
      />
      <FairyLightsRow positions={archBulbs} night={night} bulbScale={0.024} />
      {level >= 2 && <GlowingStar position={[0, 1.0, 0]} scale={level === 3 ? 0.95 : 0.75} night={night} />}
    </group>
  );
};

// 14. POSTE COM GUIRLANDA
const LampPostMesh = ({
  level,
  night,
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
  transparent?: boolean;
  opacity?: number;
}) => (
  <group>
    <mesh
      castShadow
      geometry={cylGeo}
      position={[0, 0.26, 0]}
      scale={[0.045, 0.52, 0.045]}
      material={transparent ? undefined : getStdMat('#1e293b', 0.35, 0.7)}
    >
      {transparent && <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.35} transparent opacity={opacity} />}
    </mesh>
    <mesh
      geometry={sphereGeo}
      position={[0, 0.56, 0]}
      scale={0.095}
      material={getStdMat('#fef08a', 0.5, 0, false, '#fbbf24', night ? 2.6 : 0.45)}
    />
    <Wreath position={[0, 0.38, 0.05]} />
    {level >= 2 && (
      <>
        <mesh geometry={sphereGeo} position={[0.13, 0.5, 0]} scale={0.055} material={getStdMat('#fef08a', 0.5, 0, false, '#f59e0b', night ? 2.2 : 0.4)} />
        <mesh geometry={sphereGeo} position={[-0.13, 0.5, 0]} scale={0.055} material={getStdMat('#fef08a', 0.5, 0, false, '#f59e0b', night ? 2.2 : 0.4)} />
      </>
    )}
    {level >= 3 && <GlowingStar position={[0, 0.72, 0]} scale={0.7} night={night} />}
  </group>
);

// 15. TRENÓ & RENAS DECORATIVAS
const SleighDisplayMesh = ({
  level,
  night,
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
  transparent?: boolean;
  opacity?: number;
}) => (
  <group>
    <mesh receiveShadow geometry={cylGeo} position={[0, 0.03, 0]} scale={[0.45, 0.06, 0.45]} material={transparent ? undefined : getStdMat('#e2e8f0', 0.85)}>
      {transparent && <meshStandardMaterial color="#e2e8f0" roughness={0.85} transparent opacity={opacity} />}
    </mesh>
    <mesh
      castShadow
      geometry={boxGeo}
      position={[-0.14, 0.16, 0]}
      scale={[0.32, 0.16, 0.22]}
      material={getStdMat('#dc2626', 0.4, 0, false, '#991b1b', night ? 0.5 : 0.05)}
    />
    <mesh geometry={boxGeo} position={[-0.14, 0.07, 0.1]} scale={[0.38, 0.03, 0.02]} material={getStdMat('#fbbf24', 0.2, 0.8)} />
    <mesh geometry={boxGeo} position={[-0.14, 0.07, -0.1]} scale={[0.38, 0.03, 0.02]} material={getStdMat('#fbbf24', 0.2, 0.8)} />
    <group position={[0.2, 0.15, 0]}>
      <mesh
        geometry={boxGeo}
        scale={[0.18, 0.1, 0.09]}
        material={getStdMat('#d97706', 0.4, 0, false, '#f59e0b', night ? 0.85 : 0.15)}
      />
      <mesh
        geometry={boxGeo}
        position={[0.09, 0.09, 0]}
        scale={[0.07, 0.1, 0.07]}
        material={getStdMat('#d97706', 0.75, 0, false, '#f59e0b', night ? 0.85 : 0.15)}
      />
      <mesh geometry={sphereGeo} position={[0.14, 0.1, 0]} scale={0.025} material={getStdMat('#ef4444', 0.5, 0, false, '#ef4444', night ? 2.8 : 0.8)} />
    </group>

    {level >= 2 && (
      <FairyLightsRow
        positions={[
          [-0.28, 0.28, 0.12],
          [-0.04, 0.28, 0.12],
          [0.24, 0.3, 0],
        ]}
        night={night}
      />
    )}
    {level >= 3 && <GlowingStar position={[0, 0.54, 0]} scale={0.85} night={night} />}
  </group>
);

// 16. JARDIM DA MATA ATLÂNTICA
const AtlanticGardenMesh = ({
  level,
  night,
  variant,
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
  variant: number;
  transparent?: boolean;
  opacity?: number;
}) => {
  const lightPts: [number, number, number][] = [
    [-0.22, 0.35, 0.18],
    [0.2, 0.42, -0.15],
    [0.05, 0.58, 0.12],
    [-0.12, 0.22, -0.2],
  ];

  return (
    <group>
      <mesh receiveShadow geometry={boxGeo} position={[0, 0.02, 0]} scale={[0.88, 0.04, 0.88]} material={transparent ? undefined : getStdMat('#15803d', 0.95, 0, false, night ? '#15803d' : '#000000', night ? 0.18 : 0)}>
        {transparent && <meshStandardMaterial color="#15803d" roughness={0.95} transparent opacity={opacity} />}
      </mesh>
      <mesh castShadow geometry={cylGeo} position={[-0.1, 0.36, -0.08]} scale={[0.055, 0.68, 0.055]} material={getStdMat('#5c4033', 0.9)} />
      <mesh castShadow receiveShadow geometry={cylGeo} position={[-0.1, 0.68, -0.08]} scale={[0.38, 0.1, 0.38]} material={getStdMat('#14532d', 0.85, 0, true, night ? '#15803d' : '#000000', night ? 0.2 : 0)} />
      <mesh
        geometry={sphereGeo}
        position={[0.22, 0.16, 0.2]}
        scale={[0.16, 0.14, 0.16]}
        material={getStdMat(
          variant % 2 === 0 ? '#ec4899' : '#eab308',
          0.75,
          0,
          true,
          variant % 2 === 0 ? '#db2777' : '#ca8a04',
          night ? 0.55 : 0.05
        )}
      />
      <mesh geometry={sphereGeo} position={[-0.22, 0.1, 0.22]} scale={[0.14, 0.1, 0.12]} material={getStdMat('#64748b', 0.95, 0, true)} />

      {level >= 2 && <FairyLightsRow positions={lightPts} night={night} />}
      {level >= 3 && <GlowingStar position={[-0.1, 0.86, -0.08]} scale={0.75} night={night} />}
    </group>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BuildingType, Grid, TimeOfDay } from '../../types';
import { GRID_SIZE, PORVOO_COLORS } from '../../constants';

const _snowDummy = new THREE.Object3D();

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
const coneGeo = new THREE.ConeGeometry(1, 1, 6);
const sphereGeo = new THREE.SphereGeometry(1, 8, 8);
const torusGeo = new THREE.TorusGeometry(1, 0.25, 6, 12);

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
const santaRoofGeo = createGableRoofGeo(0.96, 0.48, 0.88);
const workshopRoofGeo = createGableRoofGeo(0.92, 0.44, 0.84);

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

const WarmWindow = ({
  position,
  scale,
  night,
  color = '#fde68a',
}: {
  position: [number, number, number];
  scale: [number, number, number];
  night: boolean;
  color?: string;
}) => (
  <group position={position}>
    <mesh geometry={boxGeo} scale={[scale[0] + 0.04, scale[1] + 0.04, scale[2] * 0.7]}>
      <meshStandardMaterial color="#f8fafc" roughness={0.7} />
    </mesh>
    <mesh geometry={boxGeo} position={[0, 0, scale[2] * 0.25]} scale={scale}>
      <meshStandardMaterial
        color={night ? color : '#bfdbfe'}
        emissive={night ? color : '#fef3c7'}
        emissiveIntensity={night ? 2.1 : 0.2}
        roughness={0.2}
      />
    </mesh>
  </group>
);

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
  const groupRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.elapsedTime;
    groupRef.current.children.forEach((child, i) => {
      const m = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (m) {
        const pulse = 0.65 + 0.35 * Math.sin(t * 4.5 + i * 1.1 + phaseOffset);
        m.emissiveIntensity = (night ? 2.8 : 0.55) * pulse;
      }
    });
  });

  return (
    <group ref={groupRef}>
      {positions.map((pos, i) => {
        const col = colors[i % colors.length];
        return (
          <mesh key={i} position={pos} geometry={sphereGeo} scale={bulbScale}>
            <meshStandardMaterial color={col} emissive={col} emissiveIntensity={night ? 2.5 : 0.55} />
          </mesh>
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
    <mesh geometry={torusGeo} scale={0.07}>
      <meshStandardMaterial color="#15803d" roughness={0.8} />
    </mesh>
    <mesh geometry={sphereGeo} position={[0, -0.06, 0.02]} scale={0.028}>
      <meshStandardMaterial color="#dc2626" roughness={0.4} />
    </mesh>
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
      <mesh geometry={boxGeo} scale={[0.14, 0.14, 0.04]} rotation={[0, 0, Math.PI / 4]}>
        <meshStandardMaterial
          color="#fde047"
          emissive="#f59e0b"
          emissiveIntensity={night ? 2.6 : 0.7}
          metalness={0.6}
          roughness={0.2}
        />
      </mesh>
      <mesh geometry={boxGeo} scale={[0.14, 0.14, 0.04]}>
        <meshStandardMaterial
          color="#fef08a"
          emissive="#fbbf24"
          emissiveIntensity={night ? 2.6 : 0.7}
          metalness={0.6}
          roughness={0.2}
        />
      </mesh>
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
          <SantaHouseMesh level={level} night={isNight} {...sharedMatProps} />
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
          <ChristmasTreeMesh level={level} night={isNight} phase={hash * 6} {...sharedMatProps} />
        )}
        {type === BuildingType.LightArch && (
          <LightArchMesh baseY={0} level={level} night={isNight} alignAlongX={alignAlongX} {...sharedMatProps} />
        )}
        {type === BuildingType.LightTunnel && (
          <LightTunnelMesh baseY={0} level={level} night={isNight} alignAlongX={alignAlongX} {...sharedMatProps} />
        )}
        {type === BuildingType.SnowCannon && (
          <SnowCannonMesh level={level} night={isNight} isPreview={transparent} {...sharedMatProps} />
        )}
        {type === BuildingType.LightFountain && (
          <LightFountainMesh level={level} night={isNight} {...sharedMatProps} />
        )}
        {type === BuildingType.GiantStar && (
          <GiantStarMesh level={level} night={isNight} {...sharedMatProps} />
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

// 1. A CASA DO PAPAI NOEL
const SantaHouseMesh = ({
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
  const eaveLights: [number, number, number][] = [
    [-0.42, 0.52, 0.44],
    [-0.21, 0.52, 0.44],
    [0, 0.52, 0.44],
    [0.21, 0.52, 0.44],
    [0.42, 0.52, 0.44],
    [-0.42, 0.52, -0.44],
    [0, 0.52, -0.44],
    [0.42, 0.52, -0.44],
  ];

  return (
    <group>
      <mesh castShadow receiveShadow geometry={boxGeo} position={[0, 0.05, 0]} scale={[0.92, 0.1, 0.9]}>
        <meshStandardMaterial color="#78350f" roughness={0.9} transparent={transparent} opacity={opacity} />
      </mesh>
      <mesh castShadow receiveShadow geometry={boxGeo} position={[0, 0.31, -0.05]} scale={[0.82, 0.44, 0.72]}>
        <meshStandardMaterial color="#b91c1c" roughness={0.75} transparent={transparent} opacity={opacity} />
      </mesh>
      {[-0.4, 0.4].map((cx) =>
        [-0.4, 0.3].map((cz) => (
          <mesh key={`${cx}-${cz}`} geometry={boxGeo} position={[cx, 0.31, cz]} scale={[0.05, 0.46, 0.05]}>
            <meshStandardMaterial color="#f8fafc" roughness={0.6} />
          </mesh>
        ))
      )}
      <mesh castShadow receiveShadow geometry={santaRoofGeo} position={[0, 0.52, -0.05]}>
        <meshStandardMaterial color="#1e293b" roughness={0.7} transparent={transparent} opacity={opacity} />
      </mesh>
      <mesh castShadow receiveShadow geometry={boxGeo} position={[0, 0.44, 0.36]} scale={[0.72, 0.05, 0.2]}>
        <meshStandardMaterial color="#991b1b" roughness={0.7} />
      </mesh>
      {[-0.3, 0.3].map((px) => (
        <mesh key={px} castShadow geometry={cylGeo} position={[px, 0.25, 0.42]} scale={[0.032, 0.36, 0.032]}>
          <meshStandardMaterial color="#f8fafc" emissive="#fee2e2" emissiveIntensity={night ? 0.5 : 0.05} />
        </mesh>
      ))}
      <mesh geometry={boxGeo} position={[0, 0.24, 0.315]} scale={[0.16, 0.28, 0.03]}>
        <meshStandardMaterial color="#451a03" roughness={0.7} />
      </mesh>
      <Wreath position={[0, 0.28, 0.34]} />
      <WarmWindow position={[-0.24, 0.32, 0.315]} scale={[0.14, 0.14, 0.03]} night={night} />
      <WarmWindow position={[0.24, 0.32, 0.315]} scale={[0.14, 0.14, 0.03]} night={night} />
      <mesh castShadow geometry={boxGeo} position={[0.38, 0.18, 0.42]} scale={[0.07, 0.14, 0.07]}>
        <meshStandardMaterial color="#dc2626" roughness={0.5} />
      </mesh>
      <mesh castShadow geometry={boxGeo} position={[-0.26, 0.74, -0.2]} scale={[0.14, 0.45, 0.14]}>
        <meshStandardMaterial color="#57534e" roughness={0.95} />
      </mesh>
      <CozySmoke position={[-0.26, 0.98, -0.2]} />

      {level >= 2 && (
        <>
          <FairyLightsRow positions={eaveLights} night={night} />
          {[-0.4, 0.4].map((tx) => (
            <mesh key={tx} castShadow geometry={coneGeo} position={[tx, 0.22, 0.44]} scale={[0.08, 0.22, 0.08]}>
              <meshStandardMaterial color="#15803d" emissive="#22c55e" emissiveIntensity={night ? 0.4 : 0.05} />
            </mesh>
          ))}
        </>
      )}

      {level >= 3 && (
        <>
          <GlowingStar position={[0, 1.14, -0.05]} scale={1.35} night={night} />
          <mesh geometry={boxGeo} position={[0, 1.0, -0.05]} scale={[0.04, 0.04, 0.88]}>
            <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={night ? 2.2 : 0.5} />
          </mesh>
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
      <mesh castShadow receiveShadow geometry={boxGeo} position={[0, 0.05, 0]} scale={[0.78, 0.1, 0.76]}>
        <meshStandardMaterial color="#64748b" roughness={0.9} transparent={transparent} opacity={opacity} />
      </mesh>
      <mesh castShadow receiveShadow geometry={boxGeo} position={[0, 0.33, 0]} scale={[0.74, 0.48, 0.7]}>
        <meshStandardMaterial color={wallColor} roughness={0.72} transparent={transparent} opacity={opacity} />
      </mesh>
      {[-0.35, 0.35].map((cx) =>
        [-0.33, 0.33].map((cz) => (
          <mesh key={`${cx}-${cz}`} geometry={boxGeo} position={[cx, 0.33, cz]} scale={[0.04, 0.48, 0.04]}>
            <meshStandardMaterial color="#f8fafc" roughness={0.65} />
          </mesh>
        ))
      )}
      <mesh castShadow receiveShadow geometry={porvooRoofGeo} position={[0, 0.56, 0]}>
        <meshStandardMaterial color="#334155" roughness={0.75} transparent={transparent} opacity={opacity} />
      </mesh>
      <WarmWindow position={[-0.18, 0.35, 0.355]} scale={[0.14, 0.16, 0.03]} night={night} />
      <WarmWindow position={[0.18, 0.35, 0.355]} scale={[0.14, 0.16, 0.03]} night={night} />
      <WarmWindow position={[0, 0.72, 0.39]} scale={[0.11, 0.11, 0.03]} night={night} />
      <mesh geometry={boxGeo} position={[0, 0.22, 0.355]} scale={[0.12, 0.24, 0.03]}>
        <meshStandardMaterial color="#78350f" roughness={0.7} />
      </mesh>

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
    <mesh castShadow receiveShadow geometry={boxGeo} position={[0, 0.05, 0]} scale={[0.84, 0.1, 0.8]}>
      <meshStandardMaterial color="#44403c" roughness={0.9} transparent={transparent} opacity={opacity} />
    </mesh>
    <mesh castShadow receiveShadow geometry={boxGeo} position={[0, 0.35, 0]} scale={[0.78, 0.5, 0.72]}>
      <meshStandardMaterial color="#f5ebd6" roughness={0.75} transparent={transparent} opacity={opacity} />
    </mesh>
    <mesh castShadow receiveShadow geometry={porvooRoofGeo} position={[0, 0.59, 0]}>
      <meshStandardMaterial color="#5c2d16" roughness={0.7} transparent={transparent} opacity={opacity} />
    </mesh>
    <mesh castShadow geometry={boxGeo} position={[0, 0.37, 0.44]} rotation={[0.35, 0, 0]} scale={[0.72, 0.05, 0.22]}>
      <meshStandardMaterial color="#b91c1c" roughness={0.6} />
    </mesh>
    <WarmWindow position={[0, 0.24, 0.365]} scale={[0.52, 0.18, 0.03]} night={night} color="#fcd34d" />
    <mesh castShadow geometry={cylGeo} position={[0, 0.96, 0.2]} scale={[0.09, 0.14, 0.09]}>
      <meshStandardMaterial color="#78350f" roughness={0.4} metalness={0.2} />
    </mesh>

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
    <mesh castShadow receiveShadow geometry={boxGeo} position={[0, 0.15, 0]} scale={[0.84, 0.3, 0.8]}>
      <meshStandardMaterial color="#64748b" roughness={0.92} transparent={transparent} opacity={opacity} />
    </mesh>
    <mesh castShadow receiveShadow geometry={boxGeo} position={[0, 0.48, 0]} scale={[0.8, 0.36, 0.76]}>
      <meshStandardMaterial color="#0f766e" roughness={0.75} transparent={transparent} opacity={opacity} />
    </mesh>
    <mesh castShadow geometry={boxGeo} position={[0, 0.35, 0.44]} scale={[0.74, 0.08, 0.14]}>
      <meshStandardMaterial color="#78350f" roughness={0.85} />
    </mesh>
    <mesh castShadow receiveShadow geometry={santaRoofGeo} position={[0, 0.65, 0]}>
      <meshStandardMaterial color="#1e293b" roughness={0.75} />
    </mesh>
    <WarmWindow position={[-0.2, 0.5, 0.385]} scale={[0.14, 0.14, 0.03]} night={night} />
    <WarmWindow position={[0.2, 0.5, 0.385]} scale={[0.14, 0.14, 0.03]} night={night} />
    <WarmWindow position={[0, 0.18, 0.405]} scale={[0.22, 0.14, 0.03]} night={night} />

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
      <mesh castShadow receiveShadow geometry={cylGeo} position={[0, 0.08, 0]} scale={[0.44, 0.16, 0.44]}>
        <meshStandardMaterial color="#92400e" roughness={0.85} transparent={transparent} opacity={opacity} />
      </mesh>
      {Array.from({ length: 6 }).map((_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return (
          <mesh key={i} castShadow geometry={cylGeo} position={[Math.cos(a) * 0.34, 0.36, Math.sin(a) * 0.34]} scale={[0.028, 0.42, 0.028]}>
            <meshStandardMaterial color="#fef3c7" roughness={0.6} />
          </mesh>
        );
      })}
      <mesh castShadow receiveShadow geometry={coneGeo} position={[0, 0.74, 0]} scale={[0.48, 0.38, 0.48]}>
        <meshStandardMaterial color="#b45309" roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.52, 0]} geometry={sphereGeo} scale={0.07}>
        <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={night ? 2.6 : 0.4} />
      </mesh>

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
}) => (
  <group>
    <mesh castShadow receiveShadow geometry={boxGeo} position={[0, 0.3, 0]} scale={[0.84, 0.52, 0.78]}>
      <meshStandardMaterial color="#991b1b" roughness={0.75} transparent={transparent} opacity={opacity} />
    </mesh>
    <mesh castShadow receiveShadow geometry={workshopRoofGeo} position={[0, 0.56, 0]}>
      <meshStandardMaterial color="#14532d" roughness={0.75} />
    </mesh>
    <mesh geometry={cylGeo} position={[0, 0.76, 0.43]} rotation={[Math.PI / 2, 0, 0]} scale={[0.11, 0.03, 0.11]}>
      <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={night ? 1.5 : 0.2} metalness={0.7} roughness={0.25} />
    </mesh>
    <WarmWindow position={[-0.22, 0.3, 0.395]} scale={[0.16, 0.2, 0.03]} night={night} />
    <WarmWindow position={[0.22, 0.3, 0.395]} scale={[0.16, 0.2, 0.03]} night={night} />
    <mesh castShadow geometry={boxGeo} position={[0.32, 0.1, 0.43]} scale={[0.12, 0.12, 0.12]}>
      <meshStandardMaterial color="#eab308" roughness={0.5} />
    </mesh>
    <mesh castShadow geometry={boxGeo} position={[-0.32, 0.09, 0.43]} scale={[0.1, 0.1, 0.1]}>
      <meshStandardMaterial color="#38bdf8" roughness={0.5} />
    </mesh>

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

// 7. TÚNEL DE LUZES CONTÍNUO (Over Road or Plaza)
const LightTunnelMesh = ({
  baseY,
  level,
  night,
  alignAlongX,
  transparent,
  opacity,
}: {
  baseY: number;
  level: 1 | 2 | 3;
  night: boolean;
  alignAlongX: boolean;
  transparent?: boolean;
  opacity?: number;
}) => {
  const ribOffsets = [-0.36, -0.12, 0.12, 0.36];
  const archBulbs: [number, number, number][] = useMemo(() => {
    const pts: [number, number, number][] = [];
    const bulbsPerRib = level === 1 ? 5 : level === 2 ? 7 : 9;
    ribOffsets.forEach((zOff) => {
      for (let i = 0; i < bulbsPerRib; i++) {
        const a = (i / (bulbsPerRib - 1)) * Math.PI;
        pts.push([Math.cos(a) * 0.45, 0.24 + Math.sin(a) * 0.48, zOff]);
      }
    });
    return pts;
  }, [level]);

  // If street runs along X, rotate tunnel 90deg around Y so arches span across Z and tunnel extends along X
  const rotY = alignAlongX ? Math.PI / 2 : 0;

  return (
    <group position={[0, baseY, 0]} rotation={[0, rotY, 0]}>
      {/* Side light frame rails */}
      {[-0.46, 0.46].map((rx) => (
        <mesh key={rx} castShadow geometry={boxGeo} position={[rx, 0.14, 0]} scale={[0.04, 0.28, 0.96]}>
          <meshStandardMaterial color="#b45309" metalness={0.6} roughness={0.35} transparent={transparent} opacity={opacity} />
        </mesh>
      ))}

      {/* 4 Glowing LED ribs forming a continuous tunnel */}
      {ribOffsets.map((zOff, idx) => (
        <mesh
          key={idx}
          geometry={torusGeo}
          position={[0, 0.24, zOff]}
          scale={[0.45, 0.46, 0.08]}
        >
          <meshStandardMaterial
            color="#fef08a"
            emissive={idx % 2 === 0 ? '#f59e0b' : '#fde047'}
            emissiveIntensity={night ? 1.85 : 0.35}
            roughness={0.3}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
      ))}

      {/* Top ridge light string */}
      <mesh geometry={boxGeo} position={[0, 0.72, 0]} scale={[0.05, 0.04, 0.98]}>
        <meshStandardMaterial
          color="#fef08a"
          emissive="#fbbf24"
          emissiveIntensity={night ? 2.1 : 0.4}
        />
      </mesh>

      <FairyLightsRow
        positions={archBulbs}
        night={night}
        bulbScale={0.026}
        colors={level === 3 ? ['#fde047', '#38bdf8', '#fb7185', '#4ade80'] : ['#fde047', '#fb923c', '#fef9c3']}
      />

      {level >= 2 && (
        <>
          <GlowingStar position={[0, 0.85, -0.35]} scale={0.65} night={night} />
          <GlowingStar position={[0, 0.85, 0.35]} scale={0.65} night={night} />
        </>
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
  const count = level === 1 ? 36 : level === 2 ? 54 : 76;
  const flakesRef = useRef<THREE.InstancedMesh>(null);
  const nozzleRef = useRef<THREE.Group>(null);

  const seeds = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        angle: ((i * 137.5) % 360) * (Math.PI / 180),
        radius: 0.15 + ((i * 19.7) % 100) / 100 * (level === 1 ? 1.05 : level === 2 ? 1.35 : 1.65),
        speed: 0.45 + (i % 5) * 0.12,
        phase: (i * 0.27) % 1,
        size: 0.026 + (i % 3) * 0.011,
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
        <meshStandardMaterial color="#f1f5f9" roughness={0.85} transparent={transparent} opacity={opacity} />
      </mesh>
      <mesh receiveShadow geometry={cylGeo} position={[0, 0.06, 0]} scale={[0.24, 0.08, 0.24]}>
        <meshStandardMaterial color="#334155" roughness={0.6} />
      </mesh>

      {/* Rotating Snow Cannon Nozzle */}
      <group ref={nozzleRef} position={[0, 0.22, 0]}>
        <mesh castShadow geometry={cylGeo} position={[0, 0.05, 0.06]} rotation={[Math.PI / 3, 0, 0]} scale={[0.1, 0.28, 0.1]}>
          <meshStandardMaterial color="#dc2626" roughness={0.45} metalness={0.3} />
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
        <meshStandardMaterial color="#cbd5e1" roughness={0.75} transparent={transparent} opacity={opacity} />
      </mesh>
      <mesh geometry={cylGeo} position={[0, 0.14, 0]} scale={[0.37, 0.06, 0.37]}>
        <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={night ? 1.5 : 0.3} roughness={0.15} />
      </mesh>
      <mesh castShadow geometry={cylGeo} position={[0, 0.28, 0]} scale={[0.1, 0.34, 0.1]}>
        <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
      </mesh>
      <mesh geometry={cylGeo} position={[0, 0.36, 0]} scale={[0.22, 0.06, 0.22]}>
        <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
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
  transparent,
  opacity,
}: {
  level: 1 | 2 | 3;
  night: boolean;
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
}) => (
  <group>
    <mesh receiveShadow geometry={cylGeo} position={[0, 0.03, 0]} scale={[0.4, 0.06, 0.4]}>
      <meshStandardMaterial color="#e2e8f0" roughness={0.85} transparent={transparent} opacity={opacity} />
    </mesh>
    {/* Snowball tiers */}
    <mesh castShadow geometry={sphereGeo} position={[0, 0.2, 0]} scale={0.18}>
      <meshStandardMaterial color="#ffffff" roughness={0.7} />
    </mesh>
    <mesh castShadow geometry={sphereGeo} position={[0, 0.42, 0]} scale={0.135}>
      <meshStandardMaterial color="#ffffff" roughness={0.7} />
    </mesh>
    <mesh castShadow geometry={sphereGeo} position={[0, 0.59, 0]} scale={0.095}>
      <meshStandardMaterial color="#ffffff" roughness={0.7} />
    </mesh>
    {/* Red Scarf */}
    <mesh geometry={torusGeo} position={[0, 0.51, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.095, 0.095, 0.12]}>
      <meshStandardMaterial color="#dc2626" roughness={0.6} />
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
    {/* Lantern in hand */}
    <mesh geometry={sphereGeo} position={[0.17, 0.42, 0.06]} scale={0.048}>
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

// 12. ÁRVORE DE NATAL GIGANTE
const ChristmasTreeMesh = ({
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
      <mesh receiveShadow geometry={cylGeo} position={[0, 0.04, 0]} scale={[0.42, 0.08, 0.42]}>
        <meshStandardMaterial color="#cbd5e1" roughness={0.9} transparent={transparent} opacity={opacity} />
      </mesh>
      <mesh castShadow geometry={cylGeo} position={[0, 0.18, 0]} scale={[0.09, 0.28, 0.09]}>
        <meshStandardMaterial color="#78350f" roughness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow geometry={coneGeo} position={[0, 0.45, 0]} scale={[0.42, 0.46, 0.42]}>
        <meshStandardMaterial color="#14532d" flatShading roughness={0.85} />
      </mesh>
      <mesh castShadow receiveShadow geometry={coneGeo} position={[0, 0.74, 0]} scale={[0.33, 0.42, 0.33]}>
        <meshStandardMaterial color="#166534" flatShading roughness={0.85} />
      </mesh>
      <mesh castShadow receiveShadow geometry={coneGeo} position={[0, 1.0, 0]} scale={[0.23, 0.36, 0.23]}>
        <meshStandardMaterial color="#15803d" flatShading roughness={0.85} />
      </mesh>

      {[
        [-0.2, 0.13, 0.18, '#ef4444'],
        [0.2, 0.13, 0.15, '#eab308'],
        [0.02, 0.13, -0.22, '#3b82f6'],
      ].map(([gx, gy, gz, gcol], idx) => (
        <mesh key={idx} castShadow geometry={boxGeo} position={[gx as number, gy as number, gz as number]} scale={[0.11, 0.1, 0.11]}>
          <meshStandardMaterial color={gcol as string} roughness={0.5} />
        </mesh>
      ))}

      <FairyLightsRow positions={ornaments} night={night} phaseOffset={phase} />
      <GlowingStar position={[0, 1.24, 0]} scale={level === 3 ? 1.35 : 1.0} night={night} />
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
      pts.push([Math.cos(a) * 0.44, 0.42 + Math.sin(a) * 0.38, 0]);
    }
    return pts;
  }, [level]);

  return (
    <group position={[0, baseY, 0]} rotation={[0, alignAlongX ? Math.PI / 2 : 0, 0]}>
      {[-0.45, 0.45].map((px) => (
        <mesh key={px} castShadow geometry={cylGeo} position={[px, 0.25, 0]} scale={[0.04, 0.5, 0.04]}>
          <meshStandardMaterial color="#b45309" metalness={0.5} roughness={0.4} transparent={transparent} opacity={opacity} />
        </mesh>
      ))}
      <mesh geometry={torusGeo} position={[0, 0.45, 0]} scale={[0.45, 0.42, 0.12]}>
        <meshStandardMaterial color="#166534" emissive="#f59e0b" emissiveIntensity={night ? 0.8 : 0.15} roughness={0.5} />
      </mesh>
      <FairyLightsRow positions={archBulbs} night={night} />
      {level >= 2 && <GlowingStar position={[0, 0.94, 0]} scale={level === 3 ? 1.1 : 0.8} night={night} />}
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
    <mesh castShadow geometry={cylGeo} position={[0, 0.26, 0]} scale={[0.045, 0.52, 0.045]}>
      <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.35} transparent={transparent} opacity={opacity} />
    </mesh>
    <mesh geometry={sphereGeo} position={[0, 0.56, 0]} scale={0.095}>
      <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={night ? 2.6 : 0.45} />
    </mesh>
    <Wreath position={[0, 0.38, 0.05]} />
    {level >= 2 && (
      <>
        <mesh geometry={sphereGeo} position={[0.13, 0.5, 0]} scale={0.055}>
          <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={night ? 2.2 : 0.4} />
        </mesh>
        <mesh geometry={sphereGeo} position={[-0.13, 0.5, 0]} scale={0.055}>
          <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={night ? 2.2 : 0.4} />
        </mesh>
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
    <mesh receiveShadow geometry={cylGeo} position={[0, 0.03, 0]} scale={[0.45, 0.06, 0.45]}>
      <meshStandardMaterial color="#e2e8f0" roughness={0.85} transparent={transparent} opacity={opacity} />
    </mesh>
    <mesh castShadow geometry={boxGeo} position={[-0.14, 0.16, 0]} scale={[0.32, 0.16, 0.22]}>
      <meshStandardMaterial color="#dc2626" emissive="#991b1b" emissiveIntensity={night ? 0.5 : 0.05} roughness={0.4} />
    </mesh>
    <mesh geometry={boxGeo} position={[-0.14, 0.07, 0.1]} scale={[0.38, 0.03, 0.02]}>
      <meshStandardMaterial color="#fbbf24" metalness={0.8} roughness={0.2} />
    </mesh>
    <mesh geometry={boxGeo} position={[-0.14, 0.07, -0.1]} scale={[0.38, 0.03, 0.02]}>
      <meshStandardMaterial color="#fbbf24" metalness={0.8} roughness={0.2} />
    </mesh>
    <group position={[0.2, 0.15, 0]}>
      <mesh castShadow geometry={boxGeo} scale={[0.18, 0.1, 0.09]}>
        <meshStandardMaterial color="#d97706" emissive="#f59e0b" emissiveIntensity={night ? 0.85 : 0.15} roughness={0.4} />
      </mesh>
      <mesh castShadow geometry={boxGeo} position={[0.09, 0.09, 0]} scale={[0.07, 0.1, 0.07]}>
        <meshStandardMaterial color="#d97706" emissive="#f59e0b" emissiveIntensity={night ? 0.85 : 0.15} />
      </mesh>
      <mesh geometry={sphereGeo} position={[0.14, 0.1, 0]} scale={0.025}>
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={night ? 2.8 : 0.8} />
      </mesh>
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
      <mesh receiveShadow geometry={boxGeo} position={[0, 0.02, 0]} scale={[0.88, 0.04, 0.88]}>
        <meshStandardMaterial color="#15803d" roughness={0.95} transparent={transparent} opacity={opacity} />
      </mesh>
      <mesh castShadow geometry={cylGeo} position={[-0.1, 0.36, -0.08]} scale={[0.055, 0.68, 0.055]}>
        <meshStandardMaterial color="#5c4033" roughness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow geometry={cylGeo} position={[-0.1, 0.68, -0.08]} scale={[0.38, 0.1, 0.38]}>
        <meshStandardMaterial color="#14532d" flatShading roughness={0.85} />
      </mesh>
      <mesh castShadow geometry={sphereGeo} position={[0.22, 0.16, 0.2]} scale={[0.16, 0.14, 0.16]}>
        <meshStandardMaterial
          color={variant % 2 === 0 ? '#ec4899' : '#eab308'}
          emissive={variant % 2 === 0 ? '#db2777' : '#ca8a04'}
          emissiveIntensity={night ? 0.55 : 0.05}
          flatShading
        />
      </mesh>
      <mesh castShadow geometry={sphereGeo} position={[-0.22, 0.1, 0.22]} scale={[0.14, 0.1, 0.12]}>
        <meshStandardMaterial color="#64748b" flatShading roughness={0.95} />
      </mesh>

      {level >= 2 && <FairyLightsRow positions={lightPts} night={night} />}
      {level >= 3 && <GlowingStar position={[-0.1, 0.86, -0.08]} scale={0.75} night={night} />}
    </group>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { Canvas, useFrame, useThree, ThreeElements } from '@react-three/fiber';
import { MapControls, OrthographicCamera, Float, Outlines } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingType, Grid, TimeOfDay } from '../types';
import { BUILDINGS, GRID_SIZE } from '../constants';
import { gridToWorld, hasNearbySnow } from '../utils/festivalLogic';
import { MantiqueiraEnvironment } from './scene/MantiqueiraEnvironment';
import { PenedoModel } from './scene/PenedoModels';
import { ParadeSystem, VisitorsSystem } from './scene/ParadeSystem';

declare global {
  namespace JSX {
    interface IntrinsicElements extends ThreeElements {}
  }
}

const getHash = (x: number, y: number) =>
  Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;

const detectSoftwareGl = (): boolean => {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
};

const CobblestoneDetails = React.memo(
  ({
    x,
    y,
    grid,
    yOffset,
    isBridge,
    night,
    paradeActive,
  }: {
    x: number;
    y: number;
    grid: Grid;
    yOffset: number;
    isBridge?: boolean;
    night: boolean;
    paradeActive: boolean;
  }) => {
    const hasUp = y > 0 && grid[y - 1][x].buildingType === BuildingType.Road;
    const hasDown = y < GRID_SIZE - 1 && grid[y + 1][x].buildingType === BuildingType.Road;
    const hasLeft = x > 0 && grid[y][x - 1].buildingType === BuildingType.Road;
    const hasRight = x < GRID_SIZE - 1 && grid[y][x + 1].buildingType === BuildingType.Road;

    const stripeColor = paradeActive && night ? '#fcd34d' : isBridge ? '#b45309' : '#94a3b8';

    return (
      <group position={[0, yOffset, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
          <planeGeometry args={[0.14, 0.14]} />
          <meshStandardMaterial
            color={stripeColor}
            emissive={paradeActive && night ? '#f59e0b' : '#000000'}
            emissiveIntensity={paradeActive && night ? 0.6 : 0}
            roughness={0.9}
          />
        </mesh>
        {hasUp && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, -0.25]}>
            <planeGeometry args={[0.1, 0.5]} />
            <meshStandardMaterial color={stripeColor} roughness={0.9} />
          </mesh>
        )}
        {hasDown && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0.25]}>
            <planeGeometry args={[0.1, 0.5]} />
            <meshStandardMaterial color={stripeColor} roughness={0.9} />
          </mesh>
        )}
        {hasLeft && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.25, 0.002, 0]}>
            <planeGeometry args={[0.5, 0.1]} />
            <meshStandardMaterial color={stripeColor} roughness={0.9} />
          </mesh>
        )}
        {hasRight && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.25, 0.002, 0]}>
            <planeGeometry args={[0.5, 0.1]} />
            <meshStandardMaterial color={stripeColor} roughness={0.9} />
          </mesh>
        )}

        {isBridge && (
          <>
            <mesh position={[0, 0.09, -0.42]} castShadow>
              <boxGeometry args={[0.98, 0.14, 0.05]} />
              <meshStandardMaterial color="#78350f" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.09, 0.42]} castShadow>
              <boxGeometry args={[0.98, 0.14, 0.05]} />
              <meshStandardMaterial color="#78350f" roughness={0.85} />
            </mesh>
            <mesh position={[-0.35, 0.19, 0.42]}>
              <sphereGeometry args={[0.035, 6, 6]} />
              <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={night ? 2.4 : 0.4} />
            </mesh>
            <mesh position={[0.35, 0.19, -0.42]}>
              <sphereGeometry args={[0.035, 6, 6]} />
              <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={night ? 2.4 : 0.4} />
            </mesh>
          </>
        )}
      </group>
    );
  }
);

interface GroundTileProps {
  type: BuildingType;
  x: number;
  y: number;
  isRiver: boolean;
  isSnowy: boolean;
  isSelected: boolean;
  grid: Grid;
  timeOfDay: TimeOfDay;
  paradeActive: boolean;
  onHover: (x: number, y: number) => void;
  onLeave: () => void;
  onClick: (x: number, y: number) => void;
}

const GroundTile = React.memo(
  ({
    type,
    x,
    y,
    isRiver,
    isSnowy,
    isSelected,
    grid,
    timeOfDay,
    paradeActive,
    onHover,
    onLeave,
    onClick,
  }: GroundTileProps) => {
    const [wx, , wz] = gridToWorld(x, y);
    const isNight = timeOfDay === 'night';
    const noise = getHash(x, y);

    let color = isNight ? '#14442e' : '#2c8a56';
    let topY = -0.3;
    const thickness = 0.5;
    let isBridge = false;

    if (isRiver && type !== BuildingType.Road) {
      color = isNight ? '#0e4f6e' : '#0ea5e9';
      topY = -0.37;
    } else if (type === BuildingType.Road) {
      if (isRiver) {
        isBridge = true;
        color = '#92400e';
        topY = -0.26;
      } else {
        color = isSnowy
          ? isNight
            ? '#64748b'
            : '#94a3b8'
          : isNight
          ? '#475569'
          : '#64748b';
        topY = -0.29;
      }
    } else if (type !== BuildingType.None) {
      color = isSnowy ? '#e2e8f0' : isNight ? '#334155' : '#cbd5e1';
      topY = -0.28;
    } else if (isSnowy) {
      color = isNight ? '#cbd5e1' : '#f1f5f9';
      topY = -0.295;
    } else {
      const grassDay = noise > 0.65 ? '#227246' : noise > 0.3 ? '#2c8a56' : '#389e64';
      const grassNight = noise > 0.65 ? '#0f3825' : noise > 0.3 ? '#14442e' : '#185036';
      color = isNight ? grassNight : grassDay;
      topY = -0.3 - noise * 0.05;
    }

    const centerY = topY - thickness / 2;

    return (
      <group>
        <mesh
          position={[wx, centerY, wz]}
          receiveShadow
          castShadow
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') {
              e.stopPropagation();
              onHover(x, y);
            }
          }}
          onPointerOut={(e) => {
            if (e.pointerType === 'mouse') {
              e.stopPropagation();
              onLeave();
            }
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (e.delta <= 10 && e.button === 0) {
              onClick(x, y);
            }
          }}
        >
          <boxGeometry args={[1, thickness, 1]} />
          <meshStandardMaterial
            color={color}
            flatShading
            roughness={isRiver && !isBridge ? 0.15 : 0.92}
            metalness={isRiver && !isBridge ? 0.25 : 0}
          />
          {type === BuildingType.Road && (
            <CobblestoneDetails
              x={x}
              y={y}
              grid={grid}
              yOffset={thickness / 2 + 0.002}
              isBridge={isBridge}
              night={isNight}
              paradeActive={paradeActive}
            />
          )}
        </mesh>

        {isSelected && (
          <mesh position={[wx, -0.25, wz]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
            <ringGeometry args={[0.42, 0.5, 4]} />
            <meshBasicMaterial color="#fbbf24" side={THREE.DoubleSide} />
          </mesh>
        )}
      </group>
    );
  }
);

const Cursor = ({ x, y, color }: { x: number; y: number; color: string }) => {
  const [wx, , wz] = gridToWorld(x, y);
  return (
    <mesh position={[wx, -0.24, wz]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <planeGeometry args={[0.98, 0.98]} />
      <meshBasicMaterial color={color} transparent opacity={0.35} side={THREE.DoubleSide} depthTest={false} />
      <Outlines thickness={0.04} color={color} />
    </mesh>
  );
};

const SceneController = ({
  timeOfDay,
  followParade,
  paradeTargetRef,
  controlsRef,
  resetCamTrigger,
  defaultZoom,
  zoomRequest,
}: {
  timeOfDay: TimeOfDay;
  followParade: boolean;
  paradeTargetRef: React.RefObject<THREE.Vector3>;
  controlsRef: React.RefObject<any>;
  resetCamTrigger: number;
  defaultZoom: number;
  zoomRequest?: { dir: 1 | -1; seq: number } | null;
}) => {
  const { scene, camera } = useThree();
  const isNight = timeOfDay === 'night';
  const bgColor = isNight ? '#07121e' : '#7dd3fc';

  useEffect(() => {
    scene.background = new THREE.Color(bgColor);
    scene.fog = new THREE.FogExp2(bgColor, isNight ? 0.015 : 0.009);
  }, [scene, bgColor, isNight]);

  useEffect(() => {
    if (resetCamTrigger > 0 && controlsRef.current) {
      controlsRef.current.target.set(0, -0.4, 0);
      if ('zoom' in camera) {
        (camera as THREE.OrthographicCamera).zoom = defaultZoom;
        (camera as THREE.OrthographicCamera).updateProjectionMatrix();
      }
      controlsRef.current.update();
    }
  }, [resetCamTrigger, controlsRef, camera, defaultZoom]);

  useEffect(() => {
    if (!zoomRequest || zoomRequest.seq === 0 || !controlsRef.current) return;
    if ('zoom' in camera) {
      const ortho = camera as THREE.OrthographicCamera;
      const factor = zoomRequest.dir > 0 ? 1.22 : 1 / 1.22;
      ortho.zoom = THREE.MathUtils.clamp(ortho.zoom * factor, 13, 110);
      ortho.updateProjectionMatrix();
      controlsRef.current.update();
    }
  }, [zoomRequest, camera, controlsRef]);

  useFrame((_, delta) => {
    if (followParade && controlsRef.current && paradeTargetRef.current) {
      const target = controlsRef.current.target as THREE.Vector3;
      target.x = THREE.MathUtils.damp(target.x, paradeTargetRef.current.x, 4, delta);
      target.z = THREE.MathUtils.damp(target.z, paradeTargetRef.current.z, 4, delta);
      controlsRef.current.update();
    }
  });

  return null;
};

interface IsoMapProps {
  grid: Grid;
  onTileClick: (x: number, y: number) => void;
  selectedTool: BuildingType;
  selectedTile: { x: number; y: number } | null;
  tourists: number;
  timeOfDay: TimeOfDay;
  paradeActive: boolean;
  followParade: boolean;
  resetCamTrigger: number;
  zoomRequest?: { dir: 1 | -1; seq: number } | null;
  onParadeProgress?: (pct: number) => void;
  onParadeComplete?: () => void;
}

const IsoMap: React.FC<IsoMapProps> = ({
  grid,
  onTileClick,
  selectedTool,
  selectedTile,
  tourists,
  timeOfDay,
  paradeActive,
  followParade,
  resetCamTrigger,
  zoomRequest,
  onParadeProgress,
  onParadeComplete,
}) => {
  const [hoveredTile, setHoveredTile] = useState<{ x: number; y: number } | null>(null);
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const isMobileViewport = useMemo(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
    []
  );
  const defaultZoom = useMemo(() => {
    if (typeof window === 'undefined') return 44;
    if (window.innerWidth < 640) return 22;
    if (window.innerWidth < 1024) return 32;
    return 44;
  }, []);
  const controlsRef = useRef<any>(null);
  const paradeTargetRef = useRef(new THREE.Vector3(0, -0.4, 0));
  const activePointersRef = useRef(new Set<number>());
  const hadMultiTouchRef = useRef(false);

  const handleHover = useCallback((x: number, y: number) => {
    setHoveredTile({ x, y });
  }, []);

  const handleLeave = useCallback(() => {
    setHoveredTile(null);
  }, []);

  const handleTileTap = useCallback(
    (x: number, y: number) => {
      if (hadMultiTouchRef.current) return;
      onTileClick(x, y);
    },
    [onTileClick]
  );

  const handleParadePos = useCallback((x: number, y: number, z: number) => {
    paradeTargetRef.current.set(x, y, z);
  }, []);

  const isNight = timeOfDay === 'night';
  const hoveredCell = hoveredTile ? grid[hoveredTile.y][hoveredTile.x] : null;

  const canPlaceHere = useMemo(() => {
    if (!hoveredCell) return false;
    if (selectedTool === BuildingType.Inspect || selectedTool === BuildingType.None) return false;
    if (selectedTool === BuildingType.LightArch) {
      return (
        (!hoveredCell.isRiver && hoveredCell.buildingType === BuildingType.None) ||
        (hoveredCell.buildingType === BuildingType.Road && !hoveredCell.hasArch && !hoveredCell.hasTunnel)
      );
    }
    if (selectedTool === BuildingType.LightTunnel) {
      return (
        (!hoveredCell.isRiver && hoveredCell.buildingType === BuildingType.None) ||
        (hoveredCell.buildingType === BuildingType.Road && !hoveredCell.hasTunnel)
      );
    }
    if (selectedTool === BuildingType.Road) {
      return hoveredCell.buildingType === BuildingType.None;
    }
    return !hoveredCell.isRiver && hoveredCell.buildingType === BuildingType.None;
  }, [hoveredCell, selectedTool]);

  const previewPos = hoveredTile ? gridToWorld(hoveredTile.x, hoveredTile.y) : [0, 0, 0];

  const cursorColor = useMemo(() => {
    if (selectedTool === BuildingType.None) return '#ef4444';
    if (selectedTool === BuildingType.Inspect) return '#f59e0b';
    return canPlaceHere ? '#fde047' : '#ef4444';
  }, [selectedTool, canPlaceHere]);

  return (
    <div
      className={`absolute inset-0 touch-none ${isNight ? 'bg-[#07121e]' : 'bg-sky-300'}`}
      onPointerDownCapture={(e) => {
        activePointersRef.current.add(e.pointerId);
        if (activePointersRef.current.size > 1) {
          hadMultiTouchRef.current = true;
          setHoveredTile(null);
        }
      }}
      onPointerUpCapture={(e) => {
        activePointersRef.current.delete(e.pointerId);
        if (activePointersRef.current.size === 0) {
          window.setTimeout(() => {
            hadMultiTouchRef.current = false;
          }, 80);
        }
      }}
      onPointerCancelCapture={(e) => {
        activePointersRef.current.delete(e.pointerId);
        if (activePointersRef.current.size === 0) {
          hadMultiTouchRef.current = false;
        }
      }}
    >
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : isMobileViewport ? [1, 1.5] : [1, 1.75]}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: isNight ? 1.18 : 1.04,
        }}
      >
        <OrthographicCamera makeDefault zoom={defaultZoom} position={[20, 19, 20]} near={-100} far={220} />

        <MapControls
          ref={controlsRef}
          enableRotate
          enableZoom
          enablePan
          enableDamping={!isSoftwareGl}
          dampingFactor={0.08}
          minZoom={13}
          maxZoom={110}
          maxPolarAngle={Math.PI / 2.25}
          minPolarAngle={0.22}
          touches={{
            ONE: THREE.TOUCH.PAN,
            TWO: THREE.TOUCH.DOLLY_ROTATE,
          }}
          target={[0, -0.4, 0]}
        />

        <SceneController
          timeOfDay={timeOfDay}
          followParade={followParade && paradeActive}
          paradeTargetRef={paradeTargetRef}
          controlsRef={controlsRef}
          resetCamTrigger={resetCamTrigger}
          defaultZoom={defaultZoom}
          zoomRequest={zoomRequest}
        />

        {/* Day vs Parade Night Lighting Rig */}
        <hemisphereLight
          color={isNight ? '#3b5998' : '#e0f2fe'}
          groundColor={isNight ? '#0b221a' : '#166534'}
          intensity={isNight ? 0.6 : 1.0}
        />
        <directionalLight
          castShadow={!isSoftwareGl}
          position={[14, 22, 10]}
          intensity={isNight ? 0.78 : 2.1}
          color={isNight ? '#a5b4fc' : '#fffbeb'}
          shadow-mapSize={isMobileViewport ? [1024, 1024] : [2048, 2048]}
          shadow-camera-left={-15}
          shadow-camera-right={15}
          shadow-camera-top={15}
          shadow-camera-bottom={-15}
          shadow-bias={-0.0005}
          shadow-normalBias={0.02}
        />
        <pointLight
          position={[0, 2.6, -1]}
          color="#fbbf24"
          intensity={isNight ? 2.8 : 0.2}
          distance={16}
          decay={2}
        />

        <MantiqueiraEnvironment
          timeOfDay={timeOfDay}
          paradeActive={paradeActive}
          isSoftwareGl={isSoftwareGl}
        />

        <group>
          {grid.map((row, y) =>
            row.map((tile, x) => {
              const [wx, , wz] = gridToWorld(x, y);
              const isSel = selectedTile?.x === x && selectedTile?.y === y;
              const isSnowy = hasNearbySnow(grid, x, y);
              const hasModel =
                tile.buildingType !== BuildingType.None &&
                (tile.buildingType !== BuildingType.Road || tile.hasArch || tile.hasTunnel);

              return (
                <React.Fragment key={`${x}-${y}`}>
                  <GroundTile
                    type={tile.buildingType}
                    x={x}
                    y={y}
                    isRiver={Boolean(tile.isRiver)}
                    isSnowy={isSnowy}
                    isSelected={isSel}
                    grid={grid}
                    timeOfDay={timeOfDay}
                    paradeActive={paradeActive}
                    onHover={handleHover}
                    onLeave={handleLeave}
                    onClick={handleTileTap}
                  />

                  {hasModel && (
                    <group position={[wx, 0, wz]} raycast={() => null}>
                      <PenedoModel
                        type={tile.buildingType}
                        level={tile.level}
                        variant={tile.variant}
                        x={x}
                        y={y}
                        grid={grid}
                        timeOfDay={timeOfDay}
                        hasArch={tile.hasArch}
                        hasTunnel={tile.hasTunnel}
                      />
                    </group>
                  )}
                </React.Fragment>
              );
            })
          )}

          <group raycast={() => null}>
            <ParadeSystem
              grid={grid}
              paradeActive={paradeActive}
              timeOfDay={timeOfDay}
              followParade={followParade}
              onParadePosition={handleParadePos}
              onParadeProgress={onParadeProgress}
              onParadeComplete={onParadeComplete}
            />

            <VisitorsSystem tourists={tourists} grid={grid} paradeActive={paradeActive} />

            {canPlaceHere && hoveredTile && selectedTool !== BuildingType.Road && (
              <group position={[previewPos[0], 0, previewPos[2]]}>
                <Float speed={3} rotationIntensity={0} floatIntensity={0.08} floatingRange={[0, 0.08]}>
                  <PenedoModel
                    type={selectedTool}
                    level={1}
                    variant={(hoveredTile.x * 7 + hoveredTile.y * 13) % 6}
                    x={hoveredTile.x}
                    y={hoveredTile.y}
                    grid={grid}
                    timeOfDay={timeOfDay}
                    transparent
                    opacity={0.72}
                  />
                </Float>
              </group>
            )}

            {hoveredTile && (
              <Cursor x={hoveredTile.x} y={hoveredTile.y} color={cursorColor} />
            )}
          </group>
        </group>
      </Canvas>
    </div>
  );
};

export default IsoMap;
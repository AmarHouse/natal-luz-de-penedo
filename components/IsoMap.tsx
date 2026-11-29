/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { Canvas, useFrame, useThree, ThreeElements } from '@react-three/fiber';
import { MapControls, OrthographicCamera, PerspectiveCamera, Float, Outlines } from '@react-three/drei';
import * as THREE from 'three';
import {
  BuildingType,
  Grid,
  ParadeTelemetry,
  TimeOfDay,
  VideoAspectRatio,
  VideoCameraMode,
} from '../types';
import { BUILDINGS, GRID_SIZE } from '../constants';
import { computeParadeCurve, gridToWorld, hasNearbySnow } from '../utils/festivalLogic';
import { MantiqueiraEnvironment } from './scene/MantiqueiraEnvironment';
import { PenedoModel, SharedFestivalLightAnimator } from './scene/PenedoModels';
import { ParadeSystem, VisitorsSystem } from './scene/ParadeSystem';
import { ShowtimeAtmosphere } from './scene/ShowtimeEffects';

const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _roadPt = new THREE.Vector3();
const _roadTan = new THREE.Vector3();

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

const tileBoxGeo = new THREE.BoxGeometry(1, 0.5, 1);
const cobbleCenterGeo = new THREE.PlaneGeometry(0.14, 0.14);
const cobbleVertGeo = new THREE.PlaneGeometry(0.1, 0.5);
const cobbleHorizGeo = new THREE.PlaneGeometry(0.5, 0.1);
const bridgeSideRailGeo = new THREE.BoxGeometry(0.98, 0.14, 0.05);
const bridgeLampSphereGeo = new THREE.SphereGeometry(0.035, 6, 6);
const selectedRingGeo = new THREE.RingGeometry(0.42, 0.5, 4);
const selectedRingMat = new THREE.MeshBasicMaterial({ color: '#fbbf24', side: THREE.DoubleSide });

const groundMatPool = new Map<string, THREE.MeshStandardMaterial>();
function getGroundStdMat(
  color: string,
  roughness: number,
  metalness = 0,
  flatShading = false,
  emissive = '#000000',
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}|${metalness}|${flatShading ? 1 : 0}|${emissive}|${emissiveIntensity}`;
  let mat = groundMatPool.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      flatShading,
      emissive,
      emissiveIntensity,
    });
    groundMatPool.set(key, mat);
  }
  return mat;
}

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
    const centerMat = getGroundStdMat(
      stripeColor,
      0.9,
      0,
      false,
      paradeActive && night ? '#f59e0b' : '#000000',
      paradeActive && night ? 0.6 : 0
    );
    const armMat = getGroundStdMat(stripeColor, 0.9);
    const railMat = getGroundStdMat('#78350f', 0.85);
    const lampMat = getGroundStdMat('#fef08a', 0.5, 0, false, '#fbbf24', night ? 2.4 : 0.4);

    return (
      <group position={[0, yOffset, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} geometry={cobbleCenterGeo} material={centerMat} />
        {hasUp && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, -0.25]} geometry={cobbleVertGeo} material={armMat} />
        )}
        {hasDown && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0.25]} geometry={cobbleVertGeo} material={armMat} />
        )}
        {hasLeft && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.25, 0.002, 0]} geometry={cobbleHorizGeo} material={armMat} />
        )}
        {hasRight && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.25, 0.002, 0]} geometry={cobbleHorizGeo} material={armMat} />
        )}

        {isBridge && (
          <>
            <mesh position={[0, 0.09, -0.42]} geometry={bridgeSideRailGeo} material={railMat} />
            <mesh position={[0, 0.09, 0.42]} geometry={bridgeSideRailGeo} material={railMat} />
            <mesh position={[-0.35, 0.19, 0.42]} geometry={bridgeLampSphereGeo} material={lampMat} />
            <mesh position={[0.35, 0.19, -0.42]} geometry={bridgeLampSphereGeo} material={lampMat} />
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
  interactive: boolean;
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
    interactive,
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

    let color = isNight ? '#195439' : '#2c8a56';
    let topY = -0.3;
    const thickness = 0.5;
    let isBridge = false;

    if (isRiver && type !== BuildingType.Road) {
      color = isNight ? '#115d82' : '#0ea5e9';
      topY = -0.37;
    } else if (type === BuildingType.Road) {
      if (isRiver) {
        isBridge = true;
        color = '#92400e';
        topY = -0.26;
      } else {
        color = isSnowy
          ? isNight
            ? '#6f829c'
            : '#94a3b8'
          : isNight
          ? '#526277'
          : '#64748b';
        topY = -0.29;
      }
    } else if (type !== BuildingType.None) {
      color = isSnowy ? '#e2e8f0' : isNight ? '#475569' : '#cbd5e1';
      topY = -0.28;
    } else if (isSnowy) {
      color = isNight ? '#cbd5e1' : '#f1f5f9';
      topY = -0.295;
    } else {
      const grassDay = noise > 0.65 ? '#227246' : noise > 0.3 ? '#2c8a56' : '#389e64';
      const grassNight = noise > 0.65 ? '#154931' : noise > 0.3 ? '#1a573b' : '#1f6444';
      color = isNight ? grassNight : grassDay;
      topY = -0.3 - noise * 0.05;
    }

    const centerY = topY - thickness / 2;
    const tileMat = getGroundStdMat(
      color,
      isRiver && !isBridge ? 0.15 : 0.92,
      isRiver && !isBridge ? 0.25 : 0,
      true
    );

    return (
      <group>
        <mesh
          position={[wx, centerY, wz]}
          geometry={tileBoxGeo}
          material={tileMat}
          receiveShadow
          onPointerEnter={
            interactive
              ? (e) => {
                  if (e.pointerType === 'mouse') {
                    e.stopPropagation();
                    onHover(x, y);
                  }
                }
              : undefined
          }
          onPointerOut={
            interactive
              ? (e) => {
                  if (e.pointerType === 'mouse') {
                    e.stopPropagation();
                    onLeave();
                  }
                }
              : undefined
          }
          onClick={
            interactive
              ? (e) => {
                  e.stopPropagation();
                  if (e.delta <= 10 && e.button === 0) {
                    onClick(x, y);
                  }
                }
              : undefined
          }
        >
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
          <mesh
            position={[wx, -0.25, wz]}
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={selectedRingGeo}
            material={selectedRingMat}
            raycast={() => null}
          />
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

type DirectorShot =
  | 'sleigh'
  | 'street'
  | 'rooftop'
  | 'rudolph_low'
  | 'procession'
  | 'drone';

const DIRECTOR_SEQUENCE: DirectorShot[] = [
  'sleigh',
  'street',
  'rooftop',
  'rudolph_low',
  'procession',
  'drone',
];

export interface StudioFrameController {
  setManualMode: (manual: boolean) => void;
  advanceFrame: (simTimeSec: number) => void;
}

const SceneController = ({
  timeOfDay,
  followParade,
  paradeActive,
  paradeCurve,
  paradeTargetRef,
  controlsRef,
  resetCamTrigger,
  defaultZoom,
  zoomRequest,
  studioActive,
  studioAspectRatio,
  cameraMode,
  paradeDurationOverrideSec,
  telemetryRef,
  isSoftwareGl,
  isMobileViewport,
  onCanvasReady,
  onFrameControllerReady,
}: {
  timeOfDay: TimeOfDay;
  followParade: boolean;
  paradeActive: boolean;
  paradeCurve: THREE.CatmullRomCurve3 | null;
  paradeTargetRef: React.RefObject<THREE.Vector3>;
  controlsRef: React.RefObject<any>;
  resetCamTrigger: number;
  defaultZoom: number;
  zoomRequest?: { dir: 1 | -1; seq: number } | null;
  studioActive: boolean;
  studioAspectRatio: VideoAspectRatio;
  cameraMode: VideoCameraMode;
  paradeDurationOverrideSec: number | null;
  telemetryRef: React.MutableRefObject<ParadeTelemetry>;
  isSoftwareGl: boolean;
  isMobileViewport: boolean;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
  onFrameControllerReady?: (ctrl: StudioFrameController | null) => void;
}) => {
  const { scene, camera, gl, size, setFrameloop, advance } = useThree();
  const isNight = timeOfDay === 'night';
  const bgColor = isNight ? '#07121e' : '#7dd3fc';
  const studioClockRef = useRef(0);
  const smoothedLookRef = useRef(new THREE.Vector3(0, 0.2, 0));
  const lastShotRef = useRef<string | null>(null);
  const wasParadeActiveRef = useRef(false);
  const camInitializedRef = useRef(false);
  const manualModeRef = useRef(false);

  useEffect(() => {
    if (studioActive) {
      studioClockRef.current = 0;
      lastShotRef.current = null;
      camInitializedRef.current = false;
      if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera && cameraMode !== 'free') {
        const persp = camera as THREE.PerspectiveCamera;
        persp.fov = studioAspectRatio === '9:16' ? 54 : 44;
        persp.updateProjectionMatrix();
      }
    }
  }, [studioActive, studioAspectRatio, cameraMode, camera]);

  useEffect(() => {
    onCanvasReady?.(gl.domElement);
  }, [gl, onCanvasReady]);

  useEffect(() => {
    const controller: StudioFrameController = {
      setManualMode: (manual: boolean) => {
        manualModeRef.current = manual;
        setFrameloop(manual ? 'never' : 'always');
      },
      advanceFrame: (simTimeSec: number) => {
        advance(simTimeSec, true);
      },
    };
    onFrameControllerReady?.(controller);
    return () => {
      if (manualModeRef.current) {
        manualModeRef.current = false;
        setFrameloop('always');
      }
      onFrameControllerReady?.(null);
    };
  }, [setFrameloop, advance, onFrameControllerReady]);

  // Match WebGL resolution cleanly to HD 720p during Video Studio without wasteful 2x+ oversampling
  useEffect(() => {
    if (isSoftwareGl) {
      gl.setPixelRatio(1);
      return;
    }
    const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    if (studioActive) {
      const minSide = Math.max(240, Math.min(size.width, size.height));
      const studioDpr = THREE.MathUtils.clamp(720 / minSide, 0.75, 1.25);
      gl.setPixelRatio(studioDpr);
    } else {
      const playDpr = Math.min(nativeDpr, isMobileViewport ? 1.5 : 1.75);
      gl.setPixelRatio(playDpr);
    }
  }, [gl, studioActive, isSoftwareGl, isMobileViewport, size.width, size.height]);

  useEffect(() => {
    scene.background = new THREE.Color(bgColor);
    scene.fog = new THREE.FogExp2(bgColor, isNight ? 0.015 : 0.009);
  }, [scene, bgColor, isNight]);

  useEffect(() => {
    if (resetCamTrigger > 0 && controlsRef.current) {
      controlsRef.current.target.set(0, -0.4, 0);
      if ('zoom' in camera && !(camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
        (camera as THREE.OrthographicCamera).zoom = defaultZoom;
        (camera as THREE.OrthographicCamera).updateProjectionMatrix();
      }
      controlsRef.current.update();
    }
  }, [resetCamTrigger, controlsRef, camera, defaultZoom]);

  useEffect(() => {
    if (!zoomRequest || zoomRequest.seq === 0 || !controlsRef.current) return;
    if ('zoom' in camera && !(camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const ortho = camera as THREE.OrthographicCamera;
      const factor = zoomRequest.dir > 0 ? 1.22 : 1 / 1.22;
      ortho.zoom = THREE.MathUtils.clamp(ortho.zoom * factor, 13, 110);
      ortho.updateProjectionMatrix();
      controlsRef.current.update();
    }
  }, [zoomRequest, camera, controlsRef]);

  useFrame((_, delta) => {
    const safeDelta = Math.min(delta, 0.1);

    if (studioActive && cameraMode !== 'free') {
      // Reset shot clock and snap camera pose immediately the moment the live parade starts
      if (paradeActive && !wasParadeActiveRef.current) {
        studioClockRef.current = 0;
        lastShotRef.current = null;
        camInitializedRef.current = false;
      }
      wasParadeActiveRef.current = paradeActive;

      studioClockRef.current += safeDelta;
      const t = studioClockRef.current;
      const isPortrait = studioAspectRatio === '9:16';
      const tel = telemetryRef.current;

      let sx: number;
      let sy: number;
      let sz: number;
      let fx: number;
      let fz: number;
      let u = 0;

      if (tel.active && paradeActive) {
        sx = tel.x;
        sy = tel.y;
        sz = tel.z;
        const len = Math.hypot(tel.tx, tel.tz) || 1;
        fx = tel.tx / len;
        fz = tel.tz / len;
        u = tel.u;
      } else if (paradeCurve) {
        paradeCurve.getPointAt(0, _roadPt);
        paradeCurve.getTangentAt(0, _roadTan);
        sx = _roadPt.x;
        sy = _roadPt.y;
        sz = _roadPt.z;
        const len = Math.hypot(_roadTan.x, _roadTan.z) || 1;
        fx = _roadTan.x / len;
        fz = _roadTan.z / len;
      } else {
        sx = 0;
        sy = -0.22;
        sz = -0.5;
        fx = 1;
        fz = 0;
      }

      const rx = -fz;
      const rz = fx;
      const curveLen = paradeCurve ? Math.max(paradeCurve.getLength(), 4) : 12;

      const sampleAlongRoad = (metersDelta: number, out: THREE.Vector3, outTan?: THREE.Vector3) => {
        if (!paradeCurve) {
          out.set(sx + fx * metersDelta, sy, sz + fz * metersDelta);
          if (outTan) outTan.set(fx, 0, fz);
          return;
        }
        const targetU = u + metersDelta / curveLen;
        if (targetU <= 0) {
          paradeCurve.getPointAt(0, out);
          paradeCurve.getTangentAt(0, _roadTan);
          if (targetU < 0) out.addScaledVector(_roadTan, targetU * curveLen);
          if (outTan) outTan.copy(_roadTan);
        } else if (targetU >= 1) {
          paradeCurve.getPointAt(1, out);
          paradeCurve.getTangentAt(1, _roadTan);
          if (targetU > 1) out.addScaledVector(_roadTan, (targetU - 1) * curveLen);
          if (outTan) outTan.copy(_roadTan);
        } else {
          paradeCurve.getPointAt(targetU, out);
          if (outTan) paradeCurve.getTangentAt(targetU, outTan);
        }
      };

      let activeShot: DirectorShot =
        cameraMode === 'street' || cameraMode === 'sleigh' || cameraMode === 'drone'
          ? cameraMode
          : 'drone';

      if (cameraMode === 'director') {
        if (!paradeActive) {
          activeShot = 'drone';
        } else {
          const totalParadeSec = paradeDurationOverrideSec ?? 24;
          const slotDur = totalParadeSec <= 12 ? 2.4 : totalParadeSec <= 26 ? 3.4 : 3.9;
          // Grand aerial drone finale in the final ~2.5s of the parade
          if (totalParadeSec >= 8 && t >= totalParadeSec - 2.6) {
            activeShot = 'drone';
          } else {
            const slot = Math.floor(t / slotDur) % DIRECTOR_SEQUENCE.length;
            activeShot = DIRECTOR_SEQUENCE[slot];
          }
        }
      }

      const shotChanged = lastShotRef.current !== null && lastShotRef.current !== activeShot;
      const isInitialPose = !camInitializedRef.current;
      lastShotRef.current = activeShot;
      camInitializedRef.current = true;

      if (activeShot === 'sleigh') {
        // Gentle hero bow-orbit framing Santa, sleigh gold trim, gifts, and spotlight without clipping
        const az = Math.sin(t * 0.52) * 0.42 - 0.16;
        const c = Math.cos(az);
        const s = Math.sin(az);
        const dirX = fx * c - rx * s;
        const dirZ = fz * c - rz * s;
        const dist = isPortrait ? 1.24 : 1.04;
        _camGoal.set(
          sx + dirX * dist,
          sy + (isPortrait ? 0.54 : 0.48) + Math.sin(t * 0.75) * 0.035,
          sz + dirZ * dist
        );
        _lookGoal.set(sx + fx * 0.08, sy + 0.3, sz + fz * 0.08);
      } else if (activeShot === 'street') {
        // Curve-aware corridor shot gliding down Penedo's illuminated avenue ahead of Rudolph
        sampleAlongRoad(isPortrait ? 1.88 : 1.66, _roadPt, _roadTan);
        const tLen = Math.hypot(_roadTan.x, _roadTan.z) || 1;
        const crx = -_roadTan.z / tLen;
        const crz = _roadTan.x / tLen;
        const weave = Math.sin(t * 0.65) * 0.2;
        _camGoal.set(
          _roadPt.x + crx * weave,
          _roadPt.y + 0.46 + Math.sin(t * 0.9) * 0.04,
          _roadPt.z + crz * weave
        );
        _lookGoal.set(sx + fx * 0.36, sy + 0.28, sz + fz * 0.36);
      } else if (activeShot === 'rudolph_low') {
        // Dramatic curb-level hero angle looking upward through Rudolph, Santa, glowing arches & sky beams
        sampleAlongRoad(isPortrait ? 1.56 : 1.36, _roadPt, _roadTan);
        const tLen = Math.hypot(_roadTan.x, _roadTan.z) || 1;
        const crx = -_roadTan.z / tLen;
        const crz = _roadTan.x / tLen;
        _camGoal.set(
          _roadPt.x - crx * 0.28,
          _roadPt.y + 0.27,
          _roadPt.z - crz * 0.28
        );
        _lookGoal.set(sx + fx * 0.28, sy + 0.36, sz + fz * 0.28);
      } else if (activeShot === 'procession') {
        // Elevated diagonal tracking glide capturing all 4 parade units (Reindeer -> Santa -> Elves -> Floats)
        sampleAlongRoad(-0.45, _roadPt, _roadTan);
        const tLen = Math.hypot(_roadTan.x, _roadTan.z) || 1;
        const crx = -_roadTan.z / tLen;
        const crz = _roadTan.x / tLen;
        const sideDist = isPortrait ? 1.9 : 1.58;
        _camGoal.set(
          _roadPt.x + crx * sideDist,
          _roadPt.y + 1.38 + Math.sin(t * 0.6) * 0.08,
          _roadPt.z + crz * sideDist
        );
        _lookGoal.set(sx - fx * 0.28, sy + 0.24, sz - fz * 0.28);
      } else if (activeShot === 'rooftop') {
        // Medium-altitude village jib showcasing the 4-sided glowing building windows around the parade
        const angle = t * 0.32 + 0.4;
        const radius = isPortrait ? 3.15 : 2.75;
        _camGoal.set(
          sx + Math.cos(angle) * radius,
          sy + 1.78 + Math.sin(t * 0.55) * 0.2,
          sz + Math.sin(angle) * radius
        );
        _lookGoal.set(sx + fx * 0.14, sy + 0.22, sz + fz * 0.14);
      } else {
        // Grand Serra da Mantiqueira aerial drone orbit + crane altitude sweep
        const angle = t * 0.24 + 0.72;
        const radius = (isPortrait ? 4.95 : 4.25) + Math.sin(t * 0.35) * 0.75;
        const alt = 3.25 + Math.sin(t * 0.42) * 0.75;
        _camGoal.set(
          sx * 0.65 + Math.cos(angle) * radius,
          alt,
          sz * 0.65 + Math.sin(angle) * radius
        );
        _lookGoal.set(sx * 0.6, 0.12, sz * 0.6);
      }

      if (isInitialPose || (cameraMode === 'director' && shotChanged)) {
        // Clean cinema match-cut on Director switches so camera never clips through buildings mid-flight
        camera.position.copy(_camGoal);
        smoothedLookRef.current.copy(_lookGoal);
      } else {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 5.2, safeDelta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 5.2, safeDelta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 5.2, safeDelta);
        smoothedLookRef.current.x = THREE.MathUtils.damp(smoothedLookRef.current.x, _lookGoal.x, 6.2, safeDelta);
        smoothedLookRef.current.y = THREE.MathUtils.damp(smoothedLookRef.current.y, _lookGoal.y, 6.2, safeDelta);
        smoothedLookRef.current.z = THREE.MathUtils.damp(smoothedLookRef.current.z, _lookGoal.z, 6.2, safeDelta);
      }
      camera.lookAt(smoothedLookRef.current);
      return;
    }

    wasParadeActiveRef.current = paradeActive;

    if (followParade && controlsRef.current && paradeTargetRef.current) {
      const target = controlsRef.current.target as THREE.Vector3;
      target.x = THREE.MathUtils.damp(target.x, paradeTargetRef.current.x, 4, safeDelta);
      target.z = THREE.MathUtils.damp(target.z, paradeTargetRef.current.z, 4, safeDelta);
      controlsRef.current.update();
    }
  });

  return null;
};

const SweepingVillagePointLight = ({
  isNight,
  showtimeActive,
}: {
  isNight: boolean;
  showtimeActive: boolean;
}) => {
  const lightRef = useRef<THREE.PointLight>(null);

  useFrame(({ clock }) => {
    if (!lightRef.current) return;
    if (isNight && showtimeActive) {
      const t = clock.elapsedTime;
      lightRef.current.position.set(
        Math.sin(t * 0.45) * 4.2,
        3.4,
        Math.cos(t * 0.34) * 3.8
      );
    } else {
      lightRef.current.position.set(0, 3.2, -0.5);
    }
  });

  return (
    <pointLight
      ref={lightRef}
      position={[0, 3.2, -0.5]}
      color="#fde68a"
      intensity={isNight ? (showtimeActive ? 22 : 11.5) : 0.2}
      distance={24}
      decay={1.15}
    />
  );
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
  studioActive?: boolean;
  studioAspectRatio?: VideoAspectRatio;
  studioCameraMode?: VideoCameraMode;
  paradeDurationOverrideSec?: number | null;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
  onFrameControllerReady?: (ctrl: StudioFrameController | null) => void;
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
  studioActive = false,
  studioAspectRatio = '9:16',
  studioCameraMode = 'director',
  paradeDurationOverrideSec = null,
  onCanvasReady,
  onFrameControllerReady,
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
    if (window.innerWidth < 400) return 21;
    if (window.innerWidth < 640) return 24;
    if (window.innerWidth < 1024) return 32;
    return 44;
  }, []);
  const controlsRef = useRef<any>(null);
  const paradeTargetRef = useRef(new THREE.Vector3(0, -0.4, 0));
  const telemetryRef = useRef<ParadeTelemetry>({
    active: false,
    u: 0,
    x: 0,
    y: -0.22,
    z: 0,
    tx: 1,
    tz: 0,
  });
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
      if (hadMultiTouchRef.current || studioActive) return;
      onTileClick(x, y);
    },
    [onTileClick, studioActive]
  );

  const handleParadePos = useCallback((x: number, y: number, z: number) => {
    paradeTargetRef.current.set(x, y, z);
  }, []);

  const isNight = timeOfDay === 'night';
  const showtimeActive = studioActive || paradeActive;
  const usePerspectiveStudio = studioActive && studioCameraMode !== 'free';
  const paradeCurve = useMemo(() => computeParadeCurve(grid).curve, [grid]);
  const hoveredCell = !studioActive && hoveredTile ? grid[hoveredTile.y][hoveredTile.x] : null;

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

  const wrapperClass = studioActive
    ? 'absolute inset-0 flex items-center justify-center bg-[#040a10] p-1 sm:p-4 touch-none'
    : `absolute inset-0 touch-none ${isNight ? 'bg-[#07121e]' : 'bg-sky-300'}`;

  const canvasBoxClass = studioActive
    ? studioAspectRatio === '9:16'
      ? 'relative h-full max-h-[calc(100dvh-8px)] sm:max-h-[calc(100dvh-16px)] aspect-[9/16] max-w-full rounded-2xl overflow-hidden shadow-2xl border border-amber-400/30'
      : 'relative w-full max-w-[1100px] aspect-[16/9] max-h-[calc(100dvh-8px)] sm:max-h-[calc(100dvh-16px)] rounded-2xl overflow-hidden shadow-2xl border border-amber-400/30'
    : 'w-full h-full';

  return (
    <div
      className={wrapperClass}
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
      <div className={canvasBoxClass}>
        <Canvas
          shadows={!isSoftwareGl}
          dpr={
            isSoftwareGl
              ? 1
              : studioActive
              ? [0.75, 1.25]
              : isMobileViewport
              ? [1, 1.5]
              : [1, 1.75]
          }
          gl={{
            antialias: !isSoftwareGl && !isMobileViewport && !studioActive,
            preserveDrawingBuffer: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: isNight ? 1.22 : 1.0,
          }}
        >
          <OrthographicCamera
            makeDefault={!usePerspectiveStudio}
            zoom={defaultZoom}
            position={[20, 19, 20]}
            near={-100}
            far={220}
          />
          <PerspectiveCamera
            makeDefault={usePerspectiveStudio}
            fov={studioAspectRatio === '9:16' ? 54 : 44}
            position={[7, 4.5, 7]}
            near={0.1}
            far={220}
          />

          {!usePerspectiveStudio && (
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
          )}

          <SceneController
            timeOfDay={timeOfDay}
            followParade={followParade && paradeActive}
            paradeActive={paradeActive}
            paradeCurve={paradeCurve}
            paradeTargetRef={paradeTargetRef}
            controlsRef={controlsRef}
            resetCamTrigger={resetCamTrigger}
            defaultZoom={defaultZoom}
            zoomRequest={zoomRequest}
            studioActive={studioActive}
            studioAspectRatio={studioAspectRatio}
            cameraMode={studioCameraMode}
            paradeDurationOverrideSec={paradeDurationOverrideSec}
            telemetryRef={telemetryRef}
            isSoftwareGl={isSoftwareGl}
            isMobileViewport={isMobileViewport}
            onCanvasReady={onCanvasReady}
            onFrameControllerReady={onFrameControllerReady}
          />

          {/* Fast 4-light night rig: warm cobblestone bounce + moonlight key + sweeping golden village pointLight */}
          <hemisphereLight
            color={isNight ? '#a5c8ff' : '#e0f2fe'}
            groundColor={isNight ? '#8a552a' : '#166534'}
            intensity={isNight ? (showtimeActive ? 1.55 : 1.32) : 1.0}
          />
          <directionalLight
            castShadow={!isSoftwareGl}
            position={[14, 22, 10]}
            intensity={isNight ? 1.28 : 2.1}
            color={isNight ? '#e0e7ff' : '#fffbeb'}
            shadow-mapSize={[512, 512]}
            shadow-camera-left={-15}
            shadow-camera-right={15}
            shadow-camera-top={15}
            shadow-camera-bottom={-15}
            shadow-bias={-0.0005}
            shadow-normalBias={0.02}
          />
          <SweepingVillagePointLight isNight={isNight} showtimeActive={showtimeActive} />

          <SharedFestivalLightAnimator night={isNight} showtime={showtimeActive} />
          <MantiqueiraEnvironment
            timeOfDay={timeOfDay}
            paradeActive={paradeActive}
            showtime={showtimeActive}
            isSoftwareGl={isSoftwareGl}
          />

          <group>
            {grid.map((row, y) =>
              row.map((tile, x) => {
                const [wx, , wz] = gridToWorld(x, y);
                const isSel = !studioActive && selectedTile?.x === x && selectedTile?.y === y;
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
                      interactive={!studioActive}
                      grid={grid}
                      timeOfDay={timeOfDay}
                      paradeActive={paradeActive}
                      onHover={handleHover}
                      onLeave={handleLeave}
                      onClick={handleTileTap}
                    />

                    {hasModel && (
                      <group
                        position={[wx, 0, wz]}
                        onPointerEnter={
                          !studioActive
                            ? (e) => {
                                if (e.pointerType === 'mouse') {
                                  e.stopPropagation();
                                  handleHover(x, y);
                                }
                              }
                            : undefined
                        }
                        onPointerOut={
                          !studioActive
                            ? (e) => {
                                if (e.pointerType === 'mouse') {
                                  e.stopPropagation();
                                  handleLeave();
                                }
                              }
                            : undefined
                        }
                        onClick={
                          !studioActive
                            ? (e) => {
                                e.stopPropagation();
                                if (e.delta <= 10 && e.button === 0) {
                                  handleTileTap(x, y);
                                }
                              }
                            : undefined
                        }
                      >
                        <PenedoModel
                          type={tile.buildingType}
                          level={tile.level}
                          variant={tile.variant}
                          x={x}
                          y={y}
                          grid={grid}
                          timeOfDay={timeOfDay}
                          showtime={showtimeActive}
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
                durationOverrideSec={paradeDurationOverrideSec}
                telemetryRef={telemetryRef}
                onParadePosition={handleParadePos}
                onParadeProgress={onParadeProgress}
                onParadeComplete={onParadeComplete}
              />

              <VisitorsSystem
                tourists={tourists}
                grid={grid}
                paradeActive={paradeActive}
                telemetryRef={telemetryRef}
              />

              <ShowtimeAtmosphere active={showtimeActive && isNight} />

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
    </div>
  );
};

export default React.memo(IsoMap);
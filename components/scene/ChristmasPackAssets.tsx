/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ChristmasModelKey =
  | 'santa'
  | 'santa_sleigh'
  | 'reindeer'
  | 'elf'
  | 'snowman'
  | 'gingerbread'
  | 'gift_sack'
  | 'gift_box';

const MODEL_PATHS: Record<ChristmasModelKey, string> = {
  santa: '/assets/models/santa.glb',
  santa_sleigh: '/assets/models/santa_sleigh.glb',
  reindeer: '/assets/models/reindeer.glb',
  elf: '/assets/models/elf.glb',
  snowman: '/assets/models/snowman.glb',
  gingerbread: '/assets/models/gingerbread.glb',
  gift_sack: '/assets/models/gift_sack.glb',
  gift_box: '/assets/models/gift_box.glb',
};

const ATLAS_PATH = '/assets/models/WBA_GradientAtlas_Christmas_v1.png';

const gltfLoader = new GLTFLoader();
const textureLoader = new THREE.TextureLoader();

let sharedAtlasTexture: THREE.Texture | null = null;
let sharedAtlasMaterial: THREE.MeshStandardMaterial | null = null;
const transparentMaterialCache = new Map<number, THREE.MeshStandardMaterial>();

const geometryPromises = new Map<ChristmasModelKey, Promise<THREE.BufferGeometry | null>>();
const resolvedGeometries = new Map<ChristmasModelKey, THREE.BufferGeometry | null>();
let preloadPromise: Promise<void> | null = null;

function getAtlasTexture(): THREE.Texture {
  if (!sharedAtlasTexture) {
    sharedAtlasTexture = textureLoader.load(ATLAS_PATH);
    sharedAtlasTexture.colorSpace = THREE.SRGBColorSpace;
    sharedAtlasTexture.flipY = true;
    sharedAtlasTexture.minFilter = THREE.LinearMipmapLinearFilter;
    sharedAtlasTexture.magFilter = THREE.LinearFilter;
    sharedAtlasTexture.needsUpdate = true;
  }
  return sharedAtlasTexture;
}

export function getChristmasAtlasMaterial(): THREE.MeshStandardMaterial {
  if (!sharedAtlasMaterial) {
    const tex = getAtlasTexture();
    sharedAtlasMaterial = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color('#fff7ed'),
      emissiveIntensity: 0,
      roughness: 0.56,
      metalness: 0.08,
      envMapIntensity: 0.85,
    });
  }
  return sharedAtlasMaterial;
}

export function setChristmasAtlasNight(night: boolean, showtime = false): void {
  const mat = getChristmasAtlasMaterial();
  mat.emissiveIntensity = night ? (showtime ? 0.42 : 0.32) : 0;
}

export function getChristmasAtlasMaterialTransparent(opacity: number): THREE.MeshStandardMaterial {
  const key = Math.round(Math.min(Math.max(opacity, 0.05), 1) * 100);
  let mat = transparentMaterialCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      map: getAtlasTexture(),
      roughness: 0.62,
      metalness: 0.05,
      transparent: true,
      opacity: key / 100,
    });
    transparentMaterialCache.set(key, mat);
  }
  return mat;
}

function extractPrimaryGeometry(root: THREE.Object3D): THREE.BufferGeometry | null {
  let found: THREE.BufferGeometry | null = null;
  root.traverse((obj) => {
    if (!found && (obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) {
        found = mesh.geometry;
      }
    }
  });
  return found;
}

export function loadChristmasPackModel(
  key: ChristmasModelKey
): Promise<THREE.BufferGeometry | null> {
  if (resolvedGeometries.has(key)) {
    return Promise.resolve(resolvedGeometries.get(key) ?? null);
  }
  const existing = geometryPromises.get(key);
  if (existing) return existing;

  const promise = new Promise<THREE.BufferGeometry | null>((resolve) => {
    gltfLoader.load(
      MODEL_PATHS[key],
      (gltf) => {
        const geo = extractPrimaryGeometry(gltf.scene);
        resolvedGeometries.set(key, geo);
        resolve(geo);
      },
      undefined,
      () => {
        resolvedGeometries.set(key, null);
        resolve(null);
      }
    );
  });

  geometryPromises.set(key, promise);
  return promise;
}

export function preloadChristmasPack(): Promise<void> {
  if (preloadPromise) return preloadPromise;
  getChristmasAtlasMaterial();
  const keys = Object.keys(MODEL_PATHS) as ChristmasModelKey[];
  preloadPromise = Promise.all(keys.map((k) => loadChristmasPackModel(k))).then(() => undefined);
  return preloadPromise;
}

export function useChristmasPackModel(key: ChristmasModelKey): THREE.BufferGeometry | null {
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(() =>
    resolvedGeometries.has(key) ? (resolvedGeometries.get(key) ?? null) : null
  );

  useEffect(() => {
    if (resolvedGeometries.has(key)) {
      setGeometry(resolvedGeometries.get(key) ?? null);
      return;
    }
    let cancelled = false;
    loadChristmasPackModel(key).then((geo) => {
      if (!cancelled) {
        setGeometry(geo);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return geometry;
}

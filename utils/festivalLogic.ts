/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import * as THREE from 'three';
import {
  BuildingType,
  FestivalStats,
  Grid,
  TileData,
  TileEvaluation,
} from '../types';
import {
  BUILDINGS,
  FESTIVAL_TIERS,
  GRID_SIZE,
  INITIAL_MONEY,
  LEVEL_MULTIPLIERS,
} from '../constants';

export const WORLD_OFFSET = GRID_SIZE / 2 - 0.5;

export const gridToWorld = (x: number, y: number): [number, number, number] => [
  x - WORLD_OFFSET,
  0,
  y - WORLD_OFFSET,
];

export function isRiverCoordinate(x: number, y: number): boolean {
  if (y <= 3 && x === 13) return true;
  if (y >= 4 && y <= 7 && x === 12) return true;
  if (y >= 8 && y <= 11 && x === 11) return true;
  if (y >= 12 && x === 12) return true;
  return false;
}

export function createInitialPenedoGrid(): Grid {
  const grid: Grid = [];

  for (let y = 0; y < GRID_SIZE; y++) {
    const row: TileData[] = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      row.push({
        x,
        y,
        buildingType: BuildingType.None,
        level: 1,
        variant: (x * 7 + y * 13) % 6,
        isRiver: isRiverCoordinate(x, y),
      });
    }
    grid.push(row);
  }

  // Starter Avenida Pequena Finlândia double-loop scenic circuit (with 2 bridges over Rio das Pedras)
  const roadCoords: [number, number][] = [
    // Main central avenue in front of Casa do Papai Noel (bridge at x=12, y=7)
    [4, 7], [5, 7], [6, 7], [7, 7], [8, 7], [9, 7], [10, 7], [11, 7], [12, 7], [13, 7],
    // Upper scenic loop & second river bridge at x=12, y=4
    [4, 5], [4, 6],
    [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4], [10, 4], [11, 4], [12, 4], [13, 4],
    [13, 5], [13, 6],
    // Lower plaza loop
    [5, 8], [5, 9], [5, 10],
    [6, 10], [7, 10], [8, 10], [9, 10], [10, 10],
    [10, 8], [10, 9],
  ];

  for (const [rx, ry] of roadCoords) {
    grid[ry][rx].buildingType = BuildingType.Road;
  }

  // Starter Light Tunnel segments & Arch over the main parade avenue
  grid[7][7].hasTunnel = true;
  grid[7][7].level = 3;
  grid[7][8].hasTunnel = true;
  grid[7][8].level = 3;
  grid[7][10].hasArch = true;
  grid[7][10].level = 3;
  grid[4][7].hasArch = true;
  grid[4][7].level = 3;

  // Centerpiece: Casa do Papai Noel
  grid[6][7] = {
    x: 7,
    y: 6,
    buildingType: BuildingType.SantaHouse,
    level: 3,
    variant: 0,
    isRiver: false,
  };

  // Starter Porvoo colorful Lojinhas
  grid[6][5] = {
    x: 5,
    y: 6,
    buildingType: BuildingType.PorvooHouse,
    level: 3,
    variant: 0, // Falu Red
    isRiver: false,
  };
  grid[6][9] = {
    x: 9,
    y: 6,
    buildingType: BuildingType.PorvooHouse,
    level: 3,
    variant: 1, // Ochre Yellow
    isRiver: false,
  };

  // Starter Chocolateria, Christmas Tree, and Snow Cannon in central plaza
  grid[8][7] = {
    x: 7,
    y: 8,
    buildingType: BuildingType.ChristmasTree,
    level: 3,
    variant: 0,
    isRiver: false,
  };
  grid[8][6] = {
    x: 6,
    y: 8,
    buildingType: BuildingType.ChocolateShop,
    level: 3,
    variant: 2,
    isRiver: false,
  };
  grid[8][8] = {
    x: 8,
    y: 8,
    buildingType: BuildingType.SnowCannon,
    level: 3,
    variant: 0,
    isRiver: false,
  };

  return grid;
}

export function getUpgradeCost(tile: TileData): number | null {
  if (tile.buildingType === BuildingType.None || tile.buildingType === BuildingType.Inspect) {
    return null;
  }
  const cfg = BUILDINGS[tile.buildingType];
  if (!cfg) return null;

  // Roads with a Light Tunnel or Light Arch can also be upgraded up to Level 3!
  const effectiveMaxLevel =
    tile.buildingType === BuildingType.Road && (tile.hasTunnel || tile.hasArch)
      ? 3
      : cfg.maxLevel;

  if (tile.level >= effectiveMaxLevel) return null;

  const baseCost =
    tile.buildingType === BuildingType.Road && tile.hasTunnel
      ? BUILDINGS[BuildingType.LightTunnel].cost
      : tile.buildingType === BuildingType.Road && tile.hasArch
      ? BUILDINGS[BuildingType.LightArch].cost
      : cfg.cost;

  if (tile.level === 1) return Math.round(baseCost * 0.85);
  if (tile.level === 2) return Math.round(baseCost * 1.55);
  return null;
}

export function hasNearbySnow(grid: Grid, x: number, y: number): boolean {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
      if (grid[ny][nx].buildingType === BuildingType.SnowCannon) return true;
    }
  }
  return false;
}

export function evaluateTile(grid: Grid, x: number, y: number): TileEvaluation {
  const tile = grid[y][x];
  const cfg = BUILDINGS[tile.buildingType];

  if (!cfg || tile.buildingType === BuildingType.None || tile.buildingType === BuildingType.Inspect) {
    return {
      x,
      y,
      baseBeauty: 0,
      synergyBonusPct: 0,
      totalBeauty: 0,
      baseIncome: 0,
      totalIncome: 0,
      nextUpgradeCost: null,
      synergyReasons: [],
    };
  }

  const lvlMult = LEVEL_MULTIPLIERS[tile.level];
  let baseBeauty = cfg.beauty * lvlMult.beauty;
  let baseIncome = cfg.incomeGen * lvlMult.income;

  // Road overlays (Arch / Light Tunnel) scale with tile level
  if (tile.buildingType === BuildingType.Road) {
    if (tile.hasArch) {
      const archCfg = BUILDINGS[BuildingType.LightArch];
      baseBeauty += archCfg.beauty * lvlMult.beauty;
      baseIncome += archCfg.incomeGen * lvlMult.income;
    }
    if (tile.hasTunnel) {
      const tunCfg = BUILDINGS[BuildingType.LightTunnel];
      baseBeauty += tunCfg.beauty * lvlMult.beauty;
      baseIncome += tunCfg.incomeGen * lvlMult.income;
    }
  }

  let synergyPct = 0;
  const reasons: string[] = [];
  let adjacentDecorations = 0;
  let adjacentRiver = false;
  let adjacentRoad = false;
  let adjacentLandmark = false;
  let adjacentSnow = false;
  let adjacentTunnels = 0;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;

      const neighbor = grid[ny][nx];
      const nCfg = BUILDINGS[neighbor.buildingType];

      if (neighbor.isRiver) adjacentRiver = true;
      if (neighbor.buildingType === BuildingType.Road) adjacentRoad = true;
      if (neighbor.buildingType === BuildingType.SnowCannon) adjacentSnow = true;
      if (neighbor.hasTunnel || neighbor.buildingType === BuildingType.LightTunnel) adjacentTunnels++;
      if (
        neighbor.buildingType === BuildingType.SantaHouse ||
        neighbor.buildingType === BuildingType.ChristmasTree ||
        neighbor.buildingType === BuildingType.FinnishStage ||
        neighbor.buildingType === BuildingType.LightFountain
      ) {
        adjacentLandmark = true;
      }
      if (nCfg?.isDecoration || neighbor.hasArch || neighbor.hasTunnel) {
        adjacentDecorations++;
      }
    }
  }

  if (!cfg.isDecoration && tile.buildingType !== BuildingType.Road) {
    if (adjacentDecorations > 0) {
      const bonus = Math.min(adjacentDecorations * 15, 75);
      synergyPct += bonus;
      reasons.push(`+${bonus}% por ${adjacentDecorations} decoração(ões) vizinha(s)`);
    }
    if (adjacentSnow) {
      synergyPct += 20;
      reasons.push('+20% efeito da Neve Artificial');
    }
    if (adjacentRoad) {
      synergyPct += 10;
      reasons.push('+10% acesso à rua do desfile');
    }
    if (adjacentRiver) {
      synergyPct += 15;
      reasons.push('+15% vista para o Rio das Pedras');
    }
    if (adjacentLandmark && tile.buildingType !== BuildingType.SantaHouse) {
      synergyPct += 15;
      reasons.push('+15% próximo a atração principal');
    }
  } else {
    // Tunnels gain extra synergy when chained together!
    if ((tile.hasTunnel || tile.buildingType === BuildingType.LightTunnel) && adjacentTunnels > 0) {
      const chainBonus = Math.min(adjacentTunnels * 20, 40);
      synergyPct += chainBonus;
      reasons.push(`+${chainBonus}% sequência de Túnel de Luzes`);
    }

    let adjacentBuildings = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
        const n = grid[ny][nx];
        const nCfg = BUILDINGS[n.buildingType];
        if (n.buildingType !== BuildingType.None && !nCfg?.isDecoration && n.buildingType !== BuildingType.Road) {
          adjacentBuildings++;
        }
      }
    }
    if (adjacentBuildings > 0) {
      const bonus = Math.min(adjacentBuildings * 15, 60);
      synergyPct += bonus;
      reasons.push(`+${bonus}% iluminando ${adjacentBuildings} prédio(s) vizinho(s)`);
    }
  }

  const mult = 1 + synergyPct / 100;
  return {
    x,
    y,
    baseBeauty: Math.round(baseBeauty),
    synergyBonusPct: synergyPct,
    totalBeauty: Math.round(baseBeauty * mult),
    baseIncome: Math.round(baseIncome),
    totalIncome: Math.round(baseIncome * mult),
    nextUpgradeCost: getUpgradeCost(tile),
    synergyReasons: reasons,
  };
}

export function calculateFestivalStats(
  grid: Grid,
  prevStats: FestivalStats
): FestivalStats {
  let totalBeauty = 0;
  let rawIncome = 0;
  let touristCapacity = 24;

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[y][x];
      if (tile.buildingType === BuildingType.None) continue;

      const evalResult = evaluateTile(grid, x, y);
      totalBeauty += evalResult.totalBeauty;
      rawIncome += evalResult.totalIncome;

      const cfg = BUILDINGS[tile.buildingType];
      if (cfg) {
        const lvlScale = tile.level === 1 ? 1 : tile.level === 2 ? 1.5 : 2.15;
        touristCapacity += Math.round(cfg.touristGen * lvlScale);
      }
    }
  }

  const beautyMultiplier = Number((1 + Math.min(totalBeauty / 380, 2.8)).toFixed(2));
  const targetTourists = Math.round(touristCapacity + totalBeauty * 0.65);
  const nextTourists =
    prevStats.tourists === 0
      ? targetTourists
      : Math.round(prevStats.tourists + (targetTourists - prevStats.tourists) * 0.45);

  const beautyTicketIncome = Math.round(totalBeauty * 0.15);
  const incomePerTick = Math.round((rawIncome + beautyTicketIncome) * beautyMultiplier);

  return {
    ...prevStats,
    beauty: totalBeauty,
    tourists: Math.max(15, nextTourists),
    incomePerTick,
    beautyMultiplier,
  };
}

export function getFestivalTier(beauty: number) {
  let current = FESTIVAL_TIERS[0];
  let next: (typeof FESTIVAL_TIERS)[number] | null = FESTIVAL_TIERS[1];

  for (let i = 0; i < FESTIVAL_TIERS.length; i++) {
    if (beauty >= FESTIVAL_TIERS[i].minBeauty) {
      current = FESTIVAL_TIERS[i];
      next = FESTIVAL_TIERS[i + 1] ?? null;
    }
  }
  return { current, next };
}

export function createInitialStats(grid: Grid): FestivalStats {
  const base: FestivalStats = {
    money: INITIAL_MONEY,
    beauty: 0,
    tourists: 0,
    day: 1,
    incomePerTick: 0,
    beautyMultiplier: 1,
    paradesCount: 0,
  };
  return calculateFestivalStats(grid, base);
}

/**
 * Computes a smooth CatmullRomCurve3 covering 100% of connected cobblestone roads
 * starting near Casa do Papai Noel without ever cutting diagonally across buildings.
 */
export function computeParadeCurve(grid: Grid): {
  curve: THREE.CatmullRomCurve3 | null;
  totalLength: number;
  tileCount: number;
  archBonusCount: number;
  tunnelBonusCount: number;
  snowBonusCount: number;
} {
  const roadSet = new Set<string>();
  const roadList: { x: number; y: number }[] = [];
  let santaPos: { x: number; y: number } | null = null;

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = grid[y][x];
      if (t.buildingType === BuildingType.Road) {
        roadSet.add(`${x},${y}`);
        roadList.push({ x, y });
      }
      if (t.buildingType === BuildingType.SantaHouse) {
        santaPos = { x, y };
      }
    }
  }

  if (roadList.length < 2) {
    return {
      curve: null,
      totalLength: 0,
      tileCount: roadList.length,
      archBonusCount: 0,
      tunnelBonusCount: 0,
      snowBonusCount: 0,
    };
  }

  let start = roadList[0];
  if (santaPos) {
    let bestDist = Infinity;
    for (const r of roadList) {
      const d = Math.abs(r.x - santaPos.x) + Math.abs(r.y - santaPos.y);
      if (d < bestDist) {
        bestDist = d;
        start = r;
      }
    }
  }

  const dirs = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];

  const getNeighbors = (x: number, y: number) =>
    dirs
      .map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
      .filter((n) => roadSet.has(`${n.x},${n.y}`));

  // Find all connected road tiles from start
  const componentSet = new Set<string>();
  const queue: { x: number; y: number }[] = [start];
  componentSet.add(`${start.x},${start.y}`);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const n of getNeighbors(cur.x, cur.y)) {
      const nk = `${n.x},${n.y}`;
      if (!componentSet.has(nk)) {
        componentSet.add(nk);
        queue.push(n);
      }
    }
  }

  // BFS shortest road path helper between any two road tiles in the component
  const findRoadPath = (
    from: { x: number; y: number },
    toSet: Set<string>
  ): { x: number; y: number }[] => {
    const startKey = `${from.x},${from.y}`;
    if (toSet.has(startKey)) return [from];
    const bfsQ: { x: number; y: number }[] = [from];
    const parent = new Map<string, string>();
    const seen = new Set<string>([startKey]);

    while (bfsQ.length > 0) {
      const cur = bfsQ.shift()!;
      const curKey = `${cur.x},${cur.y}`;
      for (const n of getNeighbors(cur.x, cur.y)) {
        const nk = `${n.x},${n.y}`;
        if (seen.has(nk)) continue;
        seen.add(nk);
        parent.set(nk, curKey);
        if (toSet.has(nk)) {
          const path: { x: number; y: number }[] = [];
          let trace: string | undefined = nk;
          while (trace && trace !== startKey) {
            const [tx, ty] = trace.split(',').map(Number);
            path.unshift({ x: tx, y: ty });
            trace = parent.get(trace);
          }
          return path;
        }
        bfsQ.push(n);
      }
    }
    return [];
  };

  // Greedy nearest-road walk covering 100% of connected streets
  const unvisited = new Set<string>(componentSet);
  const walkPoints: { x: number; y: number }[] = [start];
  unvisited.delete(`${start.x},${start.y}`);
  let current = start;

  while (unvisited.size > 0) {
    const unvisitedNeighbors = getNeighbors(current.x, current.y).filter((n) =>
      unvisited.has(`${n.x},${n.y}`)
    );

    if (unvisitedNeighbors.length > 0) {
      const next = unvisitedNeighbors[0];
      walkPoints.push(next);
      unvisited.delete(`${next.x},${next.y}`);
      current = next;
    } else {
      const bridgePath = findRoadPath(current, unvisited);
      if (bridgePath.length === 0) break;
      for (const step of bridgePath) {
        walkPoints.push(step);
        unvisited.delete(`${step.x},${step.y}`);
        current = step;
      }
    }
  }

  // Return along the street back to Santa's House area if not already adjacent
  const distToStart = Math.abs(current.x - start.x) + Math.abs(current.y - start.y);
  if (distToStart > 1) {
    const returnPath = findRoadPath(current, new Set([`${start.x},${start.y}`]));
    for (const step of returnPath) {
      walkPoints.push(step);
    }
  } else if (distToStart === 1 && walkPoints.length > 2) {
    walkPoints.push(start);
  }

  if (walkPoints.length < 2) {
    return {
      curve: null,
      totalLength: 0,
      tileCount: roadList.length,
      archBonusCount: 0,
      tunnelBonusCount: 0,
      snowBonusCount: 0,
    };
  }

  let archBonusCount = 0;
  let tunnelBonusCount = 0;
  for (const key of componentSet) {
    const [sx, sy] = key.split(',').map(Number);
    if (grid[sy][sx].hasArch) archBonusCount++;
    if (grid[sy][sx].hasTunnel) tunnelBonusCount++;
  }

  const snowBonusCount = grid
    .flat()
    .filter((t) => t.buildingType === BuildingType.SnowCannon).length;

  const vectors = walkPoints.map((p) => {
    const [wx, , wz] = gridToWorld(p.x, p.y);
    return new THREE.Vector3(wx, -0.22, wz);
  });

  const curve = new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.2);
  return {
    curve,
    totalLength: curve.getLength(),
    tileCount: componentSet.size,
    archBonusCount,
    tunnelBonusCount,
    snowBonusCount,
  };
}

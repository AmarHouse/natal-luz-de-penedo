/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum BuildingType {
  None = 'None',
  Inspect = 'Inspect',
  Road = 'Road',
  SantaHouse = 'SantaHouse',
  PorvooHouse = 'PorvooHouse',
  ChocolateShop = 'ChocolateShop',
  SerraLodge = 'SerraLodge',
  FinnishStage = 'FinnishStage',
  ToyWorkshop = 'ToyWorkshop',
  ChristmasTree = 'ChristmasTree',
  LightArch = 'LightArch',
  LightTunnel = 'LightTunnel',
  LampPost = 'LampPost',
  SleighDisplay = 'SleighDisplay',
  SnowCannon = 'SnowCannon',
  LightFountain = 'LightFountain',
  GiantStar = 'GiantStar',
  SnowmanDisplay = 'SnowmanDisplay',
  AtlanticGarden = 'AtlanticGarden',
}

export type ToolCategory = 'buildings' | 'decorations' | 'infrastructure';

export type TimeOfDay = 'day' | 'night';

export interface BuildingConfig {
  type: BuildingType;
  category: ToolCategory;
  cost: number;
  name: string;
  shortDesc: string;
  color: string;
  beauty: number;
  incomeGen: number;
  touristGen: number;
  maxLevel: 1 | 2 | 3;
  isDecoration?: boolean;
  unique?: boolean;
  canOverlayRoad?: boolean;
}

export interface TileData {
  x: number;
  y: number;
  buildingType: BuildingType;
  level: 1 | 2 | 3;
  variant: number; // 0..5 for Porvoo color palette & tree variety
  hasArch?: boolean; // Illuminated arch placed over a Road tile
  hasTunnel?: boolean; // Continuous LED light tunnel placed over a Road tile
  isRiver?: boolean; // Rio das Pedras natural stream
}

export type Grid = TileData[][];

export interface FestivalStats {
  money: number;
  beauty: number;
  tourists: number;
  day: number;
  incomePerTick: number;
  beautyMultiplier: number; // 1.0x .. 3.8x based on festival beauty
  paradesCount: number;
  videosRecorded?: number;
}

export interface TileEvaluation {
  x: number;
  y: number;
  baseBeauty: number;
  synergyBonusPct: number;
  totalBeauty: number;
  baseIncome: number;
  totalIncome: number;
  nextUpgradeCost: number | null;
  synergyReasons: string[];
}

export interface FestivalMission {
  id: string;
  title: string;
  description: string;
  reward: number;
  progress: (grid: Grid, stats: FestivalStats) => { current: number; target: number; completed: boolean };
}

export interface FestivalToast {
  id: string;
  text: string;
  tone: 'festive' | 'warning' | 'parade';
}

export type VideoAspectRatio = '9:16' | '16:9';

export type VideoCameraMode = 'director' | 'street' | 'sleigh' | 'drone' | 'free';

export type VideoDurationSec = 15 | 30 | 45 | 60;

export type StudioPhase = 'idle' | 'setup' | 'recording' | 'processing' | 'preview';

export interface ParadeTelemetry {
  active: boolean;
  u: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}
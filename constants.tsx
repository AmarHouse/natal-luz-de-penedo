/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { BuildingConfig, BuildingType, FestivalMission } from './types';

export const GRID_SIZE = 16;
export const TICK_RATE_MS = 2200;
export const INITIAL_MONEY = 2000;
export const PARADE_DURATION_SEC = 34;
export const PARADE_COOLDOWN_SEC = 8;

// Authentic Porvoo Finnish wooden house palette
export const PORVOO_COLORS = [
  '#b8332a', // Falu Red (Vermelho Finlandês)
  '#d99b26', // Ochre Yellow (Amarelo Ocre)
  '#3b7a9e', // Nordic Sky Blue (Azul Porvoo)
  '#528a6b', // Sage Mint (Verde Menta)
  '#d96f4e', // Warm Terracotta Coral
  '#e6d5b8', // Nordic Cream
];

export const LEVEL_MULTIPLIERS: Record<1 | 2 | 3, { beauty: number; income: number; label: string }> = {
  1: { beauty: 1.0, income: 1.0, label: 'Nível 1 · Tradicional' },
  2: { beauty: 1.65, income: 1.6, label: 'Nível 2 · Iluminação Festiva' },
  3: { beauty: 2.55, income: 2.45, label: 'Nível 3 · Espetáculo Natal Luz' },
};

export const BUILDINGS: Record<BuildingType, BuildingConfig> = {
  [BuildingType.Inspect]: {
    type: BuildingType.Inspect,
    category: 'infrastructure',
    cost: 0,
    name: 'Aprimorar',
    shortDesc: 'Clique numa construção ou túnel para evoluir (Nível 1 → 3)',
    color: '#f59e0b',
    beauty: 0,
    incomeGen: 0,
    touristGen: 0,
    maxLevel: 1,
  },
  [BuildingType.None]: {
    type: BuildingType.None,
    category: 'infrastructure',
    cost: 0,
    name: 'Remover',
    shortDesc: 'Limpar terreno ou remover túnel/arco (reembolso de 50%)',
    color: '#dc2626',
    beauty: 0,
    incomeGen: 0,
    touristGen: 0,
    maxLevel: 1,
  },
  [BuildingType.Road]: {
    type: BuildingType.Road,
    category: 'infrastructure',
    cost: 25,
    name: 'Rua das Velas',
    shortDesc: 'Via do Desfile do Papai Noel (cruza o rio como ponte)',
    color: '#64748b',
    beauty: 3,
    incomeGen: 0,
    touristGen: 1,
    maxLevel: 1,
  },
  [BuildingType.SantaHouse]: {
    type: BuildingType.SantaHouse,
    category: 'buildings',
    cost: 900,
    name: 'Casa do Papai Noel',
    shortDesc: 'Grande chalé real de Penedo · marco principal iluminado do festival',
    color: '#b91c1c',
    beauty: 64,
    incomeGen: 54,
    touristGen: 24,
    maxLevel: 3,
    unique: true,
  },
  [BuildingType.PorvooHouse]: {
    type: BuildingType.PorvooHouse,
    category: 'buildings',
    cost: 160,
    name: 'Lojinha',
    shortDesc: 'Lojinha colorida estilo finlandês de Penedo · +Turistas e Renda',
    color: '#c2410c',
    beauty: 16,
    incomeGen: 16,
    touristGen: 8,
    maxLevel: 3,
  },
  [BuildingType.ChocolateShop]: {
    type: BuildingType.ChocolateShop,
    category: 'buildings',
    cost: 280,
    name: 'Chocolateria',
    shortDesc: 'Chocolates artesanais de Penedo · alta renda turística',
    color: '#78350f',
    beauty: 22,
    incomeGen: 34,
    touristGen: 8,
    maxLevel: 3,
  },
  [BuildingType.SerraLodge]: {
    type: BuildingType.SerraLodge,
    category: 'buildings',
    cost: 360,
    name: 'Pousada da Serra',
    shortDesc: 'Chalé alpino-finlandês na Mata Atlântica · +Visitantes',
    color: '#0f766e',
    beauty: 28,
    incomeGen: 32,
    touristGen: 16,
    maxLevel: 3,
  },
  [BuildingType.FinnishStage]: {
    type: BuildingType.FinnishStage,
    category: 'buildings',
    cost: 420,
    name: 'Coreto Finlandês',
    shortDesc: 'Palco de músicas natalinas e danças típicas de Penedo',
    color: '#b45309',
    beauty: 36,
    incomeGen: 28,
    touristGen: 12,
    maxLevel: 3,
  },
  [BuildingType.ToyWorkshop]: {
    type: BuildingType.ToyWorkshop,
    category: 'buildings',
    cost: 480,
    name: 'Oficina do Noel',
    shortDesc: 'Oficina mágica dos duendes Tonttu com presentes e luzes',
    color: '#991b1b',
    beauty: 35,
    incomeGen: 44,
    touristGen: 10,
    maxLevel: 3,
  },
  [BuildingType.LightTunnel]: {
    type: BuildingType.LightTunnel,
    category: 'decorations',
    cost: 150,
    name: 'Túnel de Luzes',
    shortDesc: 'Túnel luminoso contínuo sobre a Rua das Velas ou praça!',
    color: '#f59e0b',
    beauty: 28,
    incomeGen: 12,
    touristGen: 6,
    maxLevel: 3,
    isDecoration: true,
    canOverlayRoad: true,
  },
  [BuildingType.SnowCannon]: {
    type: BuildingType.SnowCannon,
    category: 'decorations',
    cost: 210,
    name: 'Neve Artificial',
    shortDesc: 'Ponto de neve artificial caindo na Serra · encanta o desfile!',
    color: '#38bdf8',
    beauty: 32,
    incomeGen: 14,
    touristGen: 10,
    maxLevel: 3,
    isDecoration: true,
  },
  [BuildingType.ChristmasTree]: {
    type: BuildingType.ChristmasTree,
    category: 'decorations',
    cost: 180,
    name: 'Árvore de Natal',
    shortDesc: 'Pinheiro gigante iluminado · bônus de beleza às vizinhas',
    color: '#15803d',
    beauty: 30,
    incomeGen: 8,
    touristGen: 6,
    maxLevel: 3,
    isDecoration: true,
  },
  [BuildingType.LightArch]: {
    type: BuildingType.LightArch,
    category: 'decorations',
    cost: 110,
    name: 'Arco Iluminado',
    shortDesc: 'Portal de luzes para colocar sobre a Rua ou na praça',
    color: '#eab308',
    beauty: 20,
    incomeGen: 8,
    touristGen: 4,
    maxLevel: 3,
    isDecoration: true,
    canOverlayRoad: true,
  },
  [BuildingType.LightFountain]: {
    type: BuildingType.LightFountain,
    category: 'decorations',
    cost: 290,
    name: 'Fonte de Luzes',
    shortDesc: 'Cascata iluminada dourada e azul para praças centrais',
    color: '#0284c7',
    beauty: 38,
    incomeGen: 16,
    touristGen: 9,
    maxLevel: 3,
    isDecoration: true,
  },
  [BuildingType.GiantStar]: {
    type: BuildingType.GiantStar,
    category: 'decorations',
    cost: 240,
    name: 'Estrela Gigante',
    shortDesc: 'Escultura monumental radiante visível de toda a vila',
    color: '#fbbf24',
    beauty: 34,
    incomeGen: 12,
    touristGen: 8,
    maxLevel: 3,
    isDecoration: true,
  },
  [BuildingType.SnowmanDisplay]: {
    type: BuildingType.SnowmanDisplay,
    category: 'decorations',
    cost: 135,
    name: 'Boneco de Neve',
    shortDesc: 'Boneco de neve iluminado com cachecol e lanterna natalina',
    color: '#e2e8f0',
    beauty: 22,
    incomeGen: 8,
    touristGen: 6,
    maxLevel: 3,
    isDecoration: true,
  },
  [BuildingType.LampPost]: {
    type: BuildingType.LampPost,
    category: 'decorations',
    cost: 75,
    name: 'Poste Guirlanda',
    shortDesc: 'Luminária colonial com laço vermelho e brilho dourado',
    color: '#d97706',
    beauty: 12,
    incomeGen: 4,
    touristGen: 2,
    maxLevel: 3,
    isDecoration: true,
  },
  [BuildingType.SleighDisplay]: {
    type: BuildingType.SleighDisplay,
    category: 'decorations',
    cost: 260,
    name: 'Trenó & Renas',
    shortDesc: 'Escultura luminosa natalina · encanta fotos dos turistas',
    color: '#dc2626',
    beauty: 35,
    incomeGen: 14,
    touristGen: 9,
    maxLevel: 3,
    isDecoration: true,
  },
  [BuildingType.AtlanticGarden]: {
    type: BuildingType.AtlanticGarden,
    category: 'decorations',
    cost: 110,
    name: 'Jardim Mantiqueira',
    shortDesc: 'Araucárias e bromélias iluminadas da Mata Atlântica',
    color: '#059669',
    beauty: 18,
    incomeGen: 5,
    touristGen: 5,
    maxLevel: 3,
    isDecoration: true,
  },
};

export const FESTIVAL_TIERS = [
  { minBeauty: 0, title: 'Vila Natalina', subtitle: 'Primeiras luzes na Serra' },
  { minBeauty: 350, title: 'Encanto de Porvoo', subtitle: 'Lojinhas iluminadas em festa' },
  { minBeauty: 750, title: 'Brilho da Mantiqueira', subtitle: 'Túneis e neve encantam turistas' },
  { minBeauty: 1200, title: 'Capital do Natal Carioca', subtitle: 'Penedo brilha na Mata Atlântica' },
  { minBeauty: 1800, title: 'Grande Natal Luz de Penedo', subtitle: 'Espetáculo finlandês lendário' },
];

export const FESTIVAL_MISSIONS: FestivalMission[] = [
  {
    id: 'm1_porvoo',
    title: 'Colorir Pequena Finlândia',
    description: 'Construa 4 Lojinhas coloridas para receber mais visitantes na vila.',
    reward: 450,
    progress: (grid) => {
      const count = grid.flat().filter((t) => t.buildingType === BuildingType.PorvooHouse).length;
      return { current: count, target: 4, completed: count >= 4 };
    },
  },
  {
    id: 'm2_tunnels',
    title: 'Túnel de Luzes na Avenida',
    description: 'Instale 3 Túneis de Luzes sobre a Rua das Velas ou na praça.',
    reward: 520,
    progress: (grid) => {
      const count = grid.flat().filter(
        (t) => t.hasTunnel || t.buildingType === BuildingType.LightTunnel
      ).length;
      return { current: count, target: 3, completed: count >= 3 };
    },
  },
  {
    id: 'm3_snow',
    title: 'Neve na Serra da Mantiqueira',
    description: 'Coloque 2 pontos de Neve Artificial para encantar o clima tropical.',
    reward: 560,
    progress: (grid) => {
      const count = grid.flat().filter((t) => t.buildingType === BuildingType.SnowCannon).length;
      return { current: count, target: 2, completed: count >= 2 };
    },
  },
  {
    id: 'm4_parade',
    title: 'Primeiro Show do Papai Noel',
    description: 'Abra "Criar Vídeo Show" ou "Prévia" — a noite cai com neve, luzes e desfile!',
    reward: 750,
    progress: (_grid, stats) => {
      const shows = stats.paradesCount + (stats.videosRecorded || 0);
      return {
        current: Math.min(shows, 1),
        target: 1,
        completed: shows >= 1,
      };
    },
  },
  {
    id: 'm5_mantiqueira',
    title: 'Chocolate, Fonte & Mata Atlântica',
    description: 'Tenha 2 Chocolaterias, 1 Fonte de Luzes e 2 Jardins Mantiqueira.',
    reward: 1100,
    progress: (grid) => {
      const choc = grid.flat().filter((t) => t.buildingType === BuildingType.ChocolateShop).length;
      const fount = grid.flat().filter((t) => t.buildingType === BuildingType.LightFountain).length;
      const gard = grid.flat().filter((t) => t.buildingType === BuildingType.AtlanticGarden).length;
      const cur = Math.min(choc, 2) + Math.min(fount, 1) + Math.min(gard, 2);
      return { current: cur, target: 5, completed: choc >= 2 && fount >= 1 && gard >= 2 };
    },
  },
  {
    id: 'm6_culture',
    title: 'Música e Oficina dos Duendes',
    description: 'Construa um Coreto Finlandês, uma Pousada da Serra e uma Oficina do Noel.',
    reward: 1500,
    progress: (grid) => {
      const stage = grid.flat().some((t) => t.buildingType === BuildingType.FinnishStage);
      const lodge = grid.flat().some((t) => t.buildingType === BuildingType.SerraLodge);
      const shop = grid.flat().some((t) => t.buildingType === BuildingType.ToyWorkshop);
      const cur = (stage ? 1 : 0) + (lodge ? 1 : 0) + (shop ? 1 : 0);
      return { current: cur, target: 3, completed: stage && lodge && shop };
    },
  },
  {
    id: 'm7_beauty_1400',
    title: 'Cenário Espetacular de Penedo',
    description: 'Alcance 1.400 pontos de Beleza Natalina para preparar o cenário do filme!',
    reward: 2000,
    progress: (_grid, stats) => ({
      current: Math.min(stats.beauty, 1400),
      target: 1400,
      completed: stats.beauty >= 1400,
    }),
  },
  {
    id: 'm8_video_studio',
    title: 'Estreia do Vídeo Oficial',
    description: 'Clique em "Criar Vídeo Show" e gere o filme oficial do Desfile do Papai Noel!',
    reward: 3000,
    progress: (_grid, stats) => {
      const recs = stats.videosRecorded || 0;
      return {
        current: Math.min(recs, 1),
        target: 1,
        completed: recs >= 1,
      };
    },
  },
];
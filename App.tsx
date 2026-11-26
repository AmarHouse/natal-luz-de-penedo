/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  BuildingType,
  FestivalStats,
  FestivalToast,
  Grid,
  TimeOfDay,
} from './types';
import {
  BUILDINGS,
  FESTIVAL_MISSIONS,
  GRID_SIZE,
  PARADE_COOLDOWN_SEC,
  TICK_RATE_MS,
} from './constants';
import {
  calculateFestivalStats,
  computeParadeCurve,
  createInitialPenedoGrid,
  createInitialStats,
  evaluateTile,
  getUpgradeCost,
} from './utils/festivalLogic';
import { soundEngine } from './utils/sound';
import IsoMap from './components/IsoMap';
import UIOverlay from './components/UIOverlay';
import StartScreen from './components/StartScreen';

const SAVE_KEY = 'natal-luz-penedo-save-v2';

interface SavedState {
  grid: Grid;
  stats: FestivalStats;
  missionIndex: number;
}

function loadSavedState(): SavedState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedState;
    if (
      Array.isArray(parsed.grid) &&
      parsed.grid.length === GRID_SIZE &&
      parsed.stats &&
      typeof parsed.stats.money === 'number'
    ) {
      return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function App() {
  const initialSaved = useMemo(() => loadSavedState(), []);

  const [gameStarted, setGameStarted] = useState(false);
  const [grid, setGrid] = useState<Grid>(() => createInitialPenedoGrid());
  const [stats, setStats] = useState<FestivalStats>(() =>
    createInitialStats(createInitialPenedoGrid())
  );
  const [selectedTool, setSelectedTool] = useState<BuildingType>(
    BuildingType.PorvooHouse
  );
  const [selectedCoord, setSelectedCoord] = useState<{ x: number; y: number } | null>(
    null
  );
  const [missionIndex, setMissionIndex] = useState(0);
  // Starts in bright Serra da Mantiqueira daylight; automatically shifts to night during Santa's Parade!
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('day');
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [paradeActive, setParadeActive] = useState(false);
  const [paradeProgressPct, setParadeProgressPct] = useState(0);
  const [paradeCooldownLeft, setParadeCooldownLeft] = useState(0);
  const [followParade, setFollowParade] = useState(false);
  const [resetCamTrigger, setResetCamTrigger] = useState(0);
  const [zoomRequest, setZoomRequest] = useState<{ dir: 1 | -1; seq: number }>({
    dir: 1,
    seq: 0,
  });
  const [toasts, setToasts] = useState<FestivalToast[]>([]);

  const gridRef = useRef(grid);
  const statsRef = useRef(stats);
  useEffect(() => {
    gridRef.current = grid;
  }, [grid]);
  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);

  const addToast = useCallback(
    (text: string, tone: FestivalToast['tone'] = 'festive') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const syncGridAndStats = useCallback((nextGrid: Grid) => {
    setGrid(nextGrid);
    setStats((prev) => calculateFestivalStats(nextGrid, prev));
  }, []);

  // Persist village progress
  useEffect(() => {
    if (!gameStarted) return;
    try {
      const payload: SavedState = {
        grid,
        stats,
        missionIndex,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [gameStarted, grid, stats, missionIndex]);

  // Economy tick
  useEffect(() => {
    if (!gameStarted) return;
    const timer = setInterval(() => {
      setStats((prev) => {
        const recalculated = calculateFestivalStats(gridRef.current, prev);
        const paradeBoost = paradeActive ? 1.65 : 1;
        const earned = Math.round(recalculated.incomePerTick * paradeBoost);
        return {
          ...recalculated,
          money: prev.money + earned,
          day: prev.day + 1,
        };
      });
    }, TICK_RATE_MS);

    return () => clearInterval(timer);
  }, [gameStarted, paradeActive]);

  // Parade cooldown timer
  useEffect(() => {
    if (paradeActive || paradeCooldownLeft <= 0) return;

    const timer = setInterval(() => {
      setParadeCooldownLeft((c) => Math.max(0, c - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [paradeActive, paradeCooldownLeft]);

  // Stop parade music on unmount
  useEffect(() => {
    return () => {
      soundEngine.stopParadeMusic();
    };
  }, []);

  const handleParadeComplete = useCallback(() => {
    soundEngine.stopParadeMusic();
    setParadeActive(false);
    setFollowParade(false);
    setTimeOfDay('day');
    setParadeProgressPct(0);
    setParadeCooldownLeft(PARADE_COOLDOWN_SEC);
    addToast(
      'O Papai Noel passou por todas as ruas! Um novo dia amanhece na Serra da Mantiqueira.',
      'parade'
    );
  }, [addToast]);

  const handleStartNew = () => {
    soundEngine.unlock();
    soundEngine.stopParadeMusic();
    const freshGrid = createInitialPenedoGrid();
    setGrid(freshGrid);
    setStats(createInitialStats(freshGrid));
    setMissionIndex(0);
    setSelectedCoord(null);
    setParadeActive(false);
    setParadeProgressPct(0);
    setParadeCooldownLeft(0);
    setTimeOfDay('day');
    setGameStarted(true);
    soundEngine.playPlace();
    addToast('Bem-vindo a Penedo! Construa de dia e ilumine a cidade para o Desfile.', 'festive');
  };

  const handleContinue = () => {
    soundEngine.unlock();
    if (initialSaved) {
      setGrid(initialSaved.grid);
      setStats(calculateFestivalStats(initialSaved.grid, initialSaved.stats));
      setMissionIndex(initialSaved.missionIndex || 0);
    }
    setTimeOfDay('day');
    setGameStarted(true);
    soundEngine.playPlace();
  };

  const handleResetFestival = () => {
    localStorage.removeItem(SAVE_KEY);
    handleStartNew();
  };

  const handleTileClick = useCallback(
    (x: number, y: number) => {
      if (!gameStarted) return;
      if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return;

      const currentGrid = gridRef.current;
      const currentStats = statsRef.current;
      const tile = currentGrid[y][x];
      const tool = selectedTool;

      // 1. Demolish / Remove tool
      if (tool === BuildingType.None) {
        if (tile.buildingType === BuildingType.None) return;
        if (tile.buildingType === BuildingType.SantaHouse) {
          addToast(
            'A Casa do Papai Noel é o coração de Penedo e não pode ser removida.',
            'warning'
          );
          return;
        }
        const cfg = BUILDINGS[tile.buildingType];
        const refund = Math.round(cfg.cost * 0.5);
        const nextGrid = currentGrid.map((row) => [...row]);

        if (tile.buildingType === BuildingType.Road && tile.hasTunnel) {
          nextGrid[y][x] = { ...tile, hasTunnel: false, level: 1 };
          setStats((prev) => ({
            ...prev,
            money: prev.money + Math.round(BUILDINGS[BuildingType.LightTunnel].cost * 0.5),
          }));
          addToast('Túnel de Luzes removido da rua.', 'festive');
        } else if (tile.buildingType === BuildingType.Road && tile.hasArch) {
          nextGrid[y][x] = { ...tile, hasArch: false, level: 1 };
          setStats((prev) => ({
            ...prev,
            money: prev.money + Math.round(BUILDINGS[BuildingType.LightArch].cost * 0.5),
          }));
          addToast('Arco Iluminado removido da rua.', 'festive');
        } else {
          nextGrid[y][x] = {
            ...tile,
            buildingType: BuildingType.None,
            level: 1,
            hasArch: false,
            hasTunnel: false,
          };
          setStats((prev) => ({ ...prev, money: prev.money + refund }));
        }

        if (selectedCoord?.x === x && selectedCoord?.y === y) {
          setSelectedCoord(null);
        }
        soundEngine.playRemove();
        syncGridAndStats(nextGrid);
        return;
      }

      // 2. LightTunnel placed directly onto an existing Road tile
      if (
        tool === BuildingType.LightTunnel &&
        tile.buildingType === BuildingType.Road &&
        !tile.hasTunnel
      ) {
        const tunnelCost = BUILDINGS[BuildingType.LightTunnel].cost;
        if (currentStats.money < tunnelCost) {
          addToast(`Verba insuficiente para Túnel de Luzes (R$ ${tunnelCost}).`, 'warning');
          return;
        }
        const nextGrid = currentGrid.map((row) => [...row]);
        nextGrid[y][x] = { ...tile, hasTunnel: true, hasArch: false };
        setStats((prev) => ({ ...prev, money: prev.money - tunnelCost }));
        soundEngine.playPlace();
        syncGridAndStats(nextGrid);
        return;
      }

      // 3. LightArch placed directly onto an existing Road tile
      if (
        tool === BuildingType.LightArch &&
        tile.buildingType === BuildingType.Road &&
        !tile.hasArch &&
        !tile.hasTunnel
      ) {
        const archCost = BUILDINGS[BuildingType.LightArch].cost;
        if (currentStats.money < archCost) {
          addToast(`Verba insuficiente para Arco Iluminado (R$ ${archCost}).`, 'warning');
          return;
        }
        const nextGrid = currentGrid.map((row) => [...row]);
        nextGrid[y][x] = { ...tile, hasArch: true };
        setStats((prev) => ({ ...prev, money: prev.money - archCost }));
        soundEngine.playPlace();
        syncGridAndStats(nextGrid);
        return;
      }

      // 4. Clicking an occupied tile opens Inspect / Upgrade!
      if (tile.buildingType !== BuildingType.None) {
        setSelectedCoord({ x, y });
        return;
      }

      if (tool === BuildingType.Inspect) {
        setSelectedCoord(null);
        return;
      }

      // 5. River protection (Roads become illuminated wooden bridges)
      if (tile.isRiver && tool !== BuildingType.Road) {
        addToast(
          'Rio das Pedras é preservado — use Rua de Pedra para construir uma ponte!',
          'warning'
        );
        return;
      }

      // 6. Unique check
      const cfg = BUILDINGS[tool];
      if (
        cfg.unique &&
        currentGrid.flat().some((t) => t.buildingType === tool)
      ) {
        addToast(`${cfg.name} já existe na vila! Clique nela para aprimorar.`, 'warning');
        return;
      }

      // 7. Place new building / decoration / road
      if (currentStats.money < cfg.cost) {
        addToast(
          `Verba insuficiente para ${cfg.name} (R$ ${cfg.cost}).`,
          'warning'
        );
        return;
      }

      const nextGrid = currentGrid.map((row) => [...row]);
      const randomVariant = Math.floor(Math.random() * 6);
      nextGrid[y][x] = {
        ...tile,
        buildingType: tool,
        level: 1,
        variant: randomVariant,
      };

      setStats((prev) => ({ ...prev, money: prev.money - cfg.cost }));
      setSelectedCoord(null);
      soundEngine.playPlace();
      syncGridAndStats(nextGrid);
    },
    [gameStarted, selectedTool, selectedCoord, addToast, syncGridAndStats]
  );

  const selectedTile = useMemo(() => {
    if (!selectedCoord) return null;
    const t = grid[selectedCoord.y]?.[selectedCoord.x];
    if (!t || t.buildingType === BuildingType.None) return null;
    return t;
  }, [grid, selectedCoord]);

  const selectedTileEval = useMemo(() => {
    if (!selectedTile) return null;
    return evaluateTile(grid, selectedTile.x, selectedTile.y);
  }, [grid, selectedTile]);

  const handleUpgradeSelected = useCallback(() => {
    if (!selectedTile) return;
    const cost = getUpgradeCost(selectedTile);
    if (cost === null) return;
    if (statsRef.current.money < cost) {
      addToast(`Você precisa de R$ ${cost} para aprimorar.`, 'warning');
      return;
    }

    const nextLevel = (selectedTile.level + 1) as 1 | 2 | 3;
    const nextGrid = gridRef.current.map((row) => [...row]);
    nextGrid[selectedTile.y][selectedTile.x] = {
      ...selectedTile,
      level: nextLevel,
    };

    setStats((prev) => ({ ...prev, money: prev.money - cost }));
    soundEngine.playUpgrade();
    syncGridAndStats(nextGrid);
    const label =
      selectedTile.buildingType === BuildingType.Road && selectedTile.hasTunnel
        ? 'Túnel de Luzes'
        : selectedTile.buildingType === BuildingType.Road && selectedTile.hasArch
        ? 'Arco Iluminado'
        : BUILDINGS[selectedTile.buildingType].name;
    addToast(`${label} evoluído para o Nível ${nextLevel}!`, 'festive');
  }, [selectedTile, addToast, syncGridAndStats]);

  const handleDemolishSelected = useCallback(() => {
    if (!selectedTile) return;
    if (selectedTile.buildingType === BuildingType.SantaHouse) {
      addToast('A Casa do Papai Noel não pode ser removida.', 'warning');
      return;
    }
    const cfg = BUILDINGS[selectedTile.buildingType];
    const refund = Math.round(cfg.cost * 0.5);
    const nextGrid = gridRef.current.map((row) => [...row]);
    nextGrid[selectedTile.y][selectedTile.x] = {
      ...selectedTile,
      buildingType: BuildingType.None,
      level: 1,
      hasArch: false,
      hasTunnel: false,
    };
    setStats((prev) => ({ ...prev, money: prev.money + refund }));
    setSelectedCoord(null);
    soundEngine.playRemove();
    syncGridAndStats(nextGrid);
  }, [selectedTile, addToast, syncGridAndStats]);

  const handleStartParade = useCallback(() => {
    if (paradeActive || paradeCooldownLeft > 0) return;
    soundEngine.unlock();
    const {
      curve,
      tileCount,
      archBonusCount,
      tunnelBonusCount,
      snowBonusCount,
    } = computeParadeCurve(gridRef.current);

    if (!curve || tileCount < 2) {
      addToast(
        'Construa ao menos 2 trechos conectados de Rua de Pedra para o Desfile!',
        'warning'
      );
      return;
    }

    const paradeReward = Math.round(
      160 +
        statsRef.current.beauty * 0.42 +
        tileCount * 14 +
        archBonusCount * 35 +
        tunnelBonusCount * 55 +
        snowBonusCount * 40
    );

    // Night falls automatically for the Christmas Light Parade Show!
    setTimeOfDay('night');
    setParadeProgressPct(0);
    setParadeActive(true);
    setFollowParade(true);
    setStats((prev) => ({
      ...prev,
      money: prev.money + paradeReward,
      paradesCount: prev.paradesCount + 1,
    }));
    soundEngine.startParadeMusic();
    addToast(
      `Noite de Desfile! Show Natal Luz iniciado (+R$ ${paradeReward})`,
      'parade'
    );
  }, [paradeActive, paradeCooldownLeft, addToast]);

  const currentMission =
    missionIndex < FESTIVAL_MISSIONS.length
      ? FESTIVAL_MISSIONS[missionIndex]
      : null;

  const missionProgress = useMemo(() => {
    if (!currentMission) return null;
    return currentMission.progress(grid, stats);
  }, [currentMission, grid, stats]);

  const handleClaimMission = useCallback(() => {
    if (!currentMission || !missionProgress?.completed) return;
    setStats((prev) => ({ ...prev, money: prev.money + currentMission.reward }));
    soundEngine.playMissionComplete();
    addToast(
      `Meta concluída: ${currentMission.title} (+R$ ${currentMission.reward})`,
      'festive'
    );
    setMissionIndex((i) => i + 1);
  }, [currentMission, missionProgress, addToast]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    soundEngine.enabled = next;
    setSoundEnabled(next);
    if (!next) {
      soundEngine.stopParadeMusic();
    } else {
      soundEngine.unlock();
      if (paradeActive) {
        soundEngine.startParadeMusic();
      }
    }
  };

  return (
    <div className={`relative w-screen h-[100dvh] overflow-hidden ${timeOfDay === 'night' ? 'bg-[#07121e]' : 'bg-sky-300'}`}>
      <IsoMap
        grid={grid}
        onTileClick={handleTileClick}
        selectedTool={selectedTool}
        selectedTile={selectedCoord}
        tourists={stats.tourists}
        timeOfDay={timeOfDay}
        paradeActive={paradeActive}
        followParade={followParade}
        resetCamTrigger={resetCamTrigger}
        zoomRequest={zoomRequest}
        onParadeProgress={setParadeProgressPct}
        onParadeComplete={handleParadeComplete}
      />

      {!gameStarted && (
        <StartScreen
          hasSavedGame={Boolean(initialSaved)}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
        />
      )}

      {gameStarted && (
        <UIOverlay
          grid={grid}
          stats={stats}
          selectedTool={selectedTool}
          onSelectTool={(t) => {
            setSelectedTool(t);
            if (t !== BuildingType.Inspect) setSelectedCoord(null);
          }}
          selectedTile={selectedTile}
          selectedTileEval={selectedTileEval}
          onUpgradeSelected={handleUpgradeSelected}
          onDemolishSelected={handleDemolishSelected}
          onClearSelection={() => setSelectedCoord(null)}
          currentMission={currentMission}
          missionProgress={missionProgress}
          onClaimMission={handleClaimMission}
          timeOfDay={timeOfDay}
          onToggleTimeOfDay={() =>
            !paradeActive && setTimeOfDay((t) => (t === 'night' ? 'day' : 'night'))
          }
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          paradeActive={paradeActive}
          paradeProgressPct={paradeProgressPct}
          paradeCooldownLeft={paradeCooldownLeft}
          onStartParade={handleStartParade}
          followParade={followParade}
          onToggleFollowParade={() => setFollowParade((f) => !f)}
          onResetCamera={() => {
            setFollowParade(false);
            setResetCamTrigger((n) => n + 1);
          }}
          onZoomIn={() => setZoomRequest((z) => ({ dir: 1, seq: z.seq + 1 }))}
          onZoomOut={() => setZoomRequest((z) => ({ dir: -1, seq: z.seq + 1 }))}
          onResetFestival={handleResetFestival}
          toasts={toasts}
        />
      )}
    </div>
  );
}

export default App;
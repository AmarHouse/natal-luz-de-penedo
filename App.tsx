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
  StudioPhase,
  TimeOfDay,
  VideoAspectRatio,
  VideoCameraMode,
  VideoDurationSec,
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
  getFestivalTier,
} from './utils/festivalLogic';
import { soundEngine } from './utils/sound';
import {
  createParadeVideoRecorder,
  getVideoSegmentDurations,
  ParadeRecorderHandle,
  RecordedVideoResult,
  RecordingSegment,
} from './utils/videoRecorder';
import IsoMap, { StudioFrameController } from './components/IsoMap';
import UIOverlay from './components/UIOverlay';
import StartScreen from './components/StartScreen';
import {
  FestivalVictoryModal,
  VideoStudioOverlay,
} from './components/VideoStudioOverlay';
import { preloadChristmasPack } from './components/scene/ChristmasPackAssets';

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

  // --- Video Studio & Victory State ---
  const [studioPhase, setStudioPhase] = useState<StudioPhase>('idle');
  const [studioAspectRatio, setStudioAspectRatio] = useState<VideoAspectRatio>('9:16');
  const [studioCameraMode, setStudioCameraMode] = useState<VideoCameraMode>('director');
  const [studioDurationSec, setStudioDurationSec] = useState<VideoDurationSec>(30);
  const [recordingSegment, setRecordingSegment] = useState<RecordingSegment>('parade');
  const [recordingElapsedSec, setRecordingElapsedSec] = useState(0);
  const [recordedVideo, setRecordedVideo] = useState<RecordedVideoResult | null>(null);
  const [paradeDurationOverrideSec, setParadeDurationOverrideSec] = useState<number | null>(
    null
  );
  const [showVictoryModal, setShowVictoryModal] = useState(false);
  const [isVideoProcessing, setIsVideoProcessing] = useState(false);

  const gridRef = useRef(grid);
  const statsRef = useRef(stats);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameControllerRef = useRef<StudioFrameController | null>(null);
  const recorderHandleRef = useRef<ParadeRecorderHandle | null>(null);
  const studioPhaseRef = useRef(studioPhase);

  useEffect(() => {
    gridRef.current = grid;
  }, [grid]);
  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);
  useEffect(() => {
    studioPhaseRef.current = studioPhase;
  }, [studioPhase]);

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

  // Economy tick (paused during active video recording so React & VisitorsSystem don't churn mid-take)
  useEffect(() => {
    if (!gameStarted || studioPhase === 'recording') return;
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
  }, [gameStarted, paradeActive, studioPhase]);

  // Parade cooldown timer
  useEffect(() => {
    if (paradeActive || paradeCooldownLeft <= 0) return;

    const timer = setInterval(() => {
      setParadeCooldownLeft((c) => Math.max(0, c - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [paradeActive, paradeCooldownLeft]);

  // Preload lightweight stylized Christmas GLBs & shared atlas texture silently
  useEffect(() => {
    void preloadChristmasPack();
  }, []);

  // Stop parade music & active recorder on unmount
  useEffect(() => {
    return () => {
      recorderHandleRef.current?.cancel();
      soundEngine.stopParadeMusic();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (recordedVideo?.url) {
        URL.revokeObjectURL(recordedVideo.url);
      }
    };
  }, [recordedVideo]);

  const handleCanvasReady = useCallback((canvas: HTMLCanvasElement) => {
    webglCanvasRef.current = canvas;
  }, []);

  const handleFrameControllerReady = useCallback((ctrl: StudioFrameController | null) => {
    frameControllerRef.current = ctrl;
  }, []);

  const handleParadeProgress = useCallback((pct: number) => {
    if (studioPhaseRef.current === 'recording') return;
    setParadeProgressPct(pct);
  }, []);

  const handleParadeComplete = useCallback(() => {
    if (studioPhaseRef.current === 'recording') {
      setParadeActive(false);
      setFollowParade(false);
      return;
    }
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
      setMissionIndex(Math.min(initialSaved.missionIndex || 0, FESTIVAL_MISSIONS.length));
    }
    setTimeOfDay('day');
    setGameStarted(true);
    soundEngine.playPlace();
  };

  const handleResetFestival = () => {
    recorderHandleRef.current?.cancel();
    recorderHandleRef.current = null;
    setStudioPhase('idle');
    setShowVictoryModal(false);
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
        nextGrid[y][x] = { ...tile, hasTunnel: true, hasArch: false, level: 3 };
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
        nextGrid[y][x] = { ...tile, hasArch: true, level: 3 };
        setStats((prev) => ({ ...prev, money: prev.money - archCost }));
        soundEngine.playPlace();
        syncGridAndStats(nextGrid);
        return;
      }

      // 4. Clicking an occupied tile selects it to view details / remove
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
          'Rio das Pedras é preservado — use Rua das Velas para construir uma ponte!',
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
        addToast(`${cfg.name} já existe na vila!`, 'warning');
        return;
      }

      // 7. Place new building / decoration / road at full festive illumination (level 3)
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
        level: 3,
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
        'Construa ao menos 2 trechos conectados de Rua das Velas para o Desfile!',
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

  const festivalCompleted = missionIndex >= FESTIVAL_MISSIONS.length;

  const handleClaimMission = useCallback(() => {
    if (!currentMission || !missionProgress?.completed) return;
    setStats((prev) => ({ ...prev, money: prev.money + currentMission.reward }));
    soundEngine.playMissionComplete();
    addToast(
      `Meta concluída: ${currentMission.title} (+R$ ${currentMission.reward})`,
      'festive'
    );
    const nextIndex = missionIndex + 1;
    setMissionIndex(nextIndex);
    if (nextIndex >= FESTIVAL_MISSIONS.length) {
      setShowVictoryModal(true);
    }
  }, [currentMission, missionProgress, missionIndex, addToast]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    soundEngine.enabled = next;
    setSoundEnabled(next);
    if (!next) {
      soundEngine.stopParadeMusic();
    } else {
      soundEngine.unlock();
      if (paradeActive || studioPhase === 'recording') {
        soundEngine.startParadeMusic();
      }
    }
  };

  // --- Video Studio Handlers ---
  const handleOpenVideoStudio = useCallback(() => {
    const { curve, tileCount } = computeParadeCurve(gridRef.current);
    if (!curve || tileCount < 2) {
      addToast(
        'Construa ao menos 2 trechos conectados de Rua das Velas para gravar o Desfile!',
        'warning'
      );
      return;
    }
    soundEngine.unlock();
    setSelectedCoord(null);
    setShowVictoryModal(false);
    setTimeOfDay('night');
    setParadeActive(false);
    setFollowParade(false);
    setStudioPhase('setup');
  }, [addToast]);

  const handleStartStudioRecording = useCallback(async () => {
    const canvasEl = webglCanvasRef.current;
    if (!canvasEl) {
      addToast('Cena 3D ainda carregando. Tente novamente em instantes.', 'warning');
      return;
    }

    recorderHandleRef.current?.cancel();
    const audioStream = soundEnabled ? await soundEngine.prepareRecordingAudioStream() : null;

    const { current: tier } = getFestivalTier(statsRef.current.beauty);
    const { paradeSec } = getVideoSegmentDurations(studioDurationSec);
    setTimeOfDay('night');
    setParadeProgressPct(0);
    setParadeDurationOverrideSec(paradeSec);
    setParadeActive(true);
    setFollowParade(true);
    setRecordingSegment('parade');
    setRecordingElapsedSec(0);
    setStudioPhase('recording');

    recorderHandleRef.current = createParadeVideoRecorder({
      webglCanvas: canvasEl,
      frameController: frameControllerRef.current,
      aspectRatio: studioAspectRatio,
      durationSec: studioDurationSec,
      festivalTitle: tier.title,
      beautyScore: statsRef.current.beauty,
      audioStream,
      renderAudioBuffer: soundEnabled
        ? (pSec, tSec) => soundEngine.renderParadeAudioBuffer(pSec, tSec)
        : undefined,
      onRecordingStart: () => {
        if (soundEnabled) {
          soundEngine.playIntroChime();
          soundEngine.startParadeMusic();
        }
      },
      onSegmentChange: (seg) => {
        setRecordingSegment(seg);
        if (seg === 'parade') {
          setParadeProgressPct(0);
          setParadeActive(true);
          setFollowParade(true);
        } else if (seg === 'outro') {
          setParadeActive(false);
          setFollowParade(false);
          soundEngine.stopParadeMusic();
          if (soundEnabled) {
            soundEngine.playOutroChord();
          }
        }
      },
      onElapsedChange: (sec) => {
        setRecordingElapsedSec(sec);
      },
      onProcessingStart: () => {
        // Visible frames done — encoding now. Just open PIX modal, keep phase as 'recording'.
        setIsVideoProcessing(true);
      },
      onComplete: (result) => {
        recorderHandleRef.current = null;
        soundEngine.stopParadeMusic();
        setParadeActive(false);
        setFollowParade(false);
        setParadeDurationOverrideSec(null);
        setStats((prev) => ({
          ...prev,
          videosRecorded: (prev.videosRecorded || 0) + 1,
        }));
        setRecordedVideo(result);
        setIsVideoProcessing(false);
        setStudioPhase('preview');
      },
      onError: (msg) => {
        recorderHandleRef.current = null;
        soundEngine.stopParadeMusic();
        setParadeActive(false);
        setFollowParade(false);
        setParadeDurationOverrideSec(null);
        setIsVideoProcessing(false);
        setStudioPhase('setup');
        addToast(msg, 'warning');
      },
    });
  }, [studioAspectRatio, studioDurationSec, soundEnabled, addToast]);

  const handleFinishStudioEarly = useCallback(() => {
    recorderHandleRef.current?.triggerOutroEarly();
  }, []);

  const handleCancelStudioRecording = useCallback(() => {
    recorderHandleRef.current?.cancel();
    recorderHandleRef.current = null;
    soundEngine.stopParadeMusic();
    setParadeActive(false);
    setFollowParade(false);
    setParadeDurationOverrideSec(null);
    setIsVideoProcessing(false);
    setStudioPhase('setup');
  }, []);

  const handleCloseStudio = useCallback(() => {
    recorderHandleRef.current?.cancel();
    recorderHandleRef.current = null;
    soundEngine.stopParadeMusic();
    setParadeActive(false);
    setFollowParade(false);
    setParadeDurationOverrideSec(null);
    setIsVideoProcessing(false);
    setStudioPhase('idle');
    setTimeOfDay('day');
  }, []);

  const currentTier = useMemo(() => getFestivalTier(stats.beauty).current, [stats.beauty]);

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
        studioActive={studioPhase !== 'idle'}
        studioAspectRatio={studioAspectRatio}
        studioCameraMode={studioCameraMode}
        paradeDurationOverrideSec={paradeDurationOverrideSec}
        onCanvasReady={handleCanvasReady}
        onFrameControllerReady={handleFrameControllerReady}
        onParadeProgress={handleParadeProgress}
        onParadeComplete={handleParadeComplete}
      />

      {!gameStarted && (
        <StartScreen
          hasSavedGame={Boolean(initialSaved)}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
        />
      )}

      {gameStarted && studioPhase === 'idle' && (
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
          onOpenVideoStudio={handleOpenVideoStudio}
          festivalCompleted={festivalCompleted}
          toasts={toasts}
        />
      )}

      {gameStarted && studioPhase !== 'idle' && (
        <VideoStudioOverlay
          phase={studioPhase}
          aspectRatio={studioAspectRatio}
          cameraMode={studioCameraMode}
          durationSec={studioDurationSec}
          recordingSegment={recordingSegment}
          recordingElapsedSec={recordingElapsedSec}
          recordedVideo={recordedVideo}
          isVideoProcessing={isVideoProcessing}
          festivalTitle={currentTier.title}
          beautyScore={stats.beauty}
          onChangeAspectRatio={setStudioAspectRatio}
          onChangeCameraMode={setStudioCameraMode}
          onChangeDurationSec={setStudioDurationSec}
          onStartRecording={handleStartStudioRecording}
          onFinishEarly={handleFinishStudioEarly}
          onCancelRecording={handleCancelStudioRecording}
          onReRecord={() => setStudioPhase('setup')}
          onCloseStudio={handleCloseStudio}
        />
      )}

      {gameStarted && (
        <FestivalVictoryModal
          open={showVictoryModal}
          beautyScore={stats.beauty}
          tourists={stats.tourists}
          paradesCount={stats.paradesCount}
          onOpenVideoStudio={handleOpenVideoStudio}
          onClose={() => setShowVictoryModal(false)}
        />
      )}
    </div>
  );
}

export default App;
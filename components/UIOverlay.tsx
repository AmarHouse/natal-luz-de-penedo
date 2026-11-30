/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  Trash2,
  LocateFixed,
  PartyPopper,
  Film,
  Trophy,
  CheckCircle2,
  X,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Video,
} from 'lucide-react';
import {
  BuildingType,
  FestivalMission,
  FestivalStats,
  FestivalToast,
  Grid,
  TileData,
  TileEvaluation,
  TimeOfDay,
  ToolCategory,
} from '../types';
import { BUILDINGS } from '../constants';
import { getFestivalTier } from '../utils/festivalLogic';

interface UIOverlayProps {
  grid: Grid;
  stats: FestivalStats;
  selectedTool: BuildingType;
  onSelectTool: (type: BuildingType) => void;
  selectedTile: TileData | null;
  selectedTileEval: TileEvaluation | null;
  onDemolishSelected: () => void;
  onClearSelection: () => void;
  currentMission: FestivalMission | null;
  missionProgress: { current: number; target: number; completed: boolean } | null;
  onClaimMission: () => void;
  timeOfDay: TimeOfDay;
  onToggleTimeOfDay: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  paradeActive: boolean;
  paradeProgressPct: number;
  paradeCooldownLeft: number;
  onStartParade: () => void;
  followParade: boolean;
  onToggleFollowParade: () => void;
  onResetCamera: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetFestival: () => void;
  onOpenVideoStudio: () => void;
  festivalCompleted?: boolean;
  toasts: FestivalToast[];
}

const CATEGORY_TABS: { id: ToolCategory; label: string; shortLabel: string }[] = [
  { id: 'buildings', label: 'Vila & Comércio', shortLabel: 'Vila' },
  { id: 'decorations', label: 'Luzes & Neve', shortLabel: 'Luzes & Neve' },
  { id: 'infrastructure', label: 'Ruas & Ferramentas', shortLabel: 'Ruas' },
];

const TOOLS_BY_CATEGORY: Record<ToolCategory, BuildingType[]> = {
  buildings: [
    BuildingType.PorvooHouse,
    BuildingType.ChocolateShop,
    BuildingType.SerraLodge,
    BuildingType.FinnishStage,
    BuildingType.ToyWorkshop,
    BuildingType.SantaHouse,
  ],
  decorations: [
    BuildingType.LightTunnel,
    BuildingType.SnowCannon,
    BuildingType.ChristmasTree,
    BuildingType.LightArch,
    BuildingType.LightFountain,
    BuildingType.GiantStar,
    BuildingType.SnowmanDisplay,
    BuildingType.SleighDisplay,
    BuildingType.LampPost,
    BuildingType.AtlanticGarden,
  ],
  infrastructure: [
    BuildingType.Road,
    BuildingType.None,
  ],
};

const UIOverlay: React.FC<UIOverlayProps> = ({
  grid,
  stats,
  selectedTool,
  onSelectTool,
  selectedTile,
  selectedTileEval,
  onDemolishSelected,
  onClearSelection,
  currentMission,
  missionProgress,
  onClaimMission,
  timeOfDay,
  onToggleTimeOfDay,
  soundEnabled,
  onToggleSound,
  paradeActive,
  paradeProgressPct,
  paradeCooldownLeft,
  onStartParade,
  followParade,
  onToggleFollowParade,
  onResetCamera,
  onZoomIn,
  onZoomOut,
  onResetFestival,
  onOpenVideoStudio,
  festivalCompleted = false,
  toasts,
}) => {
  const [activeCategory, setActiveCategory] = useState<ToolCategory>('buildings');
  const [dockOpen, setDockOpen] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);
  const [missionExpanded, setMissionExpanded] = useState(false);
  const toolsScrollRef = useRef<HTMLDivElement>(null);

  // Desktop: convert vertical mouse wheel to horizontal scroll on tools strip
  useEffect(() => {
    const el = toolsScrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [activeCategory, dockOpen]);

  // Auto-collapse dock during the Parade Show so the player admires Penedo unobstructed
  useEffect(() => {
    if (paradeActive) {
      setDockOpen(false);
    } else {
      setDockOpen(true);
    }
  }, [paradeActive]);

  const { current: tierCurrent, next: tierNext } = getFestivalTier(stats.beauty);
  const santaExists = grid.flat().some((t) => t.buildingType === BuildingType.SantaHouse);

  const handleCategoryChange = (cat: ToolCategory) => {
    setActiveCategory(cat);
    const firstValid = TOOLS_BY_CATEGORY[cat].find(
      (t) => !(t === BuildingType.SantaHouse && santaExists)
    );
    if (firstValid) onSelectTool(firstValid);
  };

  const selectedConfig = selectedTile ? BUILDINGS[selectedTile.buildingType] : null;
  const selectedDisplayName = selectedTile
    ? selectedTile.buildingType === BuildingType.Road && selectedTile.hasTunnel
      ? 'Rua com Túnel de Luzes'
      : selectedTile.buildingType === BuildingType.Road && selectedTile.hasArch
      ? 'Rua com Arco Iluminado'
      : selectedConfig?.name || ''
    : '';

  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-2 sm:p-3 md:p-4 safe-area-hud overflow-hidden">
      {/* Top Bar: Mobile-first ultra-compact HUD */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-1.5 sm:gap-2 w-full min-w-0">
        {/* Top-Left Metrics Strip */}
        <div className="pointer-events-auto bg-[#0b1c1a]/92 border border-amber-400/20 rounded-xl px-2.5 py-1.5 sm:px-4 sm:py-2.5 shadow-xl flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 md:gap-5 min-w-0 max-w-full overflow-hidden">
          <div className="flex items-center justify-between sm:block gap-2 min-w-0">
            <div className="font-display text-xs sm:text-base md:text-lg font-bold text-amber-50 leading-none truncate">
              Natal Luz de Penedo
            </div>
            <div className="hidden sm:block text-[11px] text-amber-300/90 mt-1 whitespace-nowrap truncate">
              {tierCurrent.title}
              {tierNext ? ` · Próx: ${tierNext.minBeauty} Beleza` : ' · Nível Máximo'}
            </div>

            {/* Mobile-only compact utility icons inline on row 1 to save vertical screen space */}
            <div className="flex sm:hidden items-center gap-0.5 shrink-0">
              <button
                onClick={onToggleTimeOfDay}
                disabled={paradeActive}
                className="inline-flex items-center justify-center min-h-[30px] min-w-[30px] rounded-lg text-stone-200 active:bg-white/10"
                title="Alternar dia/noite"
                aria-label="Alternar dia ou noite"
              >
                {timeOfDay === 'night' ? (
                  <Moon className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                )}
              </button>
              <button
                onClick={onResetCamera}
                className="inline-flex items-center justify-center min-h-[30px] min-w-[30px] rounded-lg text-stone-300 active:bg-white/10"
                title="Centralizar câmera"
                aria-label="Centralizar câmera"
              >
                <LocateFixed className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={onToggleSound}
                className="inline-flex items-center justify-center min-h-[30px] min-w-[30px] rounded-lg text-stone-300 active:bg-white/10"
                title={soundEnabled ? 'Silenciar som' : 'Ativar som'}
                aria-label={soundEnabled ? 'Silenciar som' : 'Ativar som'}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setConfirmReset((v) => !v)}
                className="inline-flex items-center justify-center min-h-[30px] min-w-[30px] rounded-lg text-stone-300 active:bg-white/10"
                title="Reiniciar festival"
                aria-label="Reiniciar festival"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />

          {/* Compact single-line metrics on mobile; detailed cards on sm+ */}
          <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4 md:gap-5 text-xs min-w-0">
            <div className="flex items-baseline gap-1 sm:block min-w-0">
              <span className="hidden sm:block text-[11px] text-stone-400">Verba</span>
              <span className="font-mono-num text-xs sm:text-base md:text-lg font-semibold text-emerald-400 truncate">
                R$ {stats.money.toLocaleString('pt-BR')}
              </span>
              <span className="hidden sm:block font-mono-num text-[10px] text-emerald-300/80">
                +R$ {stats.incomePerTick}/ciclo
              </span>
            </div>

            <div className="flex items-baseline gap-1 sm:block min-w-0">
              <span className="text-[10px] sm:text-[11px] text-amber-200/80 sm:text-stone-400 shrink-0">
                <span className="sm:hidden">Bel.</span>
                <span className="hidden sm:inline">Beleza</span>
              </span>
              <span className="font-mono-num text-xs sm:text-base md:text-lg font-semibold text-amber-300 truncate">
                {stats.beauty.toLocaleString('pt-BR')}
              </span>
              <span className="hidden sm:block font-mono-num text-[10px] text-amber-200/80">
                Renda ×{stats.beautyMultiplier.toFixed(2)}
              </span>
            </div>

            <div className="flex items-baseline gap-1 sm:block min-w-0">
              <span className="text-[10px] sm:text-[11px] text-sky-200/80 sm:text-stone-400 shrink-0">
                <span className="sm:hidden">Vis.</span>
                <span className="hidden sm:inline">Visitantes</span>
              </span>
              <span className="font-mono-num text-xs sm:text-base md:text-lg font-semibold text-sky-300 truncate">
                {stats.tourists.toLocaleString('pt-BR')}
              </span>
              <span className="hidden sm:block font-mono-num text-[10px] text-stone-400">
                Dia {stats.day}
              </span>
            </div>
          </div>
        </div>

        {/* Top-Right Controls: Show CTA + Desktop Utilities + Mission */}
        <div className="pointer-events-auto flex flex-col items-stretch lg:items-end gap-1.5 sm:gap-2 min-w-0 max-w-full">
          <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 min-w-0 max-w-full">
            {paradeActive ? (
              <div className="flex flex-1 sm:flex-initial items-center justify-between gap-2 bg-rose-950/95 border border-amber-400/45 rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-xl min-h-[38px] sm:min-h-[42px] min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <PartyPopper className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-semibold text-amber-100 whitespace-nowrap font-mono-num truncate">
                    {paradeProgressPct}%
                    <span className="hidden sm:inline"> · Show Natal Luz</span>
                  </span>
                </div>
                <button
                  onClick={onToggleFollowParade}
                  style={{ touchAction: 'manipulation' }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap min-h-[30px] shrink-0 ${
                    followParade
                      ? 'bg-amber-400 text-stone-950'
                      : 'bg-white/10 hover:bg-white/20 text-stone-100'
                  }`}
                  title="Acompanhar trenó do Papai Noel com a câmera"
                >
                  <Video className="w-3.5 h-3.5" />
                  {followParade ? 'Seguindo' : 'Seguir'}
                </button>
              </div>
            ) : (
              <div className="flex flex-1 sm:flex-initial items-center gap-1.5 min-w-0">
                <button
                  onClick={onOpenVideoStudio}
                  style={{ touchAction: 'manipulation' }}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 min-h-[38px] sm:min-h-[42px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-stone-950 border border-amber-200/80 text-xs sm:text-sm font-bold shadow-xl transition-colors cursor-pointer whitespace-nowrap min-w-0"
                  title="Ativar o Show Mágico Noturno e gravar vídeo 9:16 ou 16:9 do Desfile"
                >
                  <Film className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span className="truncate">Criar Vídeo Show</span>
                </button>

                <button
                  onClick={onStartParade}
                  disabled={paradeCooldownLeft > 0}
                  style={{ touchAction: 'manipulation' }}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 min-h-[38px] sm:min-h-[42px] rounded-xl text-[11px] sm:text-xs font-semibold shadow-xl transition-colors whitespace-nowrap shrink-0 ${
                    paradeCooldownLeft > 0
                      ? 'bg-stone-800/90 text-stone-400 border border-white/10 cursor-not-allowed'
                      : 'bg-rose-700/95 hover:bg-rose-600 active:scale-[0.98] text-amber-50 border border-amber-300/40 cursor-pointer'
                  }`}
                  title="Assistir prévia rápida do Desfile Noturno na vila"
                >
                  <PartyPopper className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>{paradeCooldownLeft > 0 ? `${paradeCooldownLeft}s` : 'Prévia'}</span>
                </button>
              </div>
            )}

            {/* Desktop utility strip (hidden on mobile because mobile utilities live compactly in row 1) */}
            <div className="hidden sm:flex items-center gap-1 bg-[#0b1c1a]/92 border border-white/15 rounded-xl p-1 shadow-xl shrink-0">
              <button
                onClick={onToggleTimeOfDay}
                disabled={paradeActive}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  paradeActive
                    ? 'text-amber-300 opacity-80 cursor-default'
                    : 'text-stone-200 hover:bg-white/10 cursor-pointer'
                }`}
                title="De dia por padrão · Noite automática no Desfile"
              >
                {timeOfDay === 'night' ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-amber-300" />
                    <span className="hidden md:inline">
                      {paradeActive ? 'Noite do Desfile' : 'Prévia Noite'}
                    </span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span className="hidden md:inline">Dia na Serra</span>
                  </>
                )}
              </button>

              <button
                onClick={onZoomOut}
                className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Afastar zoom"
                aria-label="Afastar zoom"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <button
                onClick={onZoomIn}
                className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Aproximar zoom"
                aria-label="Aproximar zoom"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <button
                onClick={onResetCamera}
                className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Centralizar câmera na Casa do Papai Noel"
                aria-label="Centralizar câmera"
              >
                <LocateFixed className="w-4 h-4" />
              </button>

              <button
                onClick={onToggleSound}
                className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title={soundEnabled ? 'Silenciar sinos' : 'Ativar som'}
                aria-label={soundEnabled ? 'Silenciar som' : 'Ativar som'}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>

              <button
                onClick={() => setConfirmReset((v) => !v)}
                className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg text-stone-300 hover:text-rose-300 hover:bg-white/10 transition-colors cursor-pointer"
                title="Reiniciar festival"
                aria-label="Reiniciar festival"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {confirmReset && (
            <div className="bg-[#0b1c1a]/95 border border-rose-400/35 rounded-xl px-3 py-2 flex items-center justify-between sm:justify-start gap-2.5 text-xs shadow-xl">
              <span className="text-stone-200 truncate">Recomeçar Penedo do início?</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => {
                    setConfirmReset(false);
                    onResetFestival();
                  }}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer"
                >
                  Sim
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-stone-700 hover:bg-stone-600 text-stone-200 cursor-pointer"
                >
                  Não
                </button>
              </div>
            </div>
          )}

          {!paradeActive && currentMission && missionProgress && (
            <div className="w-full sm:w-80 bg-[#0b1c1a]/90 border border-amber-400/20 rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 shadow-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setMissionExpanded((e) => !e)}
                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer sm:cursor-default min-w-0"
              >
                <span className="text-[11px] sm:text-xs font-semibold text-amber-200 truncate">
                  Meta · {currentMission.title}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono-num text-[10px] sm:text-[11px] text-emerald-300">
                    +R$ {currentMission.reward}
                  </span>
                  <span className="sm:hidden font-mono-num text-[10px] text-stone-300">
                    {missionProgress.current}/{missionProgress.target}
                  </span>
                </div>
              </button>
              <p
                className={`${
                  missionExpanded ? 'block' : 'hidden sm:block'
                } text-xs text-stone-300 leading-snug mt-1 mb-1.5 sm:mb-2`}
              >
                {currentMission.description}
              </p>
              <div className="flex items-center gap-2 mt-1 sm:mt-0">
                <div className="flex-1 h-1 sm:h-1.5 bg-stone-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (missionProgress.current / missionProgress.target) * 100)}%`,
                    }}
                  />
                </div>
                <span className="hidden sm:inline font-mono-num text-[11px] text-stone-300 shrink-0">
                  {missionProgress.current}/{missionProgress.target}
                </span>
              </div>
              {missionProgress.completed && (
                <button
                  onClick={onClaimMission}
                  className="mt-1.5 w-full min-h-[36px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 py-1 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-semibold transition-all cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  Receber R$ {currentMission.reward}
                </button>
              )}
            </div>
          )}

          {!paradeActive && !currentMission && festivalCompleted && (
            <div className="w-full sm:w-80 bg-[#0b1c1a]/92 border border-amber-400/35 rounded-xl px-3 py-2 shadow-xl flex items-center justify-between gap-2.5 overflow-hidden">
              <div className="flex items-center gap-2 min-w-0">
                <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-amber-100 truncate">
                    Festival Concluído!
                  </div>
                  <div className="hidden sm:block text-[11px] text-stone-300 truncate">
                    Grave e compartilhe seu vídeo oficial
                  </div>
                </div>
              </div>
              <button
                onClick={onOpenVideoStudio}
                style={{ touchAction: 'manipulation' }}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold cursor-pointer shrink-0"
              >
                Estúdio
              </button>
            </div>
          )}

          {toasts.length > 0 && (
            <div className="flex flex-col items-end gap-1 pointer-events-none max-w-full">
              {toasts.slice(-2).map((toast) => (
                <div
                  key={toast.id}
                  className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-medium shadow-lg border animate-hud-enter max-w-full sm:max-w-xs truncate sm:whitespace-normal ${
                    toast.tone === 'parade'
                      ? 'bg-rose-950/95 border-amber-400/40 text-amber-100'
                      : toast.tone === 'warning'
                      ? 'bg-stone-900/95 border-rose-500/40 text-rose-200'
                      : 'bg-[#0d2420]/95 border-emerald-400/35 text-emerald-100'
                  }`}
                >
                  {toast.text}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Collapsible Dock */}
      <div className="flex flex-col items-center w-full min-w-0 pointer-events-none">
        <button
          onClick={() => setDockOpen((o) => !o)}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1 sm:px-4 sm:py-1.5 min-h-[30px] sm:min-h-[36px] rounded-t-xl bg-[#0b1c1a]/95 border border-b-0 border-amber-400/25 text-[11px] sm:text-xs font-medium text-amber-100 hover:text-white transition-colors cursor-pointer shadow-lg"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="sm:hidden">Ocultar Menu</span>
              <span className="hidden sm:inline">Recolher Painel</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              {paradeActive ? 'Mostrar Controles' : 'Construir & Decorar'}
            </>
          )}
        </button>

        {dockOpen && (
          <div className="pointer-events-auto w-full max-w-[960px] bg-[#0b1c1a]/95 border border-amber-400/25 rounded-2xl shadow-2xl p-2 sm:p-3 animate-hud-enter overflow-hidden">
            {selectedTile && selectedConfig && selectedTileEval ? (
              <div className="flex items-center justify-between gap-2.5 px-1 min-w-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-white/20 shrink-0 flex items-center justify-center"
                    style={{ backgroundColor: selectedConfig.color }}
                  >
                    <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-amber-100" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-amber-50 truncate">
                      {selectedDisplayName}
                    </div>
                    <div className="text-[11px] sm:text-xs text-stone-300 mt-0.5 flex flex-wrap items-center gap-1.5 font-mono-num">
                      <span>+{selectedTileEval.totalBeauty} Bel.</span>
                      <span>·</span>
                      <span>+R$ {selectedTileEval.totalIncome}</span>
                      {selectedTileEval.synergyBonusPct > 0 && (
                        <span className="text-emerald-300">
                          · +{selectedTileEval.synergyBonusPct}%
                        </span>
                      )}
                    </div>
                    {selectedTileEval.synergyReasons.length > 0 && (
                      <div className="hidden sm:block text-[11px] text-stone-400 mt-0.5 truncate">
                        {selectedTileEval.synergyReasons.join(' · ')}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedTile.buildingType !== BuildingType.SantaHouse && (
                    <button
                      onClick={onDemolishSelected}
                      className="min-h-[38px] sm:min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-stone-800 hover:bg-rose-900/80 text-stone-200 hover:text-rose-100 border border-white/10 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                      title="Remover construção"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Remover</span>
                    </button>
                  )}

                  <button
                    onClick={onClearSelection}
                    className="min-h-[38px] min-w-[38px] sm:min-h-[44px] sm:min-w-[44px] inline-flex items-center justify-center p-2 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors cursor-pointer"
                    title="Voltar às ferramentas"
                    aria-label="Voltar às ferramentas"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 mb-1.5 sm:mb-2 min-w-0">
                  <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-black/30 p-1 rounded-xl w-full sm:w-fit min-w-0">
                    {CATEGORY_TABS.map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => handleCategoryChange(tab.id)}
                        className={`min-h-[32px] sm:min-h-[38px] px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap truncate ${
                          activeCategory === tab.id
                            ? 'bg-amber-500 text-stone-950'
                            : 'text-stone-300 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <span className="sm:hidden">{tab.shortLabel}</span>
                        <span className="hidden sm:inline">{tab.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="hidden sm:block text-xs text-stone-300 truncate px-1 min-w-0">
                    <span className="font-semibold text-amber-200">
                      {BUILDINGS[selectedTool].name}:
                    </span>{' '}
                    {BUILDINGS[selectedTool].shortDesc}
                  </div>
                </div>

                <div ref={toolsScrollRef} className="flex items-stretch gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar sm:show-scrollbar touch-pan-x pb-0.5 min-w-0">
                  {TOOLS_BY_CATEGORY[activeCategory].map((type) => {
                    const cfg = BUILDINGS[type];
                    const isBuiltUnique = type === BuildingType.SantaHouse && santaExists;
                    const isSelected = selectedTool === type;
                    const canAfford = stats.money >= cfg.cost;
                    const disabled = isBuiltUnique;

                    return (
                      <button
                        key={type}
                        onClick={() => !disabled && onSelectTool(type)}
                        disabled={disabled}
                        className={`flex flex-col justify-between w-[104px] sm:w-[136px] min-h-[58px] sm:min-h-[72px] rounded-xl p-2 sm:p-2.5 border text-left transition-all shrink-0 active:scale-[0.97] overflow-hidden ${
                          isSelected
                            ? 'bg-amber-500/15 border-amber-400 shadow-md'
                            : 'bg-stone-900/80 border-white/10 hover:border-white/25 hover:bg-stone-800/80'
                        } ${disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        <div className="flex items-center justify-between gap-1.5 mb-1 min-w-0 w-full">
                          <span
                            className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-sm border border-white/30 shrink-0"
                            style={{ backgroundColor: cfg.color }}
                          />
                          {cfg.cost > 0 ? (
                            <span
                              className={`font-mono-num text-[10px] sm:text-[11px] font-semibold truncate ${
                                canAfford ? 'text-emerald-300' : 'text-rose-400'
                              }`}
                            >
                              R$ {cfg.cost}
                            </span>
                          ) : (
                            <span className="text-[10px] text-stone-400 truncate">Ação</span>
                          )}
                        </div>

                        <div className="text-[11px] sm:text-xs font-semibold text-stone-100 truncate w-full">
                          {cfg.name}
                        </div>

                        <div className="text-[9px] sm:text-[10px] text-stone-400 mt-0.5 truncate font-mono-num w-full">
                          {isBuiltUnique
                            ? 'Já na vila'
                            : cfg.beauty > 0
                            ? `+${cfg.beauty} Bel.${cfg.incomeGen > 0 ? ` · +$${cfg.incomeGen}` : ''}`
                            : type === BuildingType.None
                            ? 'Reembolsa 50%'
                            : 'Rota do desfile'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default UIOverlay;
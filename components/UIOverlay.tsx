/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  ArrowUpCircle,
  Trash2,
  LocateFixed,
  PartyPopper,
  Video,
  CheckCircle2,
  X,
  RotateCcw,
  ZoomIn,
  ZoomOut,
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
import { BUILDINGS, LEVEL_MULTIPLIERS } from '../constants';
import { getFestivalTier } from '../utils/festivalLogic';

interface UIOverlayProps {
  grid: Grid;
  stats: FestivalStats;
  selectedTool: BuildingType;
  onSelectTool: (type: BuildingType) => void;
  selectedTile: TileData | null;
  selectedTileEval: TileEvaluation | null;
  onUpgradeSelected: () => void;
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
  toasts: FestivalToast[];
}

const CATEGORY_TABS: { id: ToolCategory; label: string }[] = [
  { id: 'buildings', label: 'Vila & Comércio' },
  { id: 'decorations', label: 'Luzes & Neve' },
  { id: 'infrastructure', label: 'Ruas & Ferramentas' },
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
    BuildingType.Inspect,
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
  onUpgradeSelected,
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
  toasts,
}) => {
  const [activeCategory, setActiveCategory] = useState<ToolCategory>('buildings');
  const [dockOpen, setDockOpen] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);
  const [missionExpanded, setMissionExpanded] = useState(false);

  // Auto-collapse dock during the Parade Show so the player can admire everything they built!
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
  const canAffordUpgrade =
    selectedTileEval?.nextUpgradeCost != null &&
    stats.money >= selectedTileEval.nextUpgradeCost;

  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-2.5 sm:p-3 md:p-4 safe-area-hud">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-2 w-full">
        {/* Top-Left Metrics Strip */}
        <div className="pointer-events-auto bg-[#0b1c1a]/92 border border-amber-400/20 rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 shadow-xl flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 md:gap-5">
          <div className="flex items-baseline justify-between sm:block gap-2">
            <div className="font-display text-sm sm:text-base md:text-lg font-bold text-amber-50 leading-none whitespace-nowrap">
              Natal Luz de Penedo
            </div>
            <div className="text-[10px] sm:text-[11px] text-amber-300/90 sm:mt-1 whitespace-nowrap truncate">
              {tierCurrent.title}
              <span className="hidden sm:inline">
                {tierNext ? ` · Próx: ${tierNext.minBeauty} Beleza` : ' · Nível Máximo'}
              </span>
            </div>
          </div>

          <div className="hidden sm:block w-px h-8 bg-white/10" />

          <div className="grid grid-cols-3 sm:flex sm:items-center gap-2 sm:gap-4 md:gap-5 text-xs">
            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] text-stone-400">Verba</div>
              <div className="font-mono-num text-sm sm:text-base md:text-lg font-semibold text-emerald-400 truncate">
                R$ {stats.money.toLocaleString('pt-BR')}
              </div>
              <div className="font-mono-num text-[10px] text-emerald-300/80 hidden sm:block">
                +R$ {stats.incomePerTick}/ciclo
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] text-stone-400">Beleza</div>
              <div className="font-mono-num text-sm sm:text-base md:text-lg font-semibold text-amber-300 truncate">
                {stats.beauty.toLocaleString('pt-BR')}
              </div>
              <div className="font-mono-num text-[10px] text-amber-200/80 hidden sm:block">
                Renda ×{stats.beautyMultiplier.toFixed(2)}
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] text-stone-400">Visitantes</div>
              <div className="font-mono-num text-sm sm:text-base md:text-lg font-semibold text-sky-300 truncate">
                {stats.tourists.toLocaleString('pt-BR')}
              </div>
              <div className="font-mono-num text-[10px] text-stone-400 hidden sm:block">
                Dia {stats.day}
              </div>
            </div>
          </div>
        </div>

        {/* Top-Right Controls: Parade Show + Utilities + Mission */}
        <div className="pointer-events-auto flex flex-col items-stretch lg:items-end gap-1.5 sm:gap-2">
          <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2">
            {paradeActive ? (
              <div className="flex flex-1 sm:flex-initial items-center justify-between gap-1.5 sm:gap-2 bg-rose-950/95 border border-amber-400/45 rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-xl min-h-[40px] min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <PartyPopper className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-semibold text-amber-100 whitespace-nowrap font-mono-num truncate">
                    {paradeProgressPct}%
                    <span className="hidden sm:inline"> · Show Natal Luz</span>
                  </span>
                </div>
                <button
                  onClick={onToggleFollowParade}
                  className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap min-h-[32px] shrink-0 ${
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
              <button
                onClick={onStartParade}
                disabled={paradeCooldownLeft > 0}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-2 min-h-[40px] rounded-xl text-[11px] sm:text-xs md:text-sm font-semibold shadow-xl transition-colors whitespace-nowrap min-w-0 ${
                  paradeCooldownLeft > 0
                    ? 'bg-stone-800/90 text-stone-400 border border-white/10 cursor-not-allowed'
                    : 'bg-rose-700 hover:bg-rose-600 active:scale-[0.98] text-amber-50 border border-amber-300/45 cursor-pointer'
                }`}
              >
                <PartyPopper className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
                <span className="truncate">
                  {paradeCooldownLeft > 0
                    ? `Show em ${paradeCooldownLeft}s`
                    : 'Desfile'}
                  <span className="hidden sm:inline">
                    {paradeCooldownLeft > 0 ? '' : ' Noturno'}
                  </span>
                </span>
              </button>
            )}

            <div className="flex items-center gap-0.5 sm:gap-1 bg-[#0b1c1a]/92 border border-white/15 rounded-xl p-1 shadow-xl shrink-0">
              <button
                onClick={onToggleTimeOfDay}
                disabled={paradeActive}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[34px] min-w-[32px] sm:min-h-[36px] sm:min-w-[36px] px-1.5 sm:px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  paradeActive
                    ? 'text-amber-300 opacity-80 cursor-default'
                    : 'text-stone-200 hover:bg-white/10 cursor-pointer'
                }`}
                title="De dia por padrão · Noite automática no Desfile (clique para prévia noturna)"
              >
                {timeOfDay === 'night' ? (
                  <>
                    <Moon className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-amber-300" />
                    <span className="hidden md:inline">
                      {paradeActive ? 'Noite do Desfile' : 'Prévia Noite'}
                    </span>
                  </>
                ) : (
                  <>
                    <Sun className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-amber-400" />
                    <span className="hidden md:inline">Dia na Serra</span>
                  </>
                )}
              </button>

              <button
                onClick={onZoomOut}
                className="inline-flex items-center justify-center min-h-[34px] min-w-[32px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Afastar zoom"
                aria-label="Afastar zoom"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <button
                onClick={onZoomIn}
                className="inline-flex items-center justify-center min-h-[34px] min-w-[32px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Aproximar zoom"
                aria-label="Aproximar zoom"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <button
                onClick={onResetCamera}
                className="inline-flex items-center justify-center min-h-[34px] min-w-[32px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Centralizar câmera na Casa do Papai Noel"
                aria-label="Centralizar câmera"
              >
                <LocateFixed className="w-4 h-4" />
              </button>

              <button
                onClick={onToggleSound}
                className="inline-flex items-center justify-center min-h-[34px] min-w-[32px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title={soundEnabled ? 'Silenciar sinos' : 'Ativar som'}
                aria-label={soundEnabled ? 'Silenciar som' : 'Ativar som'}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>

              <button
                onClick={() => setConfirmReset((v) => !v)}
                className="inline-flex items-center justify-center min-h-[34px] min-w-[32px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg text-stone-300 hover:text-rose-300 hover:bg-white/10 transition-colors cursor-pointer"
                title="Reiniciar festival"
                aria-label="Reiniciar festival"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {confirmReset && (
            <div className="bg-[#0b1c1a]/95 border border-rose-400/35 rounded-xl px-3.5 py-2.5 flex items-center justify-between sm:justify-start gap-3 text-xs shadow-xl">
              <span className="text-stone-200">Recomeçar Penedo do início?</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setConfirmReset(false);
                    onResetFestival();
                  }}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer"
                >
                  Sim
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-stone-700 hover:bg-stone-600 text-stone-200 cursor-pointer"
                >
                  Não
                </button>
              </div>
            </div>
          )}

          {!paradeActive && currentMission && missionProgress && (
            <div className="w-full sm:w-80 bg-[#0b1c1a]/92 border border-amber-400/20 rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5 shadow-xl">
              <button
                type="button"
                onClick={() => setMissionExpanded((e) => !e)}
                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer sm:cursor-default"
              >
                <span className="text-xs font-semibold text-amber-200 truncate">
                  Meta · {currentMission.title}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-num text-[11px] text-emerald-300">
                    +R$ {currentMission.reward}
                  </span>
                  <span className="sm:hidden font-mono-num text-[11px] text-stone-300">
                    {missionProgress.current}/{missionProgress.target}
                  </span>
                </div>
              </button>
              <p
                className={`${
                  missionExpanded ? 'block' : 'hidden sm:block'
                } text-xs text-stone-300 leading-snug mt-1 mb-2`}
              >
                {currentMission.description}
              </p>
              <div className="flex items-center gap-2.5 mt-1.5 sm:mt-0">
                <div className="flex-1 h-1.5 bg-stone-800 rounded-full overflow-hidden">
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
                  className="mt-2 w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-semibold transition-all cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Receber R$ {currentMission.reward}
                </button>
              )}
            </div>
          )}

          {toasts.length > 0 && (
            <div className="flex flex-col items-end gap-1.5 pointer-events-none">
              {toasts.slice(-2).map((toast) => (
                <div
                  key={toast.id}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium shadow-lg border animate-hud-enter max-w-full sm:max-w-xs ${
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
      <div className="flex flex-col items-center w-full pointer-events-none">
        <button
          onClick={() => setDockOpen((o) => !o)}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-4 py-1.5 min-h-[36px] rounded-t-xl bg-[#0b1c1a]/95 border border-b-0 border-amber-400/25 text-xs font-medium text-amber-100 hover:text-white transition-colors cursor-pointer shadow-lg"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-4 h-4" />
              Recolher Painel
            </>
          ) : (
            <>
              <ChevronUp className="w-4 h-4" />
              {paradeActive ? 'Mostrar Controles' : 'Construir & Decorar'}
            </>
          )}
        </button>

        {dockOpen && (
          <div className="pointer-events-auto w-full max-w-[960px] bg-[#0b1c1a]/95 border border-amber-400/25 rounded-2xl shadow-2xl p-2.5 sm:p-3 animate-hud-enter">
            {selectedTile && selectedConfig && selectedTileEval ? (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3 px-1">
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-xl border border-white/20 shrink-0 flex items-center justify-center"
                    style={{ backgroundColor: selectedConfig.color }}
                  >
                    <Sparkles className="w-5 h-5 text-amber-100" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-amber-50">
                        {selectedDisplayName}
                      </span>
                      <span className="text-xs text-amber-300">
                        {LEVEL_MULTIPLIERS[selectedTile.level].label}
                      </span>
                    </div>
                    <div className="text-xs text-stone-300 mt-0.5 flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono-num">
                      <span>Beleza: +{selectedTileEval.totalBeauty}</span>
                      <span>·</span>
                      <span>Renda: +R$ {selectedTileEval.totalIncome}/ciclo</span>
                      {selectedTileEval.synergyBonusPct > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-emerald-300">
                            Sinergia +{selectedTileEval.synergyBonusPct}%
                          </span>
                        </>
                      )}
                    </div>
                    {selectedTileEval.synergyReasons.length > 0 && (
                      <div className="text-[11px] text-stone-400 mt-0.5">
                        {selectedTileEval.synergyReasons.join(' · ')}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                  {selectedTileEval.nextUpgradeCost !== null ? (
                    <button
                      onClick={onUpgradeSelected}
                      disabled={!canAffordUpgrade}
                      className={`flex-1 sm:flex-initial min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                        canAffordUpgrade
                          ? 'bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-stone-950 cursor-pointer'
                          : 'bg-stone-800 text-stone-400 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      <ArrowUpCircle className="w-4 h-4" />
                      Aprimorar Nível {selectedTile.level + 1} · R$ {selectedTileEval.nextUpgradeCost}
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-amber-300 px-3 py-2">
                      Nível Máximo Atingido
                    </span>
                  )}

                  {selectedTile.buildingType !== BuildingType.SantaHouse && (
                    <button
                      onClick={onDemolishSelected}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-stone-800 hover:bg-rose-900/80 text-stone-200 hover:text-rose-100 border border-white/10 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                      title="Remover construção"
                    >
                      <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      Remover
                    </button>
                  )}

                  <button
                    onClick={onClearSelection}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-2 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors cursor-pointer"
                    title="Voltar às ferramentas"
                    aria-label="Voltar às ferramentas"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1 bg-black/30 p-1 rounded-xl w-full sm:w-fit overflow-x-auto no-scrollbar touch-pan-x">
                    {CATEGORY_TABS.map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => handleCategoryChange(tab.id)}
                        className={`flex-1 sm:flex-initial min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          activeCategory === tab.id
                            ? 'bg-amber-500 text-stone-950'
                            : 'text-stone-300 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="text-[11px] sm:text-xs text-stone-300 truncate px-1">
                    <span className="font-semibold text-amber-200">
                      {BUILDINGS[selectedTool].name}:
                    </span>{' '}
                    {BUILDINGS[selectedTool].shortDesc}
                  </div>
                </div>

                <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar touch-pan-x pb-0.5">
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
                        className={`flex flex-col justify-between min-w-[118px] sm:min-w-[132px] max-w-[152px] min-h-[72px] rounded-xl p-2.5 border text-left transition-all shrink-0 active:scale-[0.97] ${
                          isSelected
                            ? 'bg-amber-500/15 border-amber-400 shadow-md'
                            : 'bg-stone-900/80 border-white/10 hover:border-white/25 hover:bg-stone-800/80'
                        } ${disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span
                            className="w-3.5 h-3.5 rounded-sm border border-white/30 shrink-0"
                            style={{ backgroundColor: cfg.color }}
                          />
                          {cfg.cost > 0 ? (
                            <span
                              className={`font-mono-num text-[11px] font-semibold ${
                                canAfford ? 'text-emerald-300' : 'text-rose-400'
                              }`}
                            >
                              R$ {cfg.cost}
                            </span>
                          ) : (
                            <span className="text-[10px] text-stone-400">Ferramenta</span>
                          )}
                        </div>

                        <div className="text-xs font-semibold text-stone-100 truncate">
                          {cfg.name}
                        </div>

                        <div className="text-[10px] text-stone-400 mt-0.5 truncate font-mono-num">
                          {isBuiltUnique
                            ? 'Já está na vila'
                            : cfg.beauty > 0
                            ? `+${cfg.beauty} Beleza${cfg.incomeGen > 0 ? ` · +R$${cfg.incomeGen}` : ''}`
                            : type === BuildingType.Inspect
                            ? 'Evoluir Nível 1→3'
                            : type === BuildingType.None
                            ? 'Reembolsa 50%'
                            : 'Estende o desfile'}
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
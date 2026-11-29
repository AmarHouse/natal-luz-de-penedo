/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Video,
  Camera,
  Download,
  Share2,
  RotateCcw,
  X,
  Square,
  Film,
  Sparkles,
  Trophy,
  Smartphone,
  Monitor,
  Clock,
  Heart,
} from 'lucide-react';
import { StudioPhase, VideoAspectRatio, VideoCameraMode, VideoDurationSec } from '../types';
import {
  getVideoSegmentDurations,
  RecordedVideoResult,
  RecordingSegment,
  VIDEO_DURATION_OPTIONS,
} from '../utils/videoRecorder';
import { PixSupportModal } from './PixSupportModal';

interface VideoStudioOverlayProps {
  phase: StudioPhase;
  aspectRatio: VideoAspectRatio;
  cameraMode: VideoCameraMode;
  durationSec: VideoDurationSec;
  recordingSegment: RecordingSegment;
  recordingElapsedSec: number;
  recordedVideo: RecordedVideoResult | null;
  festivalTitle: string;
  beautyScore: number;
  onChangeAspectRatio: (ar: VideoAspectRatio) => void;
  onChangeCameraMode: (mode: VideoCameraMode) => void;
  onChangeDurationSec: (sec: VideoDurationSec) => void;
  onStartRecording: () => void;
  onFinishEarly: () => void;
  onCancelRecording: () => void;
  onReRecord: () => void;
  onCloseStudio: () => void;
}

const CAMERA_MODES: { id: VideoCameraMode; label: string; short: string }[] = [
  { id: 'director', label: 'Diretor Auto', short: 'Auto' },
  { id: 'street', label: 'Na Rua & Túneis', short: 'Rua' },
  { id: 'sleigh', label: 'Trenó do Noel', short: 'Trenó' },
  { id: 'drone', label: 'Drone na Serra', short: 'Drone' },
  { id: 'free', label: 'Ângulo Livre', short: 'Livre' },
];

function formatTimeSec(sec: number, maxSec: number): string {
  const s = Math.max(0, Math.min(maxSec, Math.floor(sec)));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const VideoStudioOverlay: React.FC<VideoStudioOverlayProps> = ({
  phase,
  aspectRatio,
  cameraMode,
  durationSec,
  recordingSegment,
  recordingElapsedSec,
  recordedVideo,
  festivalTitle: _festivalTitle,
  beautyScore: _beautyScore,
  onChangeAspectRatio,
  onChangeCameraMode,
  onChangeDurationSec,
  onStartRecording,
  onFinishEarly,
  onCancelRecording,
  onReRecord,
  onCloseStudio,
}) => {
  const { paradeSec, outroSec, totalSec } = useMemo(
    () => getVideoSegmentDurations(durationSec),
    [durationSec]
  );

  const [pixModalOpen, setPixModalOpen] = useState(false);
  const prevPhaseRef = useRef<StudioPhase>(phase);
  const previewVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = phase;
    // Open PIX modal as soon as visible recording ends and encoding/processing begins
    if (phase === 'processing' && prev === 'recording') {
      setPixModalOpen(true);
    } else if (phase === 'preview' && prev === 'recording') {
      // Fallback in case 'processing' phase was skipped
      setPixModalOpen(true);
    } else if (phase === 'idle' || phase === 'setup') {
      setPixModalOpen(false);
    }
  }, [phase]);

  useEffect(() => {
    const videoEl = previewVideoRef.current;
    if (!videoEl || phase !== 'preview') return;
    if (pixModalOpen) {
      if (!videoEl.paused) videoEl.pause();
    } else {
      videoEl.play().catch(() => {});
    }
  }, [phase, pixModalOpen, recordedVideo]);

  const renderTimeLabel = `${formatTimeSec(recordingElapsedSec, totalSec)} / ${formatTimeSec(totalSec, totalSec)}`;
  const canShareFile = useMemo(() => {
    if (!recordedVideo || typeof navigator === 'undefined') return false;
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
      return false;
    }
    try {
      const testFile = new File(
        [recordedVideo.blob],
        `natal-luz-penedo.${recordedVideo.extension}`,
        { type: recordedVideo.mimeType }
      );
      return navigator.canShare({ files: [testFile] });
    } catch {
      return false;
    }
  }, [recordedVideo]);

  const handleDownload = () => {
    if (!recordedVideo) return;
    const a = document.createElement('a');
    a.href = recordedVideo.url;
    a.download = `natal-luz-penedo-${recordedVideo.aspectRatio === '9:16' ? 'stories' : 'paisagem'}.${recordedVideo.extension}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleShare = async () => {
    if (!recordedVideo || !canShareFile) return;
    try {
      const file = new File(
        [recordedVideo.blob],
        `natal-luz-penedo.${recordedVideo.extension}`,
        { type: recordedVideo.mimeType }
      );
      await navigator.share({
        title: 'Meu Festival Natal Luz de Penedo',
        text: 'Veja o Festival de Natal de Penedo que eu criei! Crie o seu em PenedoTrip.com.br',
        files: [file],
      });
    } catch {
      // User cancelled native share sheet
    }
  };

  if (phase === 'idle') return null;

  // Processing phase: frames done, encoding in progress — show PIX modal while user waits
  if (phase === 'processing') {
    return (
      <div className="absolute inset-0 z-30 bg-[#050d15]/96 flex items-center justify-center p-3 sm:p-5 safe-area-hud">
        <div className="w-full max-w-sm flex flex-col items-center gap-4 animate-hud-enter">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
            <Film className="w-7 h-7 text-amber-300 animate-pulse" />
          </div>
          <div className="text-center">
            <h2 className="font-display text-lg sm:text-xl font-bold text-amber-50">
              Processando seu vídeo…
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 mt-1.5 leading-relaxed">
              Isso pode levar até 1 minuto. Seu desfile está sendo<br className="hidden sm:inline" /> codificado em HD com áudio sincronizado.
            </p>
          </div>
          {/* Indeterminate progress bar */}
          <div className="w-full max-w-xs h-2 bg-stone-800 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-amber-500 via-amber-300 to-amber-500 rounded-full animate-pulse" style={{ width: '60%', animation: 'processingSlide 2s ease-in-out infinite' }} />
          </div>
          <p className="text-[11px] text-stone-400">
            Enquanto isso, que tal apoiar o desenvolvedor? 💝
          </p>
        </div>

        <PixSupportModal
          open={pixModalOpen}
          isRendering={true}
          isVideoReady={false}
          renderProgressPct={75}
          renderStatusLabel="Codificando vídeo em HD…"
          renderTimeLabel="~1 min"
          onClose={() => setPixModalOpen(false)}
        />

        <style>{`
          @keyframes processingSlide {
            0% { transform: translateX(-100%); }
            50% { transform: translateX(50%); }
            100% { transform: translateX(-100%); }
          }
        `}</style>
      </div>
    );
  }

  if (phase === 'preview' && recordedVideo) {
    return (
      <>
        <div className="absolute inset-0 z-30 bg-[#050d15]/96 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto safe-area-hud">
          <div className="w-full max-w-2xl max-h-[94dvh] overflow-y-auto bg-[#0b1c1a] border border-amber-400/30 rounded-2xl p-3.5 sm:p-6 shadow-2xl flex flex-col items-center gap-3 sm:gap-4 animate-hud-enter">
            <div className="w-full flex items-center justify-between gap-2.5 min-w-0">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-xl font-bold text-amber-50 truncate">
                  Seu Vídeo está pronto!
                </h2>
                <p className="text-[11px] sm:text-xs text-stone-300 mt-0.5 truncate">
                  {recordedVideo.aspectRatio === '9:16' ? '9:16 Stories / Reels' : '16:9 Paisagem'} · PenedoTrip.com.br
                </p>
              </div>
              <button
                onClick={onCloseStudio}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white cursor-pointer shrink-0"
                aria-label="Fechar estúdio"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className={`w-full flex items-center justify-center bg-black rounded-xl overflow-hidden border border-white/10 ${
                recordedVideo.aspectRatio === '9:16' ? 'max-h-[50dvh]' : 'max-h-[44dvh]'
              }`}
            >
              <video
                ref={previewVideoRef}
                src={recordedVideo.url}
                controls
                playsInline
                autoPlay={!pixModalOpen}
                muted={false}
                loop
                className="max-h-[48dvh] max-w-full object-contain"
              />
            </div>

            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
              {canShareFile && (
                <button
                  onClick={handleShare}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  Compartilhar no Celular
                </button>
              )}

              <button
                onClick={handleDownload}
                className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-colors cursor-pointer ${
                  canShareFile
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 text-stone-950 sm:col-span-2'
                }`}
              >
                <Download className="w-4 h-4" />
                Baixar Vídeo (.{recordedVideo.extension})
              </button>
            </div>

            <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
              <button
                onClick={onReRecord}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-100 text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Outro Ângulo
              </button>

              <button
                onClick={() => setPixModalOpen(true)}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
                Apoiar (PIX)
              </button>

              <button
                onClick={onCloseStudio}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-xl bg-transparent hover:bg-white/10 text-stone-300 text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                Voltar à Vila
              </button>
            </div>
          </div>
        </div>

        <PixSupportModal
          open={pixModalOpen}
          isRendering={false}
          isVideoReady={true}
          renderProgressPct={100}
          renderStatusLabel="Vídeo pronto!"
          renderTimeLabel={renderTimeLabel}
          onClose={() => setPixModalOpen(false)}
        />
      </>
    );
  }

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-2 sm:p-4 safe-area-hud overflow-hidden">
      {/* Top Studio Bar */}
      <div className="flex items-center justify-between gap-2 w-full max-w-4xl mx-auto min-w-0">
        {phase === 'setup' ? (
          <>
            <div className="pointer-events-auto bg-[#0b1c1a]/95 border border-amber-400/25 rounded-xl px-3 py-1.5 sm:px-3.5 sm:py-2 shadow-xl flex items-center gap-2 min-w-0 overflow-hidden">
              <Film className="w-4 h-4 text-amber-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-amber-50 leading-tight truncate">
                  Estúdio Show ({totalSec}s)
                </div>
                <div className="text-[11px] text-stone-300 hidden sm:block truncate">
                  HD 720p · Desfile {paradeSec}s · Final PenedoTrip {outroSec}s
                </div>
              </div>
            </div>

            <button
              onClick={onCloseStudio}
              className="pointer-events-auto min-h-[38px] sm:min-h-[42px] inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl bg-[#0b1c1a]/95 hover:bg-stone-800 border border-white/15 text-stone-200 text-xs font-semibold cursor-pointer shadow-xl shrink-0"
            >
              <X className="w-4 h-4" />
              Voltar
            </button>
          </>
        ) : (
          <div className="pointer-events-auto w-full bg-[#0b1c1a]/95 border border-rose-500/45 rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5 shadow-xl flex flex-col gap-1.5 overflow-hidden">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
                <span className="text-xs sm:text-sm font-bold text-amber-50 truncate">
                  {recordingSegment === 'parade'
                    ? `Desfile ao Vivo (${paradeSec}s)`
                    : `Final PenedoTrip (${outroSec}s)`}
                </span>
              </div>
              <span className="font-mono-num text-xs sm:text-sm font-bold text-amber-300 shrink-0">
                {formatTimeSec(recordingElapsedSec, totalSec)} / {formatTimeSec(totalSec, totalSec)}
              </span>
            </div>
            <div className="w-full h-1.5 bg-stone-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-all duration-150"
                style={{
                  width: `${Math.min(100, (recordingElapsedSec / totalSec) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Live Outro curtain drawn during final PenedoTrip CTA */}

      {phase === 'recording' && recordingSegment === 'outro' && (
        <div className="mx-auto max-w-xs sm:max-w-sm w-full bg-[#06111c]/96 border border-amber-400/45 rounded-2xl p-4 sm:p-5 shadow-2xl text-center animate-hud-enter flex flex-col items-center gap-2.5">
          <img
            src="/assets/aistudio/LogoPenedoTrip_83fb0862.png"
            alt="Logo PenedoTrip"
            className="h-8 sm:h-10 object-contain"
          />
          <p className="font-display text-sm sm:text-base font-bold text-amber-50">
            Crie o seu próprio Festival de Natal em Penedo
          </p>
          <span className="inline-block px-4 py-1.5 rounded-full bg-amber-500 text-stone-950 font-bold text-xs">
            PenedoTrip.com.br
          </span>
        </div>
      )}

      {/* Bottom Studio Controls — strict overflow-hidden + responsive grids */}
      <div className="pointer-events-auto w-full max-w-4xl mx-auto bg-[#0b1c1a]/95 border border-amber-400/25 rounded-2xl p-2 sm:p-3.5 shadow-2xl flex flex-col gap-1.5 sm:gap-2.5 overflow-hidden">
        {phase === 'setup' ? (
          <>
            {/* Row 1: Aspect Ratio + Duration (inline on mobile!) + Record button on sm+ */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 min-w-0">
              {/* Aspect Ratio Toggle */}
              <div className="flex items-center gap-1 bg-black/35 p-1 rounded-xl shrink-0">
                <button
                  onClick={() => onChangeAspectRatio('9:16')}
                  className={`min-h-[32px] sm:min-h-[36px] inline-flex items-center justify-center gap-1 px-2 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    aspectRatio === '9:16'
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">9:16</span>
                  <span className="hidden sm:inline">9:16 Reels</span>
                </button>
                <button
                  onClick={() => onChangeAspectRatio('16:9')}
                  className={`min-h-[32px] sm:min-h-[36px] inline-flex items-center justify-center gap-1 px-2 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    aspectRatio === '16:9'
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">16:9</span>
                  <span className="hidden sm:inline">16:9 Paisagem</span>
                </button>
              </div>

              {/* Duration Pills */}
              <div className="flex items-center gap-1 shrink-0">
                <Clock className="w-3.5 h-3.5 text-amber-300 hidden sm:inline shrink-0 mr-0.5" />
                {VIDEO_DURATION_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    onClick={() => onChangeDurationSec(sec)}
                    className={`min-h-[32px] sm:min-h-[36px] px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      durationSec === sec
                        ? 'bg-amber-500 text-stone-950'
                        : 'bg-stone-900/90 border border-white/10 text-stone-300 hover:text-white'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>

              {/* Desktop Record CTA */}
              <button
                onClick={onStartRecording}
                className="hidden sm:inline-flex min-h-[40px] items-center justify-center gap-2 px-5 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 active:scale-[0.98] border border-amber-300/45 text-amber-50 text-xs sm:text-sm font-bold shadow-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <Video className="w-4 h-4 text-amber-300" />
                Gravar Vídeo ({totalSec}s)
              </button>
            </div>

            {/* Row 2: Camera Picker — 5 equal buttons on mobile so zero horizontal overflow */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 min-w-0">
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-stone-400 shrink-0 mr-0.5">
                <Camera className="w-3.5 h-3.5 text-amber-300" />
                Câmera:
              </span>
              <div className="grid grid-cols-5 sm:flex sm:flex-wrap items-center gap-1 sm:gap-1.5 w-full min-w-0">
                {CAMERA_MODES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => onChangeCameraMode(m.id)}
                    className={`min-h-[32px] sm:min-h-[34px] px-1 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap truncate ${
                      cameraMode === m.id
                        ? 'bg-amber-500/20 border border-amber-400 text-amber-200 font-semibold'
                        : 'bg-stone-900/90 border border-white/10 text-stone-300 hover:text-white'
                    }`}
                  >
                    <span className="sm:hidden">{m.short}</span>
                    <span className="hidden sm:inline">{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {cameraMode === 'free' && (
              <div className="text-[10px] sm:text-[11px] text-amber-200/85 truncate">
                Arraste a cena 3D para escolher seu próprio enquadramento.
              </div>
            )}

            {/* Mobile Primary Record CTA */}
            <button
              onClick={onStartRecording}
              className="sm:hidden w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-rose-700 active:scale-[0.98] border border-amber-300/45 text-amber-50 text-xs font-bold shadow-lg cursor-pointer whitespace-nowrap"
            >
              <Video className="w-4 h-4 text-amber-300" />
              Gravar Vídeo ({totalSec}s)
            </button>
          </>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 min-w-0">
            {/* Live Camera Switcher during recording — 5 equal buttons on mobile */}
            <div className="grid grid-cols-5 sm:flex sm:flex-wrap items-center gap-1 sm:gap-1.5 w-full sm:w-auto min-w-0">
              {CAMERA_MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => onChangeCameraMode(m.id)}
                  className={`min-h-[34px] sm:min-h-[36px] px-1 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap truncate ${
                    cameraMode === m.id
                      ? 'bg-amber-500 text-stone-950 font-semibold'
                      : 'bg-stone-800 text-stone-200 hover:bg-stone-700'
                  }`}
                >
                  {m.short}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {recordingSegment !== 'outro' && (
                <button
                  onClick={onFinishEarly}
                  className="flex-1 sm:flex-initial min-h-[36px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-[11px] sm:text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Square className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current" />
                  <span className="sm:hidden">Encerrar</span>
                  <span className="hidden sm:inline">Encerrar com Final</span>
                </button>
              )}

              <button
                onClick={onCancelRecording}
                className="min-h-[36px] sm:min-h-[40px] inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-[11px] sm:text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface FestivalVictoryModalProps {
  open: boolean;
  beautyScore: number;
  tourists: number;
  paradesCount: number;
  onOpenVideoStudio: () => void;
  onClose: () => void;
}

export const FestivalVictoryModal: React.FC<FestivalVictoryModalProps> = ({
  open,
  beautyScore,
  tourists,
  paradesCount,
  onOpenVideoStudio,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="absolute inset-0 z-30 bg-[#050d15]/90 flex items-center justify-center p-3 sm:p-4 safe-area-hud">
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[#0b1c1a] border border-amber-400/45 rounded-2xl p-5 sm:p-6 shadow-2xl text-center animate-hud-enter">
        <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-3">
          <Trophy className="w-6 h-6 sm:w-7 sm:h-7 text-amber-300" />
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          Festival Concluído
        </div>

        <h2 className="font-display text-xl sm:text-2xl font-bold text-amber-50 mt-1">
          Grande Natal Luz de Penedo!
        </h2>
        <p className="text-xs sm:text-sm text-stone-300 mt-2 leading-relaxed">
          Todas as metas foram concluídas! Grave o vídeo oficial do seu desfile para compartilhar!
        </p>

        <div className="grid grid-cols-3 gap-2 my-4 bg-black/30 rounded-xl p-3 border border-white/10">
          <div>
            <div className="text-[10px] text-stone-400">Beleza</div>
            <div className="font-mono-num text-sm font-bold text-amber-300">
              {beautyScore.toLocaleString('pt-BR')}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-stone-400">Visitantes</div>
            <div className="font-mono-num text-sm font-bold text-sky-300">
              {tourists.toLocaleString('pt-BR')}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-stone-400">Desfiles</div>
            <div className="font-mono-num text-sm font-bold text-emerald-300">
              {paradesCount}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            onClick={onOpenVideoStudio}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-600 border border-amber-300/45 text-amber-50 font-bold text-sm cursor-pointer"
          >
            <Video className="w-4 h-4 text-amber-300" />
            Abrir Estúdio de Vídeo
          </button>
          <button
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs sm:text-sm font-medium cursor-pointer"
          >
            Continuar Construindo
          </button>
        </div>
      </div>
    </div>
  );
};

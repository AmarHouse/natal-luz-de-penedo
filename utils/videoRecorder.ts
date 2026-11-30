/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { VideoAspectRatio, VideoDurationSec } from '../types';
import type { StudioFrameController } from '../components/IsoMap';

export const VIDEO_DURATION_OPTIONS: VideoDurationSec[] = [15, 30, 45, 60];
export const TARGET_RECORDING_FPS = 30;

export function getVideoSegmentDurations(totalSec: VideoDurationSec, isPortrait = false): {
  introSec: number;
  paradeSec: number;
  outroSec: number;
  totalSec: VideoDurationSec;
} {
  // Portrait videos get a 1.5s cover image intro (social media / WhatsApp thumbnail)
  const introSec = isPortrait ? 1.5 : 0;
  if (totalSec === 15) {
    return { introSec, paradeSec: 12.0 - introSec, outroSec: 3.0, totalSec };
  }
  if (totalSec === 45) {
    return { introSec, paradeSec: 41.0 - introSec, outroSec: 4.0, totalSec };
  }
  if (totalSec === 60) {
    return { introSec, paradeSec: 56.0 - introSec, outroSec: 4.0, totalSec };
  }
  return { introSec, paradeSec: 26.0 - introSec, outroSec: 4.0, totalSec: 30 };
}

export type RecordingSegment = 'intro' | 'parade' | 'outro';

export interface RecordedVideoResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
  aspectRatio: VideoAspectRatio;
  durationSec: number;
}

export interface ParadeRecorderHandle {
  triggerOutroEarly: () => void;
  cancel: () => void;
}

interface CreateParadeRecorderParams {
  webglCanvas: HTMLCanvasElement;
  frameController: StudioFrameController | null;
  aspectRatio: VideoAspectRatio;
  durationSec: VideoDurationSec;
  festivalTitle: string;
  beautyScore: number;
  audioStream: MediaStream | null;
  renderAudioBuffer?: (paradeSec: number, totalSec: number) => Promise<AudioBuffer | null>;
  onSegmentChange: (segment: RecordingSegment) => void;
  onElapsedChange: (elapsedSec: number) => void;
  onRecordingStart?: () => void;
  onComplete: (result: RecordedVideoResult) => void;
  onError: (message: string) => void;
}

interface SnowParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  gold: boolean;
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const waitAnimationFrames = (count = 2) =>
  new Promise<void>((resolve) => {
    const step = (left: number) => {
      if (left <= 0) {
        resolve();
      } else {
        requestAnimationFrame(() => step(left - 1));
      }
    };
    step(count);
  });

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverSource(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  targetW: number,
  targetH: number,
  zoom = 1
) {
  const srcW =
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const srcH =
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  if (!srcW || !srcH) return;

  const srcAspect = srcW / srcH;
  const dstAspect = targetW / targetH;

  let drawW: number;
  let drawH: number;
  if (srcAspect > dstAspect) {
    drawH = targetH * zoom;
    drawW = drawH * srcAspect;
  } else {
    drawW = targetW * zoom;
    drawH = drawW / srcAspect;
  }

  const dx = (targetW - drawW) / 2;
  const dy = (targetH - drawH) / 2;
  ctx.drawImage(source, dx, dy, drawW, drawH);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

async function pickWebCodecsVideoConfig(
  width: number,
  height: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }
  const codecs = [
    'avc1.4d001f',
    'avc1.42001f',
    'avc1.64001f',
    'avc1.4d002a',
    'avc1.42002a',
  ];
  const hwModes: HardwareAcceleration[] = ['prefer-hardware', 'no-preference'];

  for (const hardwareAcceleration of hwModes) {
    for (const codec of codecs) {
      const cfg: VideoEncoderConfig = {
        codec,
        width,
        height,
        bitrate: 3_600_000,
        framerate: TARGET_RECORDING_FPS,
        hardwareAcceleration,
        avc: { format: 'avc' },
      };
      try {
        const res = await VideoEncoder.isConfigSupported(cfg);
        if (res.supported && res.config) {
          return res.config;
        }
      } catch {
        // Try next codec/mode
      }
    }
  }
  return null;
}

async function pickWebCodecsAudioConfig(): Promise<{
  config: AudioEncoderConfig;
  muxerCodec: 'aac' | 'opus';
} | null> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') {
    return null;
  }
  const candidates: { config: AudioEncoderConfig; muxerCodec: 'aac' | 'opus' }[] = [
    {
      config: {
        codec: 'mp4a.40.2',
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 128_000,
      },
      muxerCodec: 'aac',
    },
    {
      config: {
        codec: 'opus',
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 128_000,
      },
      muxerCodec: 'opus',
    },
  ];
  for (const item of candidates) {
    try {
      const res = await AudioEncoder.isConfigSupported(item.config);
      if (res.supported && res.config) {
        return { config: res.config, muxerCodec: item.muxerCodec };
      }
    } catch {
      // Try next audio codec
    }
  }
  return null;
}

function pickSupportedMediaRecorderMime(hasAudio: boolean): {
  mimeType: string;
  extension: 'mp4' | 'webm';
} {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', extension: 'webm' };
  }
  const candidates: { mime: string; ext: 'mp4' | 'webm' }[] = hasAudio
    ? [
        { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
        { mime: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
        { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
        { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mime: 'video/webm', ext: 'webm' },
      ]
    : [
        { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
        { mime: 'video/webm;codecs=vp8', ext: 'webm' },
        { mime: 'video/webm', ext: 'webm' },
      ];

  for (const item of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(item.mime)) {
        return { mimeType: item.mime, extension: item.ext };
      }
    } catch {
      // Continue trying fallback codecs
    }
  }
  return { mimeType: '', extension: 'webm' };
}

export function createParadeVideoRecorder({
  webglCanvas,
  frameController,
  aspectRatio,
  durationSec,
  festivalTitle: _festivalTitle,
  beautyScore: _beautyScore,
  audioStream,
  renderAudioBuffer,
  onSegmentChange,
  onElapsedChange,
  onRecordingStart,
  onComplete,
  onError,
}: CreateParadeRecorderParams): ParadeRecorderHandle {
  const isPortrait = aspectRatio === '9:16';
  const { introSec, paradeSec, outroSec, totalSec } = getVideoSegmentDurations(durationSec, isPortrait);
  const width = isPortrait ? 720 : 1280;
  const height = isPortrait ? 1280 : 720;
  const uiScale = width / (isPortrait ? 720 : 1280);

  const compositor = document.createElement('canvas');
  compositor.width = width;
  compositor.height = height;
  const ctx = compositor.getContext('2d', { alpha: false });

  if (!ctx) {
    onError('Não foi possível inicializar o compositor de vídeo neste dispositivo.');
    return { triggerOutroEarly: () => {}, cancel: () => {} };
  }

  // Pre-bake parade HUD watermark + top gradient scrim once (zero per-frame text/gradient overhead)
  const watermarkCanvas = document.createElement('canvas');
  watermarkCanvas.width = width;
  watermarkCanvas.height = height;
  const wCtx = watermarkCanvas.getContext('2d');
  if (wCtx) {
    const topMargin = (isPortrait ? 64 : 34) * uiScale;
    const sideMargin = (isPortrait ? 36 : 44) * uiScale;
    const topGrad = wCtx.createLinearGradient(0, 0, 0, topMargin + 70 * uiScale);
    topGrad.addColorStop(0, 'rgba(6, 15, 25, 0.52)');
    topGrad.addColorStop(1, 'rgba(6, 15, 25, 0)');
    wCtx.fillStyle = topGrad;
    wCtx.fillRect(0, 0, width, topMargin + 70 * uiScale);

    wCtx.font = `700 ${Math.round((isPortrait ? 24 : 22) * uiScale)}px "Fraunces", Georgia, serif`;
    wCtx.fillStyle = 'rgba(255, 251, 235, 0.92)';
    wCtx.textAlign = 'left';
    wCtx.shadowColor = 'rgba(0,0,0,0.6)';
    wCtx.shadowBlur = 8 * uiScale;
    wCtx.fillText('Natal Luz de Penedo', sideMargin, topMargin + 12 * uiScale);

    wCtx.font = `600 ${Math.round((isPortrait ? 18 : 16) * uiScale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    wCtx.fillStyle = 'rgba(253, 224, 71, 0.9)';
    wCtx.textAlign = 'right';
    wCtx.fillText('PenedoTrip.com.br', width - sideMargin, height - (isPortrait ? 78 : 34) * uiScale);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'low';

  let cancelled = false;
  let earlyOutroRequested = false;
  let activeMediaRecorder: MediaRecorder | null = null;
  let activeFallbackStream: MediaStream | null = null;

  const snowParticles: SnowParticle[] = Array.from({ length: 56 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: (1.5 + Math.random() * 3.2) * uiScale,
    vy: (28 + Math.random() * 55) * uiScale,
    vx: (-10 + Math.random() * 20) * uiScale,
    alpha: 0.35 + Math.random() * 0.55,
    gold: Math.random() > 0.72,
  }));

  const drawIntroFrame = (localSec: number, coverImg: HTMLImageElement | null) => {
    if (coverImg && coverImg.naturalWidth > 0) {
      // Draw cover image filling entire frame (9:16 portrait)
      drawCoverSource(ctx, coverImg, width, height, 1);
    } else {
      // Fallback: dark background with title
      ctx.fillStyle = '#050d17';
      ctx.fillRect(0, 0, width, height);
      ctx.font = `700 ${Math.round(32 * uiScale)}px "Fraunces", Georgia, serif`;
      ctx.fillStyle = '#fffbeb';
      ctx.textAlign = 'center';
      ctx.fillText('Natal Luz de Penedo', width / 2, height / 2);
    }
    // Fade out in the last 0.3s of intro
    if (localSec > introSec - 0.3) {
      const fade = (localSec - (introSec - 0.3)) / 0.3;
      ctx.fillStyle = `rgba(7, 18, 30, ${fade * 0.6})`;
      ctx.fillRect(0, 0, width, height);
    }
  };

  const drawParadeFrame = (localSec: number) => {
    drawCoverSource(ctx, webglCanvas, width, height, 1);
    ctx.drawImage(watermarkCanvas, 0, 0);

    if (localSec < 0.25) {
      const fade = 1 - localSec / 0.25;
      ctx.fillStyle = `rgba(7, 18, 30, ${fade * 0.55})`;
      ctx.fillRect(0, 0, width, height);
    }
  };

  const drawOutroFrame = (localSec: number, dtSec: number, logoImg: HTMLImageElement | null) => {
    const progress = Math.min(1, localSec / outroSec);
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#050d17');
    bg.addColorStop(0.55, '#0b1e2d');
    bg.addColorStop(1, '#1a1019');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const glow = ctx.createRadialGradient(
      width / 2,
      height * 0.4,
      10,
      width / 2,
      height * 0.4,
      Math.max(width, height) * 0.52
    );
    glow.addColorStop(0, 'rgba(245, 158, 11, 0.16)');
    glow.addColorStop(0.5, 'rgba(185, 28, 28, 0.08)');
    glow.addColorStop(1, 'rgba(5, 13, 23, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    for (const p of snowParticles) {
      p.y += p.vy * dtSec;
      p.x += p.vx * dtSec;
      if (p.y > height + 10) {
        p.y = -10;
        p.x = Math.random() * width;
      }
      if (p.x < -10) p.x = width + 10;
      if (p.x > width + 10) p.x = -10;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.gold
        ? `rgba(253, 224, 71, ${p.alpha * 0.75})`
        : `rgba(241, 245, 249, ${p.alpha})`;
      ctx.fill();
    }

    const reveal = Math.min(1, localSec * 2.2);
    const scale = 0.92 + 0.08 * Math.min(1, progress * 3);

    ctx.save();
    ctx.globalAlpha = reveal;
    ctx.textAlign = 'center';

    const logoCenterY = isPortrait ? height * 0.37 : height * 0.33;
    if (logoImg && logoImg.naturalWidth > 0) {
      const targetLogoW = (isPortrait ? width * 0.68 : width * 0.42) * scale;
      const targetLogoH =
        targetLogoW * (logoImg.naturalHeight / logoImg.naturalWidth);
      ctx.shadowColor = 'rgba(251, 191, 36, 0.32)';
      ctx.shadowBlur = 24 * uiScale;
      ctx.drawImage(
        logoImg,
        (width - targetLogoW) / 2,
        logoCenterY - targetLogoH / 2,
        targetLogoW,
        targetLogoH
      );
      ctx.shadowBlur = 0;
    } else {
      ctx.font = `800 ${Math.round((isPortrait ? 52 : 56) * uiScale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PenedoTrip', width / 2, logoCenterY);
    }

    const ctaSize = Math.round((isPortrait ? 38 : 36) * uiScale);
    ctx.font = `700 ${ctaSize}px "Fraunces", Georgia, serif`;
    ctx.fillStyle = '#fffbeb';
    const ctaLines = wrapTextLines(
      ctx,
      'Crie o seu próprio Festival de Natal em Penedo',
      width - (isPortrait ? 96 : 240) * uiScale
    );
    const ctaStartY = logoCenterY + (isPortrait ? 125 : 105) * uiScale;
    ctaLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, ctaStartY + idx * (ctaSize * 1.2));
    });

    const urlText = 'PenedoTrip.com.br';
    ctx.font = `700 ${Math.round((isPortrait ? 28 : 26) * uiScale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const btnW = ctx.measureText(urlText).width + 72 * uiScale;
    const btnH = (isPortrait ? 60 : 54) * uiScale;
    const btnX = (width - btnW) / 2;
    const btnY = ctaStartY + ctaLines.length * (ctaSize * 1.2) + 24 * uiScale;

    drawRoundedPill(ctx, btnX, btnY, btnW, btnH, btnH / 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.lineWidth = 2 * uiScale;
    ctx.strokeStyle = '#fef3c7';
    ctx.stroke();

    ctx.fillStyle = '#1c1917';
    ctx.fillText(urlText, width / 2, btnY + btnH * 0.64);

    ctx.font = `500 ${Math.round((isPortrait ? 19 : 17) * uiScale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
    ctx.fillText(
      'Colônia Finlandesa · Serra da Mantiqueira, RJ',
      width / 2,
      height - (isPortrait ? 110 : 54) * uiScale
    );
    ctx.restore();

    if (localSec < 0.4) {
      const fade = 1 - localSec / 0.4;
      ctx.fillStyle = `rgba(7, 18, 30, ${fade * 0.75})`;
      ctx.fillRect(0, 0, width, height);
    }
  };

  // Primary locked-30fps WebCodecs MP4 encoder (guarantees zero dropped frames & exact CFR timestamps)
  const runWebCodecsMp4 = async (
    videoConfig: VideoEncoderConfig,
    logoImg: HTMLImageElement | null,
    coverImg: HTMLImageElement | null
  ) => {
    const audioSupport = renderAudioBuffer ? await pickWebCodecsAudioConfig() : null;
    if (cancelled) return;

    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: {
        codec: 'avc',
        width,
        height,
        frameRate: TARGET_RECORDING_FPS,
      },
      audio: audioSupport
        ? {
            codec: audioSupport.muxerCodec,
            numberOfChannels: 2,
            sampleRate: 48000,
          }
        : undefined,
      fastStart: 'in-memory',
      firstTimestampBehavior: 'strict',
    });

    let encoderFatalError: string | null = null;
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        muxer.addVideoChunk(chunk, meta);
      },
      error: () => {
        encoderFatalError = 'Falha no codificador de vídeo H.264 do navegador.';
      },
    });
    videoEncoder.configure(videoConfig);

    let audioEncoder: AudioEncoder | null = null;
    if (audioSupport) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => {
          muxer.addAudioChunk(chunk, meta);
        },
        error: () => {
          // Keep video usable even if optional audio chunk fails
        },
      });
      audioEncoder.configure(audioSupport.config);
    }

    try {
      // Wait for React state (`paradeActive = true`, `studioPhase = 'recording'`) to commit before locking frameloop
      await waitAnimationFrames(2);
      if (cancelled) return;

      frameController?.setManualMode(true);
      const hasIntro = isPortrait && introSec > 0;
      onSegmentChange(hasIntro ? 'intro' : 'parade');
      onRecordingStart?.();

      const introFramesTarget = Math.round(introSec * TARGET_RECORDING_FPS);
      const paradeFramesTarget = Math.round(paradeSec * TARGET_RECORDING_FPS);
      const outroFramesTarget = Math.round(outroSec * TARGET_RECORDING_FPS);
      let totalFramesTarget = introFramesTarget + paradeFramesTarget + outroFramesTarget;
      let paradeStartFrame = introFramesTarget;
      let outroStartFrame = introFramesTarget + paradeFramesTarget;
      let inOutro = false;
      let frameIndex = 0;

      const wallStartMs = performance.now();

      while (!cancelled && !encoderFatalError && frameIndex < totalFramesTarget) {
        while (videoEncoder.encodeQueueSize >= 4 && !cancelled && !encoderFatalError) {
          await sleep(4);
        }
        if (cancelled || encoderFatalError) break;

        // Transition from intro to parade
        if (hasIntro && frameIndex === paradeStartFrame) {
          onSegmentChange('parade');
        }

        if (!inOutro && (earlyOutroRequested || frameIndex >= outroStartFrame)) {
          inOutro = true;
          outroStartFrame = frameIndex;
          if (earlyOutroRequested) {
            totalFramesTarget = frameIndex + outroFramesTarget;
          }
          onSegmentChange('outro');
        }

        const simTimeSec = frameIndex / TARGET_RECORDING_FPS;

        if (hasIntro && frameIndex < paradeStartFrame) {
          // Intro: draw cover image
          drawIntroFrame(simTimeSec, coverImg);
        } else if (!inOutro) {
          // Parade: advance 3D scene
          const paradeLocalSec = (frameIndex - paradeStartFrame) / TARGET_RECORDING_FPS;
          frameController?.advanceFrame(paradeLocalSec);
          drawParadeFrame(paradeLocalSec);
        } else {
          // Outro
          const outroLocalSec = (frameIndex - outroStartFrame) / TARGET_RECORDING_FPS;
          drawOutroFrame(outroLocalSec, 1 / TARGET_RECORDING_FPS, logoImg);
        }

        if (frameIndex % 4 === 0 || frameIndex === totalFramesTarget - 1) {
          onElapsedChange(Math.min(totalSec, simTimeSec));
        }

        const tsUs = Math.round((frameIndex * 1_000_000) / TARGET_RECORDING_FPS);
        const nextTsUs = Math.round(((frameIndex + 1) * 1_000_000) / TARGET_RECORDING_FPS);
        const videoFrame = new VideoFrame(compositor, {
          timestamp: tsUs,
          duration: Math.max(1, nextTsUs - tsUs),
        });
        videoEncoder.encode(videoFrame, {
          keyFrame: frameIndex % (TARGET_RECORDING_FPS * 2) === 0,
        });
        videoFrame.close();

        frameIndex++;

        const targetWallMs = wallStartMs + (frameIndex * 1000) / TARGET_RECORDING_FPS;
        const remainingMs = targetWallMs - performance.now();
        if (remainingMs > 1.5) {
          await sleep(remainingMs);
        } else if (frameIndex % 3 === 0) {
          await sleep(0);
        }
      }

      frameController?.setManualMode(false);

      if (cancelled) {
        try {
          if (videoEncoder.state !== 'closed') videoEncoder.close();
          if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
        } catch {
          // Ignore close errors
        }
        return;
      }

      if (encoderFatalError) {
        throw new Error(encoderFatalError);
      }

      onElapsedChange(totalSec);

      // Encode sample-accurate stereo soundtrack matching exact exported video frame count
      if (audioEncoder && renderAudioBuffer) {
        const finalParadeSec = outroStartFrame / TARGET_RECORDING_FPS;
        const finalTotalSec = frameIndex / TARGET_RECORDING_FPS;
        let audioBuffer = await renderAudioBuffer(finalParadeSec, finalTotalSec);

        const sampleRate = 48000;
        const totalSamples = audioBuffer
          ? audioBuffer.length
          : Math.max(1024, Math.round(finalTotalSec * sampleRate));
        const ch0 = audioBuffer ? audioBuffer.getChannelData(0) : new Float32Array(totalSamples);
        const ch1 = audioBuffer
          ? audioBuffer.numberOfChannels > 1
            ? audioBuffer.getChannelData(1)
            : ch0
          : new Float32Array(totalSamples);

        const chunkSize = 1024;
        const planar = new Float32Array(chunkSize * 2);
        for (let offset = 0; offset < totalSamples && !cancelled; offset += chunkSize) {
          const frames = Math.min(chunkSize, totalSamples - offset);
          const sliceBuf = frames === chunkSize ? planar : new Float32Array(frames * 2);
          sliceBuf.set(ch0.subarray(offset, offset + frames), 0);
          sliceBuf.set(ch1.subarray(offset, offset + frames), frames);

          const audioData = new AudioData({
            format: 'f32-planar',
            sampleRate,
            numberOfFrames: frames,
            numberOfChannels: 2,
            timestamp: Math.round((offset / sampleRate) * 1_000_000),
            data: sliceBuf,
          });
          audioEncoder.encode(audioData);
          audioData.close();
        }
        audioBuffer = null;
        await audioEncoder.flush();
        if (audioEncoder.state !== 'closed') audioEncoder.close();
      }

      await videoEncoder.flush();
      if (videoEncoder.state !== 'closed') videoEncoder.close();

      if (cancelled) return;

      muxer.finalize();
      const mimeType = 'video/mp4';
      const blob = new Blob([target.buffer], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const exactDurationSec = Math.max(1, Math.round(frameIndex / TARGET_RECORDING_FPS));

      onComplete({
        blob,
        url,
        mimeType,
        extension: 'mp4',
        aspectRatio,
        durationSec: exactDurationSec,
      });
    } catch (err) {
      frameController?.setManualMode(false);
      try {
        if (videoEncoder.state !== 'closed') videoEncoder.close();
        if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
      } catch {
        // Ignore cleanup errors
      }
      if (!cancelled) {
        onError(
          err instanceof Error && err.message
            ? err.message
            : 'Ocorreu uma falha durante a geração do vídeo.'
        );
      }
    }
  };

  // Fallback path only for browsers lacking WebCodecs H.264 support
  const runMediaRecorderFallback = async (logoImg: HTMLImageElement | null, coverImg: HTMLImageElement | null) => {
    if (typeof MediaRecorder === 'undefined' || typeof compositor.captureStream !== 'function') {
      onError('Seu navegador não suporta gravação de vídeo direta (WebCodecs/MediaRecorder).');
      return;
    }

    await waitAnimationFrames(2);
    if (cancelled) return;

    const liveAudioTracks = audioStream
      ? audioStream.getAudioTracks().filter((t) => t.readyState === 'live')
      : [];
    const { mimeType, extension } = pickSupportedMediaRecorderMime(liveAudioTracks.length > 0);
    const stream = compositor.captureStream(0);
    activeFallbackStream = stream;
    const videoTrack = stream.getVideoTracks()[0] as MediaStreamTrack & {
      requestFrame?: () => void;
    };

    const combinedStream = new MediaStream([...stream.getVideoTracks(), ...liveAudioTracks]);
    const chunks: BlobPart[] = [];

    try {
      activeMediaRecorder = mimeType
        ? new MediaRecorder(combinedStream, {
            mimeType,
            videoBitsPerSecond: 3_600_000,
            audioBitsPerSecond: 128_000,
          })
        : new MediaRecorder(combinedStream);
    } catch {
      try {
        activeMediaRecorder = new MediaRecorder(combinedStream);
      } catch {
        onError('Não foi possível iniciar o gravador de vídeo neste navegador.');
        return;
      }
    }

    const recorder = activeMediaRecorder;
    const actualMime = recorder.mimeType || mimeType || 'video/webm';
    const actualExt: 'mp4' | 'webm' = actualMime.includes('mp4') ? 'mp4' : extension;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const stoppedPromise = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    recorder.onerror = () => {
      if (!cancelled) onError('Ocorreu uma falha durante a gravação do vídeo.');
    };

    frameController?.setManualMode(true);
    const hasIntro = isPortrait && introSec > 0;
    if (hasIntro) {
      drawIntroFrame(0, coverImg);
    } else {
      frameController?.advanceFrame(0);
      drawParadeFrame(0);
    }
    videoTrack?.requestFrame?.();

    onSegmentChange(hasIntro ? 'intro' : 'parade');
    recorder.start(250);
    onRecordingStart?.();

    const introFramesTarget = Math.round(introSec * TARGET_RECORDING_FPS);
    const paradeFramesTarget = Math.round(paradeSec * TARGET_RECORDING_FPS);
    const outroFramesTarget = Math.round(outroSec * TARGET_RECORDING_FPS);
    let totalFramesTarget = introFramesTarget + paradeFramesTarget + outroFramesTarget;
    let paradeStartFrame = introFramesTarget;
    let outroStartFrame = introFramesTarget + paradeFramesTarget;
    let inOutro = false;
    let frameIndex = 1;
    const wallStartMs = performance.now();

    while (!cancelled && frameIndex < totalFramesTarget) {
      // Transition from intro to parade
      if (hasIntro && frameIndex === paradeStartFrame) {
        onSegmentChange('parade');
      }

      if (!inOutro && (earlyOutroRequested || frameIndex >= outroStartFrame)) {
        inOutro = true;
        outroStartFrame = frameIndex;
        if (earlyOutroRequested) totalFramesTarget = frameIndex + outroFramesTarget;
        onSegmentChange('outro');
      }

      const simTimeSec = frameIndex / TARGET_RECORDING_FPS;
      if (hasIntro && frameIndex < paradeStartFrame) {
        drawIntroFrame(simTimeSec, coverImg);
      } else if (!inOutro) {
        const paradeLocalSec = (frameIndex - paradeStartFrame) / TARGET_RECORDING_FPS;
        frameController?.advanceFrame(paradeLocalSec);
        drawParadeFrame(paradeLocalSec);
      } else {
        drawOutroFrame((frameIndex - outroStartFrame) / TARGET_RECORDING_FPS, 1 / TARGET_RECORDING_FPS, logoImg);
      }
      videoTrack?.requestFrame?.();

      if (frameIndex % 4 === 0 || frameIndex === totalFramesTarget - 1) {
        onElapsedChange(Math.min(totalSec, simTimeSec));
      }

      frameIndex++;
      const waitMs = wallStartMs + (frameIndex * 1000) / TARGET_RECORDING_FPS - performance.now();
      if (waitMs > 1.5) await sleep(waitMs);
      else if (frameIndex % 3 === 0) await sleep(0);
    }

    frameController?.setManualMode(false);
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    await stoppedPromise;
    stream.getTracks().forEach((t) => t.stop());
    activeFallbackStream = null;

    if (cancelled) return;

    const blob = new Blob(chunks, { type: actualMime });
    const url = URL.createObjectURL(blob);
    onComplete({
      blob,
      url,
      mimeType: actualMime,
      extension: actualExt,
      aspectRatio,
      durationSec: Math.max(1, Math.round(frameIndex / TARGET_RECORDING_FPS)),
    });
  };

  const boot = async () => {
    const [logoImg, coverImg, webCodecsVideoCfg] = await Promise.all([
      loadImageSafe('/assets/aistudio/LogoPenedoTrip_83fb0862.png'),
      isPortrait ? loadImageSafe('/assets/1st-frame.webp') : Promise.resolve(null),
      pickWebCodecsVideoConfig(width, height),
    ]);
    if (cancelled) return;

    if (webCodecsVideoCfg) {
      await runWebCodecsMp4(webCodecsVideoCfg, logoImg, coverImg);
    } else {
      await runMediaRecorderFallback(logoImg, coverImg);
    }
  };

  void boot();

  return {
    triggerOutroEarly: () => {
      earlyOutroRequested = true;
    },
    cancel: () => {
      cancelled = true;
      frameController?.setManualMode(false);
      if (activeMediaRecorder && activeMediaRecorder.state !== 'inactive') {
        try {
          activeMediaRecorder.stop();
        } catch {
          // Ignore stop errors
        }
      }
      activeFallbackStream?.getTracks().forEach((t) => t.stop());
      activeFallbackStream = null;
    },
  };
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Film, Heart, QrCode, X } from 'lucide-react';
import { buildPixPayload, PIX_PRESET_VALUES } from '../utils/pixPayload';

interface PixSupportModalProps {
  open: boolean;
  isRendering: boolean;
  isVideoReady: boolean;
  renderProgressPct: number;
  renderStatusLabel: string;
  renderTimeLabel: string;
  onClose: () => void;
}

export const PixSupportModal: React.FC<PixSupportModalProps> = ({
  open,
  isRendering,
  isVideoReady,
  renderProgressPct,
  renderStatusLabel,
  renderTimeLabel,
  onClose,
}) => {
  const [selectedPreset, setSelectedPreset] = useState<number | null>(null);
  const [customValue, setCustomValue] = useState('');
  const [message, setMessage] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const copyTimeoutRef = useRef<number | null>(null);

  const amount = useMemo(() => {
    const parsed = Number(customValue.replace(',', '.'));
    if (customValue.trim() && Number.isFinite(parsed) && parsed >= 1) {
      return parsed;
    }
    return selectedPreset ?? undefined;
  }, [customValue, selectedPreset]);

  const pixPayload = useMemo(
    () =>
      buildPixPayload({
        amount,
        message: message.trim() || undefined,
      }),
    [amount, message]
  );

  useEffect(() => {
    if (!open) return;
    let active = true;
    QRCode.toDataURL(pixPayload, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 240,
      color: {
        dark: '#091514',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [open, pixPayload]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        window.clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    let success = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(pixPayload);
        success = true;
      } catch {
        success = false;
      }
    }
    if (!success) {
      try {
        const area = document.createElement('textarea');
        area.value = pixPayload;
        area.setAttribute('readonly', 'readonly');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        success = document.execCommand('copy');
        document.body.removeChild(area);
      } catch {
        success = false;
      }
    }
    if (success) {
      setCopied(true);
      if (copyTimeoutRef.current) window.clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = window.setTimeout(() => setCopied(false), 2600);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 bg-[#040a10]/78 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 safe-area-hud pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pix-support-title"
        className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[#0b1c1a] border border-amber-400/35 rounded-2xl p-4 sm:p-5 shadow-2xl text-stone-100 animate-hud-enter"
      >
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label="Fechar apoio via PIX"
          className="absolute top-2.5 right-2.5 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl bg-stone-800/90 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Live video rendering progress banner */}
        {(isRendering || isVideoReady) && (
          <div className="mb-3 pr-10 rounded-xl bg-black/35 border border-white/10 px-3 py-2">
            <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200 truncate">
                <Film className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                {isVideoReady ? 'Apresentação concluída · Vídeo pronto!' : renderStatusLabel}
              </span>
              <span className="font-mono-num text-amber-300 font-bold shrink-0">
                {isVideoReady ? '100%' : renderTimeLabel}
              </span>
            </div>
            <div className="w-full h-1.5 bg-stone-800 rounded-full overflow-hidden mt-1.5">
              <div
                className={`h-full transition-all duration-150 ${
                  isVideoReady ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
                style={{ width: `${isVideoReady ? 100 : Math.min(100, renderProgressPct)}%` }}
              />
            </div>
          </div>
        )}

        <div className="text-center pr-6 sm:pr-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 tracking-wide">
            <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
            <span>Apoio opcional ao desenvolvedor</span>
          </div>
          <h3
            id="pix-support-title"
            className="font-display text-lg sm:text-xl font-bold text-amber-50 mt-0.5"
            style={{ textWrap: 'balance' }}
          >
            Incentive novos jogos em Penedo
          </h3>
          <p className="text-xs sm:text-[13px] text-stone-300 mt-1.5 leading-relaxed">
            {isVideoReady
              ? 'Seu vídeo já está pronto para entrega! Que tal incentivar o desenvolvedor com qualquer valor no PIX para manter este jogo no ar e criar mais jogos?'
              : isRendering
              ? 'Enquanto seu vídeo está renderizando em HD, que tal apoiar com qualquer valor no PIX para manter este jogo no ar e criar novos projetos?'
              : 'Este jogo é 100% gratuito e independente. Um PIX de qualquer valor ajuda a cobrir hospedagem, manutenção e novos jogos.'}
          </p>
        </div>

        {/* Preset values */}
        <div className="mt-3.5">
          <div className="text-[11px] font-medium text-stone-300 mb-1.5">
            Escolha um valor (opcional)
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {PIX_PRESET_VALUES.map((val) => {
              const isActive = selectedPreset === val && !customValue.trim();
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setSelectedPreset(isActive ? null : val);
                    setCustomValue('');
                  }}
                  className={`min-h-[38px] rounded-xl font-mono-num text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-amber-500 border-amber-400 text-stone-950'
                      : 'bg-amber-500/10 border-amber-400/25 text-amber-200 hover:bg-amber-500/20'
                  }`}
                >
                  R$ {val}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom amount + optional message */}
        <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-2 mt-2.5">
          <div>
            <label htmlFor="pix-custom-amount" className="block text-[11px] text-stone-300 mb-1">
              Outro valor
            </label>
            <div className="flex items-center bg-black/45 border border-amber-400/25 rounded-xl px-2.5 min-h-[40px] focus-within:border-amber-400">
              <span className="font-mono-num text-xs text-amber-300 mr-1.5">R$</span>
              <input
                id="pix-custom-amount"
                type="number"
                inputMode="decimal"
                min="1"
                step="0.01"
                value={customValue}
                onChange={(e) => {
                  setCustomValue(e.target.value);
                  if (e.target.value.trim()) setSelectedPreset(null);
                }}
                placeholder="livre"
                className="w-full bg-transparent text-xs font-mono-num text-stone-100 placeholder:text-stone-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pix-payer-msg" className="block text-[11px] text-stone-300 mb-1">
              Mensagem (opcional)
            </label>
            <input
              id="pix-payer-msg"
              type="text"
              maxLength={72}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Adorei o Natal de Penedo!"
              className="w-full bg-black/45 border border-amber-400/25 rounded-xl px-3 min-h-[40px] text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        {/* QR Code + Hint */}
        <div className="mt-3 flex flex-col sm:flex-row items-center gap-3 rounded-xl bg-black/35 border border-white/10 p-3">
          <div className="w-28 h-28 sm:w-32 sm:h-32 shrink-0 rounded-xl bg-white p-1.5 flex items-center justify-center overflow-hidden shadow">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="QR Code PIX para apoiar o desenvolvedor"
                className="w-full h-full object-contain"
              />
            ) : (
              <QrCode className="w-10 h-10 text-stone-400" />
            )}
          </div>
          <div className="text-center sm:text-left text-xs text-stone-300 leading-relaxed min-w-0">
            <div className="font-semibold text-amber-100">
              {amount ? `Valor selecionado: R$ ${amount.toFixed(2).replace('.', ',')}` : 'Valor livre no app do banco'}
            </div>
            <p className="mt-1 text-[11px] text-stone-300">
              Abra o app do seu banco, escolha <strong>PIX</strong> e aponte a câmera — ou toque abaixo em <strong>Copiar código Pix</strong>.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm transition-colors cursor-pointer ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-stone-950'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" />
                Código Pix copiado!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copiar código Pix
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className={`w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              isVideoReady
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-stone-800 hover:bg-stone-700 text-stone-200'
            }`}
          >
            {isVideoReady ? 'Ver e baixar meu vídeo →' : 'Agora não, acompanhar desfile'}
          </button>
        </div>

        <p className="mt-2.5 text-center text-[11px] text-stone-400">
          Opcional · Sem cadastro · Pagamento direto no app do seu banco
        </p>
      </div>
    </div>
  );
};

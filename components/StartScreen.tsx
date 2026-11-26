/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState } from 'react';
import { Sparkles, Snowflake, Sun, Play, RotateCcw } from 'lucide-react';

interface StartScreenProps {
  hasSavedGame: boolean;
  onStartNew: () => void;
  onContinue: () => void;
}

const COVER_IMAGE_URL =
  'https://i.ibb.co/GvxDBGsQ/Capa-Natal-Luz-Festival-de-Natal-em-Penedo.webp';

const StartScreen: React.FC<StartScreenProps> = ({
  hasSavedGame,
  onStartNew,
  onContinue,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-between p-3 sm:p-4 md:p-8 bg-black/55 overflow-y-auto overscroll-contain safe-area-hud">
      <div className="my-auto w-full max-w-4xl rounded-2xl bg-[#0c1f1c]/95 border border-amber-400/25 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-[1.08fr_1fr] items-stretch text-stone-100 animate-hud-enter">
        {/* Capa do Jogo */}
        <div className="relative aspect-[16/10] sm:aspect-[16/9] md:aspect-auto md:min-h-[480px] bg-gradient-to-br from-[#132f29] via-[#0d1f1c] to-[#1f1624] overflow-hidden">
          {!imgError ? (
            <img
              src={COVER_IMAGE_URL}
              alt="Capa do festival Natal Luz de Penedo na Serra da Mantiqueira"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 sm:p-8 text-center bg-gradient-to-br from-emerald-950 via-[#0c1f1c] to-rose-950">
              <Sparkles className="w-10 h-10 text-amber-300 mb-3" />
              <div className="font-display text-2xl font-bold text-amber-50">
                Natal Luz de Penedo
              </div>
              <div className="text-xs text-amber-200/80 mt-1">
                Serra da Mantiqueira · RJ
              </div>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-[#0c1f1c]/35" />
        </div>

        {/* Conteúdo de Abertura */}
        <div className="p-4 sm:p-6 md:p-8 flex flex-col justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-medium text-amber-300/90 tracking-wide mb-1.5 sm:mb-2">
              Serra da Mantiqueira · Colônia Finlandesa de Penedo, RJ
            </div>

            <h1
              className="font-display text-2xl sm:text-3xl md:text-4xl font-bold text-amber-50 leading-tight mb-2"
              style={{ textWrap: 'balance' }}
            >
              Natal Luz de Penedo
            </h1>

            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed mb-4 sm:mb-5">
              Construa à luz do dia na Mata Atlântica e transforme Penedo em um espetáculo noturno no Desfile do Papai Noel.
            </p>

            <div className="space-y-2 sm:space-y-2.5 mb-5 sm:mb-6 border-t border-b border-white/10 py-3 sm:py-4 text-xs md:text-sm text-stone-200">
              <div className="flex items-start gap-2.5 sm:gap-3">
                <Sun className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                <span>
                  Planeje de dia: erga casinhas coloridas de Porvoo, chocolaterias e túneis de luz contínuos sobre as ruas de pedra.
                </span>
              </div>
              <div className="flex items-start gap-2.5 sm:gap-3">
                <Snowflake className="w-4 h-4 text-sky-300 mt-0.5 shrink-0" />
                <span>
                  Escolha onde instalar canhões de neve artificial, fontes luminosas e árvores gigantes para aprimorar tudo até o Nível 3.
                </span>
              </div>
              <div className="flex items-start gap-2.5 sm:gap-3">
                <Sparkles className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                <span>
                  Ao iniciar o Desfile do Papai Noel, a noite cai na serra e um show de luzes, fogos e duendes percorre toda a sua vila.
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
            {hasSavedGame ? (
              <>
                <button
                  onClick={onContinue}
                  className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-stone-950 font-semibold text-sm transition-all cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  Continuar Festival
                </button>
                <button
                  onClick={onStartNew}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-stone-800 hover:bg-stone-700 active:scale-[0.98] text-stone-100 border border-white/15 font-medium text-sm transition-all cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  Novo Festival
                </button>
              </>
            ) : (
              <button
                onClick={onStartNew}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-stone-950 font-semibold text-base transition-all cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                Criar Festival de Natal
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Rodapé da abertura */}
      <footer className="pt-3 pb-1 text-center text-xs font-medium text-amber-100/85 tracking-wide shrink-0">
        Criado por Pedro Luz
      </footer>
    </div>
  );
};

export default StartScreen;
import React from 'react';
import { BookOpen, Play, User, Volume2, VolumeX } from 'lucide-react';
import { SKINS } from '../data/items';
import { SkinId } from '../types/game';

interface TitleScreenProps {
  selectedSkin: SkinId;
  muted: boolean;
  onStart: () => void;
  onOpenSkins: () => void;
  onOpenGuide: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedSkin,
  muted,
  onStart,
  onOpenSkins,
  onOpenGuide,
  onToggleMute,
}) => {
  const skin = SKINS.find((s) => s.id === selectedSkin) || SKINS[0];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 pointer-events-none">
      {/* Top Bar */}
      <div className="flex items-start justify-between">
        <div className="pointer-events-auto bg-[#0c1220]/90 border-2 border-emerald-400/50 px-5 py-4 shadow-2xl max-w-md">
          {/* Bespoke SVG Title Lockup */}
          <svg viewBox="0 0 360 66" className="w-72 md:w-80 h-auto mb-2" aria-label="QazaqCraft 3D">
            <defs>
              <linearGradient id="qcGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#4ade80" />
                <stop offset="55%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#c084fc" />
              </linearGradient>
            </defs>
            <rect x="2" y="10" width="44" height="44" fill="#166534" stroke="#4ade80" strokeWidth="3" />
            <polygon points="24,14 40,22 24,30 8,22" fill="#4ade80" />
            <polygon points="8,22 24,30 24,48 8,40" fill="#22c55e" />
            <polygon points="40,22 24,30 24,48 40,40" fill="#15803d" />
            <text
              x="58"
              y="38"
              fill="url(#qcGrad)"
              fontSize="29"
              fontWeight="900"
              letterSpacing="1.5"
              fontFamily="system-ui, sans-serif"
            >
              QAZAQCRAFT
            </text>
            <text
              x="60"
              y="56"
              fill="#cbd5e1"
              fontSize="12"
              fontWeight="700"
              letterSpacing="3"
              fontFamily="system-ui, sans-serif"
            >
              3D ВОКСЕЛЬДІК ӘЛЕМ
            </text>
          </svg>

          <p className="text-sm text-slate-300 leading-relaxed mb-5">
            Орман, Жер асты үңгірі және Ғарыш биомдарын зерттеңіз. Руда қазып, қару-жарақ пен декор жасаңыз, саудагерлермен саудаласып, 3 биом боссын жеңіңіз!
          </p>

          <div className="flex flex-col gap-2.5">
            <button
              onClick={onStart}
              className="flex items-center justify-center gap-2.5 w-full py-3.5 px-5 bg-emerald-500 hover:bg-emerald-400 active:translate-y-0.5 text-slate-950 font-extrabold text-base tracking-wide border-b-4 border-emerald-700 transition-colors cursor-pointer"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              ОЙЫНДЫ БАСТАУ
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={onOpenSkins}
                className="flex items-center justify-center gap-2 py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-sm border border-slate-600 cursor-pointer"
              >
                <User className="w-4 h-4 text-sky-400" />
                Скин: {skin.name}
              </button>

              <button
                onClick={onOpenGuide}
                className="flex items-center justify-center gap-2 py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-sm border border-slate-600 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-amber-400" />
                Нұсқаулық
              </button>
            </div>
          </div>
        </div>

        {/* Sound Mute Toggle */}
        <button
          onClick={onToggleMute}
          className="pointer-events-auto flex items-center gap-2 px-3.5 py-2.5 bg-[#0c1220]/90 hover:bg-slate-800 border border-slate-600 text-slate-200 text-xs font-bold cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          {muted ? 'Дыбыс өшірулі' : 'Дыбыс қосулы'}
        </button>
      </div>

      {/* Bottom single flat control-hint line */}
      <div className="flex justify-center">
        <div className="bg-[#0c1220]/85 border border-slate-700 px-4 py-1.5 text-xs font-semibold text-slate-300 tracking-wide">
          WASD Жүру · Space Секіру · Сол батырма Қазу/Соғу · Оң батырма Қою/Қолдану · E Крафт · F Сауда · F5 Камера · Esc Мәзір
        </div>
      </div>
    </div>
  );
};

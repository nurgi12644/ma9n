import React from 'react';
import { BookOpen, Compass, Home, Play, RotateCcw, Skull, User, X } from 'lucide-react';
import { HudSnapshot } from '../types/game';

interface PauseModalProps {
  onResume: () => void;
  onOpenSkins: () => void;
  onOpenBiomes: () => void;
  onOpenGuide: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onOpenSkins,
  onOpenBiomes,
  onOpenGuide,
  onMainMenu,
}) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
    <div className="w-full max-w-sm bg-[#0f172a] border-2 border-slate-600 p-6 shadow-2xl flex flex-col gap-3">
      <h2 className="text-xl font-extrabold text-white text-center mb-2">ОЙЫН МӘЗІРІ</h2>

      <button
        onClick={onResume}
        className="flex items-center justify-center gap-2 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer"
      >
        <Play className="w-4 h-4 fill-slate-950" />
        Ойынды жалғастыру
      </button>

      <button
        onClick={onOpenSkins}
        className="flex items-center justify-center gap-2 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-600 cursor-pointer"
      >
        <User className="w-4 h-4 text-sky-400" />
        Скин ауыстыру
      </button>

      <button
        onClick={onOpenBiomes}
        className="flex items-center justify-center gap-2 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-600 cursor-pointer"
      >
        <Compass className="w-4 h-4 text-indigo-400" />
        Биомдар (Орман / Үңгір / Ғарыш)
      </button>

      <button
        onClick={onOpenGuide}
        className="flex items-center justify-center gap-2 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-600 cursor-pointer"
      >
        <BookOpen className="w-4 h-4 text-amber-400" />
        Басқару нұсқаулығы
      </button>

      <button
        onClick={onMainMenu}
        className="flex items-center justify-center gap-2 py-2.5 bg-rose-950/80 hover:bg-rose-900 text-rose-200 font-bold text-sm border border-rose-700 mt-1 cursor-pointer"
      >
        <Home className="w-4 h-4" />
        Басты мәзірге шығу
      </button>
    </div>
  </div>
);

interface GuideModalProps {
  onClose: () => void;
}

export const GuideModal: React.FC<GuideModalProps> = ({ onClose }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
    <div className="w-full max-w-xl bg-[#0f172a] border-2 border-amber-500/60 shadow-2xl flex flex-col">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-700 bg-[#0b111e]">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-amber-400" />
          <h2 className="text-base font-extrabold text-white">Басқару және Ойын Ережесі</h2>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 flex flex-col gap-3 text-xs text-slate-300 leading-relaxed max-h-[75vh] overflow-y-auto">
        <div className="grid grid-cols-2 gap-2 bg-slate-900 p-3 border border-slate-800">
          <div><span className="font-extrabold text-white">W A S D</span> — Қозғалу</div>
          <div><span className="font-extrabold text-white">Space / Shift</span> — Секіру / Жүгіру</div>
          <div><span className="font-extrabold text-white">Сол батырма</span> — Қазу / Мобты соғу</div>
          <div><span className="font-extrabold text-white">Оң батырма / Q</span> — Блок қою / Емделу</div>
          <div><span className="font-extrabold text-white">1 - 9 / Доңғалақ</span> — Құрал таңдау</div>
          <div><span className="font-extrabold text-white">F</span> — Саудагер / Портал / Үстел</div>
          <div><span className="font-extrabold text-white">E / M / K</span> — Крафт / Биом / Скин</div>
          <div><span className="font-extrabold text-white">F5 / Esc</span> — 3-жақ камера / Мәзір</div>
        </div>

        <p>
          <strong className="text-emerald-400">1. Руда қазу және Крафт:</strong> Ағаш қайламен көмір мен темірді, Темір қайламен алтын, алмаз және рубинді, Алмаз қайламен ғарыштағы Астрал кристалын қаза аласыз. Жиналған ресурстардан <strong className="text-white">[E] Крафт</strong> мәзірінде қару-жарақ, сауыт және декор жасаңыз!
        </p>
        <p>
          <strong className="text-amber-400">2. Саудагерлер:</strong> Әр биомдағы лагерьде саудагер бар (Орманда — Алдар, Жер астында — Темірбек, Ғарышта — Жұлдыз). Қасына барып <strong className="text-white">F</strong> немесе оң батырманы басыңыз.
        </p>
        <p>
          <strong className="text-rose-400">3. Мобтар және Босстар:</strong> Әр биомда оңай, орташа мобтар және шеткі аренада 1 Босс мекендейді. Босстарды жеңіп, сирек олжа мен монета алыңыз!
        </p>
      </div>
    </div>
  </div>
);

interface GameOverModalProps {
  hud: HudSnapshot;
  onRespawn: () => void;
  onRestartWorld: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  hud,
  onRespawn,
  onRestartWorld,
}) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
    <div className="w-full max-w-sm bg-[#160b10] border-2 border-rose-500 p-6 shadow-2xl text-center flex flex-col gap-4">
      <div className="flex justify-center">
        <Skull className="w-12 h-12 text-rose-500" />
      </div>
      <div>
        <h2 className="text-2xl font-extrabold text-white mb-1">ЖЕҢІЛІС!</h2>
        <p className="text-xs text-rose-200">Батырыңыз шайқаста құлады, бірақ жабдықтарыңыз сақталды.</p>
      </div>

      <div className="grid grid-cols-2 gap-2 bg-black/40 border border-rose-900 p-3 text-xs">
        <div>
          <div className="text-slate-400">Ұпай</div>
          <div className="text-base font-extrabold text-white tabular-nums">{hud.score}</div>
        </div>
        <div>
          <div className="text-slate-400">Жойылған моб</div>
          <div className="text-base font-extrabold text-amber-400 tabular-nums">{hud.kills}</div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <button
          onClick={onRespawn}
          className="flex items-center justify-center gap-2 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Лагерьде қайта тірілу
        </button>
        <button
          onClick={onRestartWorld}
          className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-600 cursor-pointer"
        >
          Жаңа ойын бастау
        </button>
      </div>
    </div>
  </div>
);

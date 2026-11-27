import React from 'react';
import {
  Camera,
  Coins,
  Compass,
  Hammer,
  Heart,
  Pause,
  Shield,
  Skull,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BIOMES, ITEMS } from '../data/items';
import { ActiveModal, HudSnapshot, ToastMessage } from '../types/game';
import { ItemIcon } from './ItemIcon';

interface GameHUDProps {
  hud: HudSnapshot;
  toasts: ToastMessage[];
  muted: boolean;
  onSelectHotbar: (index: number) => void;
  onOpenModal: (modal: ActiveModal) => void;
  onToggleCamera: () => void;
  onPause: () => void;
  onToggleMute: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  toasts,
  muted,
  onSelectHotbar,
  onOpenModal,
  onToggleCamera,
  onPause,
  onToggleMute,
}) => {
  const biome = BIOMES[hud.biome];
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const selectedSlot = hud.hotbar[hud.selectedHotbarIndex];
  const selectedItem = selectedSlot ? ITEMS[selectedSlot.itemId] : null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4">
      {/* Top Perimeter Cluster */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Player Vitals & Biome */}
        <div className="bg-[#0b111e]/88 border border-slate-700 px-3.5 py-2.5 flex flex-col gap-2 min-w-[235px]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
              <span className="text-sm font-extrabold text-white tabular-nums">
                {hud.hp} / {hud.maxHp}
              </span>
            </div>
            {hud.armorDefense > 0 && (
              <div className="flex items-center gap-1 text-xs font-bold text-cyan-300 tabular-nums">
                <Shield className="w-3.5 h-3.5" />
                {hud.armorDefense}%
              </div>
            )}
            <div className="flex items-center gap-1 text-xs font-extrabold text-amber-400 tabular-nums">
              <Coins className="w-3.5 h-3.5" />
              {hud.coins}
            </div>
          </div>

          <div className="w-full h-2.5 bg-slate-800 border border-slate-700 overflow-hidden">
            <div
              className="h-full bg-rose-500 transition-[width] duration-150"
              style={{ width: `${hpPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
            <span style={{ color: biome.accentColor }}>{biome.name}</span>
            <span className="tabular-nums text-slate-400">
              Босстар: {hud.defeatedBosses.length}/3
            </span>
          </div>
        </div>

        {/* Top-Center: Active Boss Health Bar */}
        {hud.boss && (
          <div className="bg-[#180c12]/92 border-2 border-rose-500/70 px-5 py-2.5 min-w-[300px] max-w-md flex-1">
            <div className="flex items-center justify-between text-xs font-extrabold text-rose-300 mb-1.5">
              <span className="flex items-center gap-1.5">
                <Skull className="w-4 h-4 text-rose-500" />
                {hud.boss.name}
              </span>
              <span className="tabular-nums">
                {hud.boss.hp} / {hud.boss.maxHp}
              </span>
            </div>
            <div className="w-full h-3 bg-slate-900 border border-rose-900">
              <div
                className="h-full bg-rose-500 transition-[width] duration-100"
                style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Top-Right: Compact Mute & Pause */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="bg-[#0b111e]/88 border border-slate-700 px-3 py-2 text-xs font-bold text-slate-300 tabular-nums">
            Ұпай: <span className="text-emerald-400">{hud.score}</span>
          </div>
          <button
            onClick={onToggleMute}
            title="Дыбыс"
            className="bg-[#0b111e]/88 hover:bg-slate-800 border border-slate-700 p-2 text-slate-200 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
          <button
            onClick={onPause}
            title="Мәзір (Esc)"
            className="bg-[#0b111e]/88 hover:bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-bold text-slate-100 flex items-center gap-1.5 cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" />
            Мәзір
          </button>
        </div>
      </div>

      {/* Center Crosshair + Target Prompt + Toasts */}
      <div className="relative flex-1 flex items-center justify-center">
        {/* Crosshair */}
        <div className="w-5 h-5 flex items-center justify-center">
          <div className="w-4 h-0.5 bg-white/85 shadow" />
          <div className="w-0.5 h-4 bg-white/85 shadow absolute" />
        </div>

        {/* Target Info Label just below crosshair */}
        {hud.target.type !== 'none' && (
          <div className="absolute top-[55%] bg-[#0b111e]/85 border border-slate-700 px-3 py-1 text-center">
            <div className="text-xs font-bold text-white">{hud.target.label}</div>
            {hud.target.sublabel && (
              <div className="text-[11px] font-semibold text-amber-300">{hud.target.sublabel}</div>
            )}
            {hud.target.type === 'mob' && hud.target.maxHp && (
              <div className="w-28 h-1.5 bg-slate-800 mt-1 mx-auto">
                <div
                  className="h-full bg-rose-500"
                  style={{ width: `${Math.max(0, ((hud.target.hp || 0) / hud.target.maxHp) * 100)}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* Toast Feed (top-right inside play area, non-blocking) */}
        <div className="absolute top-3 right-0 flex flex-col gap-1.5 items-end">
          {toasts.map((t) => {
            const border =
              t.tone === 'boss'
                ? 'border-purple-400 text-purple-200'
                : t.tone === 'warn'
                ? 'border-amber-400 text-amber-200'
                : t.tone === 'loot'
                ? 'border-emerald-400 text-emerald-200'
                : 'border-sky-400 text-sky-200';
            return (
              <div
                key={t.id}
                className={`bg-[#0b111e]/92 border-l-4 ${border} px-3 py-1.5 text-xs font-bold shadow-lg`}
              >
                {t.text}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Dock: Selected Item Name + 9-Slot Hotbar + Quick Action Buttons */}
      <div className="flex flex-col items-center gap-1.5">
        {selectedItem && (
          <div className="bg-[#0b111e]/85 border border-slate-700 px-3 py-0.5 text-xs font-bold text-slate-200">
            {selectedItem.name}
          </div>
        )}

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 bg-[#0b111e]/92 border-2 border-slate-700 p-1.5 shadow-2xl">
          {/* 9 Hotbar Slots */}
          <div className="flex items-center gap-1">
            {hud.hotbar.map((slot, idx) => {
              const active = idx === hud.selectedHotbarIndex;
              return (
                <button
                  key={idx}
                  onClick={() => onSelectHotbar(idx)}
                  className={`relative w-11 h-11 flex items-center justify-center border-2 cursor-pointer ${
                    active
                      ? 'border-emerald-400 bg-slate-800'
                      : 'border-slate-700 bg-slate-900/90 hover:border-slate-500'
                  }`}
                  title={slot ? ITEMS[slot.itemId]?.name : `Ұяшық ${idx + 1}`}
                >
                  <span className="absolute top-0.5 left-1 text-[9px] font-bold text-slate-400 tabular-nums">
                    {idx + 1}
                  </span>
                  {slot && <ItemIcon itemId={slot.itemId} size={24} />}
                  {slot && slot.count > 1 && (
                    <span className="absolute bottom-0 right-1 text-[10px] font-extrabold text-white tabular-nums">
                      {slot.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="w-px h-8 bg-slate-700 hidden sm:block" />

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onOpenModal('craft')}
              className="flex items-center gap-1.5 px-2.5 py-2 bg-amber-600/90 hover:bg-amber-500 text-white text-xs font-extrabold cursor-pointer"
              title="Крафт және Сөмке (E)"
            >
              <Hammer className="w-3.5 h-3.5" />
              Крафт [E]
            </button>
            <button
              onClick={() => onOpenModal('biomes')}
              className="flex items-center gap-1.5 px-2.5 py-2 bg-indigo-600/90 hover:bg-indigo-500 text-white text-xs font-extrabold cursor-pointer"
              title="Биомдар картасы (M)"
            >
              <Compass className="w-3.5 h-3.5" />
              Биом [M]
            </button>
            <button
              onClick={() => onOpenModal('skins')}
              className="flex items-center gap-1.5 px-2.5 py-2 bg-slate-700 hover:bg-slate-600 text-white text-xs font-extrabold cursor-pointer"
              title="Скин ауыстыру (K)"
            >
              <User className="w-3.5 h-3.5" />
              Скин [K]
            </button>
            <button
              onClick={onToggleCamera}
              className="flex items-center gap-1.5 px-2.5 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold cursor-pointer"
              title="Камераны ауыстыру (F5)"
            >
              <Camera className="w-3.5 h-3.5" />
              {hud.isThirdPerson ? '3-жақ' : '1-жақ'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

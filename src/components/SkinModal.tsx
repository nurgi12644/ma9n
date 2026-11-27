import React from 'react';
import { Check, User, X } from 'lucide-react';
import { SKINS } from '../data/items';
import { SkinId } from '../types/game';

interface SkinModalProps {
  selectedSkin: SkinId;
  onSelectSkin: (skinId: SkinId) => void;
  onClose: () => void;
}

export const SkinModal: React.FC<SkinModalProps> = ({
  selectedSkin,
  onSelectSkin,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-start p-6 md:p-10 pointer-events-none">
      {/* Positioned on the left so the live 3D rotating player skin preview stays 100% visible on the right! */}
      <div className="pointer-events-auto w-full max-w-md bg-[#0b111e]/94 border-2 border-sky-500/60 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-sky-400" />
            <h2 className="text-base font-extrabold text-white">Кейіпкер Скинін Таңдау</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 grid grid-cols-1 gap-2.5 max-h-[68vh] overflow-y-auto">
          {SKINS.map((skin) => {
            const active = skin.id === selectedSkin;
            return (
              <button
                key={skin.id}
                onClick={() => onSelectSkin(skin.id)}
                className={`p-3 border-2 flex items-center justify-between text-left cursor-pointer ${
                  active
                    ? 'bg-sky-950/70 border-sky-400'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* Color Swatch Badge */}
                  <div className="w-10 h-10 border border-slate-600 grid grid-cols-2 grid-rows-2 shrink-0">
                    <div style={{ backgroundColor: skin.headColor }} />
                    <div style={{ backgroundColor: skin.accentColor }} />
                    <div style={{ backgroundColor: skin.bodyColor }} />
                    <div style={{ backgroundColor: skin.legsColor }} />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-white">{skin.name}</div>
                    <div className="text-xs text-slate-400">{skin.subtitle}</div>
                  </div>
                </div>

                {active && (
                  <span className="flex items-center gap-1 px-2.5 py-1 bg-sky-500 text-slate-950 text-xs font-extrabold">
                    <Check className="w-3.5 h-3.5" />
                    Таңдалды
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="px-4 py-3 border-t border-slate-800 flex items-center justify-between bg-slate-950">
          <span className="text-xs text-slate-400">Оң жақта 3D модель нақты уақытта көрінеді</span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
          >
            Дайын
          </button>
        </div>
      </div>
    </div>
  );
};

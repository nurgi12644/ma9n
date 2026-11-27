import React from 'react';
import { CheckCircle2, Compass, Skull, X } from 'lucide-react';
import { BIOMES } from '../data/items';
import { BiomeId } from '../types/game';

interface BiomeModalProps {
  currentBiome: BiomeId;
  defeatedBosses: BiomeId[];
  onTravel: (biome: BiomeId) => void;
  onClose: () => void;
}

export const BiomeModal: React.FC<BiomeModalProps> = ({
  currentBiome,
  defeatedBosses,
  onTravel,
  onClose,
}) => {
  const list: BiomeId[] = ['forest', 'underground', 'space'];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-3xl bg-[#0f172a] border-2 border-indigo-500/60 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-700 bg-[#0b111e]">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-extrabold text-white">Биомдар Картасы — Телепорт</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          {list.map((id) => {
            const b = BIOMES[id];
            const isCurrent = id === currentBiome;
            const bossDone = defeatedBosses.includes(id);

            return (
              <div
                key={id}
                className="bg-slate-900 border-2 p-4 flex flex-col justify-between gap-3"
                style={{ borderColor: isCurrent ? b.accentColor : '#334155' }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h3 className="text-base font-extrabold text-white" style={{ color: b.accentColor }}>
                      {b.name}
                    </h3>
                    {bossDone && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed mb-3">{b.subtitle}</p>

                  <div className="mb-2.5">
                    <div className="text-[11px] font-extrabold text-slate-400 mb-1">РУДАЛАР:</div>
                    <div className="flex flex-wrap gap-1">
                      {b.ores.map((o) => (
                        <span key={o} className="px-1.5 py-0.5 bg-slate-800 text-[10px] font-bold text-slate-200 border border-slate-700">
                          {o}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-extrabold text-slate-400 mb-1">МОБТАР ЖӘНЕ БОСС:</div>
                    <div className="flex flex-col gap-1">
                      {b.mobs.map((m) => (
                        <span
                          key={m}
                          className={`text-[11px] font-bold flex items-center gap-1 ${
                            m.includes('БОСС') ? 'text-rose-400' : 'text-slate-300'
                          }`}
                        >
                          {m.includes('БОСС') && <Skull className="w-3 h-3 shrink-0" />}
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  disabled={isCurrent}
                  onClick={() => {
                    onTravel(id);
                    onClose();
                  }}
                  className={`w-full py-2.5 text-xs font-extrabold border cursor-pointer ${
                    isCurrent
                      ? 'bg-slate-800 text-slate-400 border-slate-700 cursor-default'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-400'
                  }`}
                >
                  {isCurrent ? 'Қазіргі аймақ' : 'Порталмен өту'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

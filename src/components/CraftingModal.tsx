import React, { useMemo, useState } from 'react';
import { Hammer, Shield, X } from 'lucide-react';
import { ITEMS, RECIPES } from '../data/items';
import { HudSnapshot } from '../types/game';
import { ItemIcon } from './ItemIcon';

interface CraftingModalProps {
  hud: HudSnapshot;
  onCraft: (recipeId: string) => void;
  onEquipArmor: (itemId: string) => void;
  onClose: () => void;
}

type CraftTab = 'all' | 'tool' | 'weapon' | 'armor' | 'decor' | 'material';

const TABS: Array<{ id: CraftTab; label: string }> = [
  { id: 'all', label: 'Барлығы' },
  { id: 'tool', label: 'Құралдар' },
  { id: 'weapon', label: 'Қару-жарақ' },
  { id: 'armor', label: 'Сауыт' },
  { id: 'decor', label: 'Декор' },
  { id: 'material', label: 'Материалдар' },
];

export const CraftingModal: React.FC<CraftingModalProps> = ({
  hud,
  onCraft,
  onEquipArmor,
  onClose,
}) => {
  const [tab, setTab] = useState<CraftTab>('all');

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of hud.hotbar) {
      if (s) map[s.itemId] = (map[s.itemId] || 0) + s.count;
    }
    for (const s of hud.inventory) {
      map[s.itemId] = (map[s.itemId] || 0) + s.count;
    }
    return map;
  }, [hud.hotbar, hud.inventory]);

  const filteredRecipes = useMemo(() => {
    if (tab === 'all') return RECIPES;
    return RECIPES.filter((r) => r.category === tab);
  }, [tab]);

  const allItems = useMemo(() => {
    const merged: Record<string, number> = {};
    for (const s of hud.hotbar) if (s) merged[s.itemId] = (merged[s.itemId] || 0) + s.count;
    for (const s of hud.inventory) merged[s.itemId] = (merged[s.itemId] || 0) + s.count;
    return Object.entries(merged).map(([itemId, count]) => ({ itemId, count }));
  }, [hud.hotbar, hud.inventory]);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-4xl max-h-[88vh] bg-[#0f172a] border-2 border-amber-500/60 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-700 bg-[#0b111e]">
          <div className="flex items-center gap-2.5">
            <Hammer className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-extrabold text-white">Ұстахана — Крафт және Сөмке</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-1.5 px-5 py-3 border-b border-slate-800 bg-slate-900">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-extrabold border cursor-pointer ${
                tab === t.id
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body: Left Recipes, Right Inventory */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-3">
          <div className="md:col-span-2 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredRecipes.map((rcp) => {
              const res = ITEMS[rcp.resultId];
              if (!res) return null;
              const canCraft = rcp.ingredients.every((ing) => (counts[ing.itemId] || 0) >= ing.count);

              return (
                <div
                  key={rcp.id}
                  className={`p-3 border flex flex-col justify-between gap-2.5 ${
                    canCraft
                      ? 'bg-slate-900 border-emerald-500/50'
                      : 'bg-slate-950/80 border-slate-800'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 bg-slate-800 border border-slate-600 flex items-center justify-center shrink-0">
                      <ItemIcon itemId={res.id} size={28} />
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-white">
                        {res.name} {rcp.resultCount > 1 ? `x${rcp.resultCount}` : ''}
                      </div>
                      <div className="text-[11px] text-slate-400 leading-snug">{res.description}</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {rcp.ingredients.map((ing) => {
                      const have = counts[ing.itemId] || 0;
                      const ok = have >= ing.count;
                      return (
                        <span
                          key={ing.itemId}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold border tabular-nums ${
                            ok
                              ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                              : 'bg-rose-950/50 border-rose-800 text-rose-300'
                          }`}
                        >
                          {ITEMS[ing.itemId]?.name}: {have}/{ing.count}
                        </span>
                      );
                    })}
                  </div>

                  <button
                    disabled={!canCraft}
                    onClick={() => onCraft(rcp.id)}
                    className={`w-full py-2 text-xs font-extrabold border cursor-pointer ${
                      canCraft
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-400'
                        : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                    }`}
                  >
                    {canCraft ? 'ЖАСАУ (КРАФТ)' : 'Ресурс жеткіліксіз'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Right Inventory Panel */}
          <div className="border-t md:border-t-0 md:border-l border-slate-800 bg-[#0b111e] p-4 overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-extrabold text-slate-200">Сөмкедегі заттар</h3>
              {hud.equippedArmorId && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-300">
                  <Shield className="w-3.5 h-3.5" />
                  {ITEMS[hud.equippedArmorId]?.name}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {allItems.map(({ itemId, count }) => {
                const def = ITEMS[itemId];
                if (!def) return null;
                const isArmor = def.category === 'armor';
                const isEquipped = hud.equippedArmorId === itemId;
                return (
                  <div
                    key={itemId}
                    className="bg-slate-900 border border-slate-800 p-2 flex items-center gap-2"
                  >
                    <ItemIcon itemId={itemId} size={22} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-slate-200 truncate">{def.name}</div>
                      <div className="text-[10px] font-extrabold text-slate-400 tabular-nums">x{count}</div>
                      {isArmor && !isEquipped && (
                        <button
                          onClick={() => onEquipArmor(itemId)}
                          className="mt-1 px-1.5 py-0.5 bg-cyan-600 hover:bg-cyan-500 text-white text-[10px] font-bold cursor-pointer"
                        >
                          Кию
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

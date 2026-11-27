import React, { useMemo } from 'react';
import { Coins, Store, X } from 'lucide-react';
import { ITEMS, MERCHANTS } from '../data/items';
import { HudSnapshot } from '../types/game';
import { ItemIcon } from './ItemIcon';

interface MerchantModalProps {
  merchantId: string;
  hud: HudSnapshot;
  onBuy: (merchantId: string, offerId: string) => void;
  onSell: (itemId: string, count: number) => void;
  onClose: () => void;
}

export const MerchantModal: React.FC<MerchantModalProps> = ({
  merchantId,
  hud,
  onBuy,
  onSell,
  onClose,
}) => {
  const merchant = MERCHANTS[merchantId];

  const sellableItems = useMemo(() => {
    const merged: Record<string, number> = {};
    for (const s of hud.hotbar) if (s) merged[s.itemId] = (merged[s.itemId] || 0) + s.count;
    for (const s of hud.inventory) merged[s.itemId] = (merged[s.itemId] || 0) + s.count;
    return Object.entries(merged)
      .map(([itemId, count]) => ({ itemId, count, def: ITEMS[itemId] }))
      .filter((x) => x.def && x.def.sellPrice > 0);
  }, [hud.hotbar, hud.inventory]);

  if (!merchant) return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-4xl max-h-[86vh] bg-[#0f172a] border-2 border-emerald-500/60 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-700 bg-[#0b111e]">
          <div className="flex items-center gap-3">
            <Store className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-extrabold text-white">
                {merchant.name} — {merchant.title}
              </h2>
              <p className="text-xs text-slate-400">"{merchant.greeting}"</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-slate-900 border border-amber-500/50 px-3 py-1 text-sm font-extrabold text-amber-400 tabular-nums">
              <Coins className="w-4 h-4" />
              {hud.coins}
            </div>
            <button
              onClick={onClose}
              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-2">
          {/* Buy Section */}
          <div className="p-4 overflow-y-auto border-b md:border-b-0 md:border-r border-slate-800">
            <h3 className="text-sm font-extrabold text-emerald-400 mb-3">САТЫП АЛУ</h3>
            <div className="flex flex-col gap-2.5">
              {merchant.offers.map((offer) => {
                const def = ITEMS[offer.itemId];
                if (!def) return null;
                const canAfford = hud.coins >= offer.price;
                return (
                  <div
                    key={offer.id}
                    className="bg-slate-900 border border-slate-700 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 bg-slate-800 border border-slate-600 flex items-center justify-center shrink-0">
                        <ItemIcon itemId={def.id} size={24} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-white truncate">
                          {def.name} {offer.count > 1 ? `x${offer.count}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">{def.description}</div>
                      </div>
                    </div>

                    <button
                      disabled={!canAfford}
                      onClick={() => onBuy(merchant.id, offer.id)}
                      className={`shrink-0 px-3 py-2 text-xs font-extrabold border flex items-center gap-1.5 tabular-nums cursor-pointer ${
                        canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-400'
                          : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      <Coins className="w-3.5 h-3.5" />
                      {offer.price}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sell Section */}
          <div className="p-4 overflow-y-auto bg-[#0b111e]">
            <h3 className="text-sm font-extrabold text-amber-400 mb-3">РУДА МЕН ОЛЖАНЫ САТУ</h3>
            <div className="flex flex-col gap-2">
              {sellableItems.map(({ itemId, count, def }) => (
                <div
                  key={itemId}
                  className="bg-slate-900 border border-slate-800 p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ItemIcon itemId={itemId} size={22} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-100 truncate">
                        {def.name} <span className="text-slate-400 tabular-nums">x{count}</span>
                      </div>
                      <div className="text-[11px] text-amber-400 font-bold tabular-nums">
                        +{def.sellPrice} монета / дана
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => onSell(itemId, 1)}
                      className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                    >
                      1 сату
                    </button>
                    {count > 1 && (
                      <button
                        onClick={() => onSell(itemId, count)}
                        className="px-2.5 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-bold cursor-pointer"
                      >
                        Барлығы
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

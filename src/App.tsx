/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { BiomeModal } from './components/BiomeModal';
import { CraftingModal } from './components/CraftingModal';
import { GameHUD } from './components/GameHUD';
import { MerchantModal } from './components/MerchantModal';
import { GameOverModal, GuideModal, PauseModal } from './components/Overlays';
import { SkinModal } from './components/SkinModal';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './engine/audio';
import { GameEngine } from './engine/GameEngine';
import {
  ActiveModal,
  BiomeId,
  GameScreen,
  HudSnapshot,
  SkinId,
  ToastMessage,
} from './types/game';

const INITIAL_HUD: HudSnapshot = {
  hp: 100,
  maxHp: 100,
  armorDefense: 0,
  coins: 35,
  score: 0,
  biome: 'forest',
  isThirdPerson: false,
  isPointerLocked: false,
  selectedHotbarIndex: 0,
  hotbar: new Array(9).fill(null),
  inventory: [],
  equippedArmorId: null,
  target: { type: 'none', label: '' },
  boss: null,
  defeatedBosses: [],
  kills: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [screen, setScreen] = useState<GameScreen>('menu');
  const [modal, setModal] = useState<ActiveModal>('none');
  const [selectedSkin, setSelectedSkin] = useState<SkinId>('explorer');
  const [activeMerchantId, setActiveMerchantId] = useState<string>('forest_trader');
  const [muted, setMuted] = useState<boolean>(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(1);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone']) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(container, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onToast: pushToast,
      onOpenMerchant: (merchantId) => {
        setActiveMerchantId(merchantId);
        setModal('shop');
      },
      onToggleModal: (nextModal) => setModal(nextModal),
      onScreenChange: (nextScreen) => setScreen(nextScreen),
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [pushToast]);

  const startGame = useCallback(() => {
    setModal('none');
    setScreen('playing');
    engineRef.current?.setModal('none');
    engineRef.current?.setScreen('playing');
    engineRef.current?.requestPointerLock();
  }, []);

  useEffect(() => {
    const onEnterStart = (e: KeyboardEvent) => {
      if (screen === 'menu' && modal === 'none' && e.code === 'Enter') {
        startGame();
      }
    };
    window.addEventListener('keydown', onEnterStart);
    return () => window.removeEventListener('keydown', onEnterStart);
  }, [screen, modal, startGame]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleOpenModal = useCallback((next: ActiveModal) => {
    setModal(next);
    engineRef.current?.setModal(next);
  }, []);

  const handleCloseModal = useCallback(() => {
    setModal('none');
    engineRef.current?.setModal('none');
  }, []);

  const handleSelectSkin = useCallback((skinId: SkinId) => {
    setSelectedSkin(skinId);
    engineRef.current?.setSkin(skinId);
  }, []);

  const handlePause = useCallback(() => {
    setModal('none');
    setScreen('paused');
    engineRef.current?.setModal('none');
    engineRef.current?.setScreen('paused');
  }, []);

  const handleResume = useCallback(() => {
    setModal('none');
    setScreen('playing');
    engineRef.current?.setModal('none');
    engineRef.current?.setScreen('playing');
    engineRef.current?.requestPointerLock();
  }, []);

  const handleMainMenu = useCallback(() => {
    setModal('none');
    setScreen('menu');
    engineRef.current?.setModal('none');
    engineRef.current?.setScreen('menu');
  }, []);

  const handleTravelBiome = useCallback((biome: BiomeId) => {
    engineRef.current?.travelToBiome(biome);
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b101b]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* Title Screen */}
      {screen === 'menu' && modal === 'none' && (
        <TitleScreen
          selectedSkin={selectedSkin}
          muted={muted}
          onStart={startGame}
          onOpenSkins={() => handleOpenModal('skins')}
          onOpenGuide={() => handleOpenModal('guide')}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Gameplay HUD */}
      {screen === 'playing' && (
        <GameHUD
          hud={hud}
          toasts={toasts}
          muted={muted}
          onSelectHotbar={(idx) => engineRef.current?.selectHotbar(idx)}
          onOpenModal={handleOpenModal}
          onToggleCamera={() => engineRef.current?.toggleCameraMode()}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Pause Menu */}
      {screen === 'paused' && modal === 'none' && (
        <PauseModal
          onResume={handleResume}
          onOpenSkins={() => handleOpenModal('skins')}
          onOpenBiomes={() => handleOpenModal('biomes')}
          onOpenGuide={() => handleOpenModal('guide')}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* Game Over Modal */}
      {screen === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRespawn={() => engineRef.current?.respawnPlayer()}
          onRestartWorld={() => {
            engineRef.current?.resetWorld();
            handleResume();
          }}
        />
      )}

      {/* Sub-Modals */}
      {modal === 'craft' && (
        <CraftingModal
          hud={hud}
          onCraft={(id) => engineRef.current?.craftRecipe(id)}
          onEquipArmor={(id) => engineRef.current?.equipArmor(id)}
          onClose={handleCloseModal}
        />
      )}

      {modal === 'shop' && (
        <MerchantModal
          merchantId={activeMerchantId}
          hud={hud}
          onBuy={(mId, oId) => engineRef.current?.buyMerchantOffer(mId, oId)}
          onSell={(itemId, count) => engineRef.current?.sellInventoryItem(itemId, count)}
          onClose={handleCloseModal}
        />
      )}

      {modal === 'skins' && (
        <SkinModal
          selectedSkin={selectedSkin}
          onSelectSkin={handleSelectSkin}
          onClose={handleCloseModal}
        />
      )}

      {modal === 'biomes' && (
        <BiomeModal
          currentBiome={hud.biome}
          defeatedBosses={hud.defeatedBosses}
          onTravel={handleTravelBiome}
          onClose={handleCloseModal}
        />
      )}

      {modal === 'guide' && <GuideModal onClose={handleCloseModal} />}
    </div>
  );
}

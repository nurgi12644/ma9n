export type BiomeId = 'forest' | 'underground' | 'space';

export enum BlockId {
  Air = 0,
  Grass = 1,
  Dirt = 2,
  Stone = 3,
  OakLog = 4,
  OakLeaves = 5,
  Planks = 6,
  StoneBrick = 7,
  CoalOre = 8,
  IronOre = 9,
  GoldOre = 10,
  DiamondOre = 11,
  RubyOre = 12,
  AstralOre = 13,
  MoonRock = 14,
  SpaceStone = 15,
  Obsidian = 16,
  Magma = 17,
  SpaceGlass = 18,
  GoldBlock = 19,
  DiamondBlock = 20,
  Lantern = 21,
  Torch = 22,
  CrystalPillar = 23,
  Workbench = 24,
  Bedrock = 25,
}

export type ItemCategory =
  | 'block'
  | 'decor'
  | 'tool'
  | 'weapon'
  | 'armor'
  | 'material'
  | 'consumable'
  | 'trophy';

export type SkinId =
  | 'explorer'
  | 'knight'
  | 'astronaut'
  | 'ninja'
  | 'miner'
  | 'king';

export type MobDifficulty = 'easy' | 'medium' | 'boss';

export type MobType =
  | 'slime'
  | 'beetle'
  | 'drone'
  | 'raider'
  | 'golem'
  | 'trooper'
  | 'treant_boss'
  | 'magma_boss'
  | 'overlord_boss';

export type GameScreen = 'menu' | 'playing' | 'paused' | 'gameover';
export type ActiveModal = 'none' | 'craft' | 'shop' | 'skins' | 'biomes' | 'guide';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  color: string;
  accentColor?: string;
  blockId?: BlockId;
  miningPower?: number; // 1 = wood, 2 = iron, 3 = diamond, 4 = astral
  miningSpeed?: number;
  attackDamage?: number;
  isRanged?: boolean;
  defense?: number;
  maxHpBonus?: number;
  healAmount?: number;
  sellPrice: number;
  maxStack: number;
}

export interface InventorySlot {
  itemId: string;
  count: number;
}

export interface CraftRecipe {
  id: string;
  resultId: string;
  resultCount: number;
  category: 'tool' | 'weapon' | 'armor' | 'decor' | 'material';
  ingredients: Array<{ itemId: string; count: number }>;
}

export interface MerchantOffer {
  id: string;
  itemId: string;
  count: number;
  price: number;
}

export interface MerchantDef {
  id: string;
  biome: BiomeId;
  name: string;
  title: string;
  greeting: string;
  robeColor: string;
  accentColor: string;
  offers: MerchantOffer[];
}

export interface SkinDef {
  id: SkinId;
  name: string;
  subtitle: string;
  headColor: string;
  bodyColor: string;
  legsColor: string;
  accentColor: string;
  visorColor?: string;
  hatStyle: 'none' | 'helmet' | 'astro' | 'headband' | 'hardhat' | 'crown';
  hasCape?: boolean;
  hasJetpack?: boolean;
  metalness: number;
  roughness: number;
}

export interface BiomeMeta {
  id: BiomeId;
  name: string;
  subtitle: string;
  gravityScale: number;
  skyColor: string;
  fogColor: string;
  ores: string[];
  mobs: string[];
  bossName: string;
  accentColor: string;
}

export interface TargetInfo {
  type: 'block' | 'mob' | 'merchant' | 'portal' | 'none';
  label: string;
  sublabel?: string;
  hp?: number;
  maxHp?: number;
  merchantId?: string;
  portalBiome?: BiomeId;
}

export interface BossHudState {
  name: string;
  hp: number;
  maxHp: number;
  difficultyLabel: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'loot' | 'warn' | 'boss';
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  armorDefense: number;
  coins: number;
  score: number;
  biome: BiomeId;
  isThirdPerson: boolean;
  isPointerLocked: boolean;
  selectedHotbarIndex: number;
  hotbar: Array<InventorySlot | null>;
  inventory: InventorySlot[];
  equippedArmorId: string | null;
  target: TargetInfo;
  boss: BossHudState | null;
  defeatedBosses: BiomeId[];
  kills: number;
}

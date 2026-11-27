import * as THREE from 'three';
import { BlockId } from '../types/game';

export const ATLAS_GRID = 8;
export const TILE_PX = 32;
export const ATLAS_PX = ATLAS_GRID * TILE_PX; // 256x256

// Tile indices in 8x8 grid
export enum TileIndex {
  GrassTop = 0,
  GrassSide = 1,
  Dirt = 2,
  Stone = 3,
  OakBark = 4,
  OakRings = 5,
  OakLeaves = 6,
  Planks = 7,
  StoneBrick = 8,
  CoalOre = 9,
  IronOre = 10,
  GoldOre = 11,
  DiamondOre = 12,
  RubyOre = 13,
  AstralOre = 14,
  MoonRock = 15,
  SpaceStone = 16,
  Obsidian = 17,
  Magma = 18,
  SpaceGlass = 19,
  GoldBlock = 20,
  DiamondBlock = 21,
  Lantern = 22,
  WorkbenchTop = 23,
  WorkbenchSide = 24,
  Bedrock = 25,
}

export type BlockFace = 'top' | 'bottom' | 'side';

export function getBlockTile(blockId: BlockId, face: BlockFace): TileIndex {
  switch (blockId) {
    case BlockId.Grass:
      return face === 'top' ? TileIndex.GrassTop : face === 'bottom' ? TileIndex.Dirt : TileIndex.GrassSide;
    case BlockId.Dirt:
      return TileIndex.Dirt;
    case BlockId.Stone:
      return TileIndex.Stone;
    case BlockId.OakLog:
      return face === 'top' || face === 'bottom' ? TileIndex.OakRings : TileIndex.OakBark;
    case BlockId.OakLeaves:
      return TileIndex.OakLeaves;
    case BlockId.Planks:
      return TileIndex.Planks;
    case BlockId.StoneBrick:
      return TileIndex.StoneBrick;
    case BlockId.CoalOre:
      return TileIndex.CoalOre;
    case BlockId.IronOre:
      return TileIndex.IronOre;
    case BlockId.GoldOre:
      return TileIndex.GoldOre;
    case BlockId.DiamondOre:
      return TileIndex.DiamondOre;
    case BlockId.RubyOre:
      return TileIndex.RubyOre;
    case BlockId.AstralOre:
      return TileIndex.AstralOre;
    case BlockId.MoonRock:
      return TileIndex.MoonRock;
    case BlockId.SpaceStone:
      return TileIndex.SpaceStone;
    case BlockId.Obsidian:
      return TileIndex.Obsidian;
    case BlockId.Magma:
      return TileIndex.Magma;
    case BlockId.SpaceGlass:
      return TileIndex.SpaceGlass;
    case BlockId.GoldBlock:
      return TileIndex.GoldBlock;
    case BlockId.DiamondBlock:
      return TileIndex.DiamondBlock;
    case BlockId.Lantern:
      return TileIndex.Lantern;
    case BlockId.Workbench:
      return face === 'top' ? TileIndex.WorkbenchTop : face === 'bottom' ? TileIndex.Planks : TileIndex.WorkbenchSide;
    case BlockId.Bedrock:
      return TileIndex.Bedrock;
    default:
      return TileIndex.Stone;
  }
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function fillPixelNoise(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  baseHex: string,
  variance: number,
  seed: number
) {
  const rand = seededRand(seed);
  const base = new THREE.Color(baseHex);
  const ox = tx * TILE_PX;
  const oy = ty * TILE_PX;
  for (let y = 0; y < TILE_PX; y += 2) {
    for (let x = 0; x < TILE_PX; x += 2) {
      const delta = (rand() - 0.5) * variance;
      const r = Math.min(255, Math.max(0, Math.round((base.r + delta) * 255)));
      const g = Math.min(255, Math.max(0, Math.round((base.g + delta) * 255)));
      const b = Math.min(255, Math.max(0, Math.round((base.b + delta) * 255)));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(ox + x, oy + y, 2, 2);
    }
  }
}

function drawOreFlecks(
  ctx: CanvasRenderingContext2D,
  emCtx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  oreColor: string,
  highlightColor: string,
  emissiveColor: string | null,
  seed: number
) {
  const rand = seededRand(seed);
  const ox = tx * TILE_PX;
  const oy = ty * TILE_PX;
  for (let i = 0; i < 11; i++) {
    const px = ox + 4 + Math.floor(rand() * 11) * 2;
    const py = oy + 4 + Math.floor(rand() * 11) * 2;
    const w = rand() > 0.5 ? 4 : 2;
    const h = rand() > 0.5 ? 4 : 2;
    ctx.fillStyle = oreColor;
    ctx.fillRect(px, py, w, h);
    ctx.fillStyle = highlightColor;
    ctx.fillRect(px, py, 2, 2);
    if (emissiveColor) {
      emCtx.fillStyle = emissiveColor;
      emCtx.fillRect(px, py, w, h);
    }
  }
}

export interface AtlasBundle {
  colorMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  opaqueMaterial: THREE.MeshStandardMaterial;
  transparentMaterial: THREE.MeshStandardMaterial;
}

export function createBlockAtlas(maxAnisotropy: number): AtlasBundle {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_PX;
  canvas.height = ATLAS_PX;
  const ctx = canvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = ATLAS_PX;
  emCanvas.height = ATLAS_PX;
  const emCtx = emCanvas.getContext('2d')!;
  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, ATLAS_PX, ATLAS_PX);

  const pos = (idx: TileIndex) => ({ tx: idx % ATLAS_GRID, ty: Math.floor(idx / ATLAS_GRID) });

  // 0: GrassTop
  {
    const { tx, ty } = pos(TileIndex.GrassTop);
    fillPixelNoise(ctx, tx, ty, '#4fa33e', 0.14, 101);
  }
  // 1: GrassSide
  {
    const { tx, ty } = pos(TileIndex.GrassSide);
    fillPixelNoise(ctx, tx, ty, '#764f33', 0.12, 102);
    const ox = tx * TILE_PX;
    const oy = ty * TILE_PX;
    const rand = seededRand(1022);
    for (let x = 0; x < TILE_PX; x += 2) {
      const drop = 6 + Math.floor(rand() * 6);
      ctx.fillStyle = rand() > 0.4 ? '#4fa33e' : '#3d8b30';
      ctx.fillRect(ox + x, oy, 2, drop);
    }
  }
  // 2: Dirt
  {
    const { tx, ty } = pos(TileIndex.Dirt);
    fillPixelNoise(ctx, tx, ty, '#764f33', 0.13, 103);
  }
  // 3: Stone
  {
    const { tx, ty } = pos(TileIndex.Stone);
    fillPixelNoise(ctx, tx, ty, '#7b808a', 0.14, 104);
  }
  // 4: OakBark
  {
    const { tx, ty } = pos(TileIndex.OakBark);
    fillPixelNoise(ctx, tx, ty, '#5b3a1e', 0.1, 105);
    const ox = tx * TILE_PX;
    const oy = ty * TILE_PX;
    ctx.fillStyle = '#3f2612';
    for (let x = 4; x < TILE_PX; x += 8) {
      ctx.fillRect(ox + x, oy, 2, TILE_PX);
    }
  }
  // 5: OakRings
  {
    const { tx, ty } = pos(TileIndex.OakRings);
    fillPixelNoise(ctx, tx, ty, '#b78954', 0.09, 106);
    const ox = tx * TILE_PX;
    const oy = ty * TILE_PX;
    ctx.strokeStyle = '#5b3a1e';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 1, oy + 1, TILE_PX - 2, TILE_PX - 2);
    ctx.strokeStyle = '#8b5e34';
    ctx.strokeRect(ox + 6, oy + 6, TILE_PX - 12, TILE_PX - 12);
    ctx.strokeRect(ox + 11, oy + 11, TILE_PX - 22, TILE_PX - 22);
  }
  // 6: OakLeaves
  {
    const { tx, ty } = pos(TileIndex.OakLeaves);
    fillPixelNoise(ctx, tx, ty, '#357a29', 0.18, 107);
    const ox = tx * TILE_PX;
    const oy = ty * TILE_PX;
    ctx.fillStyle = '#57a844';
    for (let i = 0; i < 14; i++) {
      ctx.fillRect(ox + ((i * 7) % 28), oy + ((i * 11) % 28), 3, 3);
    }
  }
  // 7: Planks
  {
    const { tx, ty } = pos(TileIndex.Planks);
    fillPixelNoise(ctx, tx, ty, '#b9864d', 0.08, 108);
    const ox = tx * TILE_PX;
    const oy = ty * TILE_PX;
    ctx.fillStyle = '#865b2f';
    for (let y = 0; y < TILE_PX; y += 8) {
      ctx.fillRect(ox, oy + y, TILE_PX, 2);
    }
  }
  // 8: StoneBrick
  {
    const { tx, ty } = pos(TileIndex.StoneBrick);
    fillPixelNoise(ctx, tx, ty, '#848b96', 0.08, 109);
    const ox = tx * TILE_PX;
    const oy = ty * TILE_PX;
    ctx.fillStyle = '#555b66';
    for (let y = 0; y < TILE_PX; y += 16) {
      ctx.fillRect(ox, oy + y, TILE_PX, 2);
      ctx.fillRect(ox + ((y / 16) % 2 === 0 ? 14 : 4), oy + y, 2, 16);
    }
  }
  // 9: CoalOre
  {
    const { tx, ty } = pos(TileIndex.CoalOre);
    fillPixelNoise(ctx, tx, ty, '#767b85', 0.12, 110);
    drawOreFlecks(ctx, emCtx, tx, ty, '#18191e', '#333640', null, 210);
  }
  // 10: IronOre
  {
    const { tx, ty } = pos(TileIndex.IronOre);
    fillPixelNoise(ctx, tx, ty, '#767b85', 0.12, 111);
    drawOreFlecks(ctx, emCtx, tx, ty, '#b98566', '#e6c2a8', null, 211);
  }
  // 11: GoldOre
  {
    const { tx, ty } = pos(TileIndex.GoldOre);
    fillPixelNoise(ctx, tx, ty, '#767b85', 0.12, 112);
    drawOreFlecks(ctx, emCtx, tx, ty, '#eab308', '#fef08a', '#785800', 212);
  }
  // 12: DiamondOre
  {
    const { tx, ty } = pos(TileIndex.DiamondOre);
    fillPixelNoise(ctx, tx, ty, '#626873', 0.12, 113);
    drawOreFlecks(ctx, emCtx, tx, ty, '#06b6d4', '#a5f3fc', '#168aad', 213);
  }
  // 13: RubyOre
  {
    const { tx, ty } = pos(TileIndex.RubyOre);
    fillPixelNoise(ctx, tx, ty, '#5b5866', 0.12, 114);
    drawOreFlecks(ctx, emCtx, tx, ty, '#e11d48', '#fda4af', '#9f1239', 214);
  }
  // 14: AstralOre
  {
    const { tx, ty } = pos(TileIndex.AstralOre);
    fillPixelNoise(ctx, tx, ty, '#3b3763', 0.12, 115);
    drawOreFlecks(ctx, emCtx, tx, ty, '#a855f7', '#f0abfc', '#7e22ce', 215);
  }
  // 15: MoonRock
  {
    const { tx, ty } = pos(TileIndex.MoonRock);
    fillPixelNoise(ctx, tx, ty, '#96a0b4', 0.15, 116);
  }
  // 16: SpaceStone
  {
    const { tx, ty } = pos(TileIndex.SpaceStone);
    fillPixelNoise(ctx, tx, ty, '#3f3a6e', 0.13, 117);
  }
  // 17: Obsidian
  {
    const { tx, ty } = pos(TileIndex.Obsidian);
    fillPixelNoise(ctx, tx, ty, '#1e162e', 0.1, 118);
    drawOreFlecks(ctx, emCtx, tx, ty, '#3b245e', '#5b398f', '#220e40', 218);
  }
  // 18: Magma
  {
    const { tx, ty } = pos(TileIndex.Magma);
    fillPixelNoise(ctx, tx, ty, '#451212', 0.12, 119);
    drawOreFlecks(ctx, emCtx, tx, ty, '#f97316', '#fde047', '#ea580c', 219);
  }
  // 19: SpaceGlass
  {
    const { tx, ty } = pos(TileIndex.SpaceGlass);
    const ox = tx * TILE_PX;
    const oy = ty * TILE_PX;
    ctx.clearRect(ox, oy, TILE_PX, TILE_PX);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.fillRect(ox, oy, TILE_PX, TILE_PX);
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 1, oy + 1, TILE_PX - 2, TILE_PX - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(ox + 5, oy + 5, 6, 2);
    ctx.fillRect(ox + 5, oy + 5, 2, 6);
  }
  // 20: GoldBlock
  {
    const { tx, ty } = pos(TileIndex.GoldBlock);
    fillPixelNoise(ctx, tx, ty, '#facc15', 0.08, 120);
    const ox = tx * TILE_PX;
    const oy = ty * TILE_PX;
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 2, oy + 2, TILE_PX - 4, TILE_PX - 4);
  }
  // 21: DiamondBlock
  {
    const { tx, ty } = pos(TileIndex.DiamondBlock);
    fillPixelNoise(ctx, tx, ty, '#22d3ee', 0.08, 121);
    const ox = tx * TILE_PX;
    const oy = ty * TILE_PX;
    ctx.strokeStyle = '#0891b2';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 2, oy + 2, TILE_PX - 4, TILE_PX - 4);
    emCtx.fillStyle = '#0e7490';
    emCtx.fillRect(ox + 4, oy + 4, TILE_PX - 8, TILE_PX - 8);
  }
  // 22: Lantern
  {
    const { tx, ty } = pos(TileIndex.Lantern);
    fillPixelNoise(ctx, tx, ty, '#334155', 0.06, 122);
    const ox = tx * TILE_PX;
    const oy = ty * TILE_PX;
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(ox + 6, oy + 6, TILE_PX - 12, TILE_PX - 12);
    emCtx.fillStyle = '#f59e0b';
    emCtx.fillRect(ox + 6, oy + 6, TILE_PX - 12, TILE_PX - 12);
  }
  // 23: WorkbenchTop
  {
    const { tx, ty } = pos(TileIndex.WorkbenchTop);
    fillPixelNoise(ctx, tx, ty, '#9c6835', 0.08, 123);
    const ox = tx * TILE_PX;
    const oy = ty * TILE_PX;
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 2, oy + 2, TILE_PX - 4, TILE_PX - 4);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(ox + 10, oy + 2, 2, TILE_PX - 4);
    ctx.fillRect(ox + 20, oy + 2, 2, TILE_PX - 4);
    ctx.fillRect(ox + 2, oy + 10, TILE_PX - 4, 2);
    ctx.fillRect(ox + 2, oy + 20, TILE_PX - 4, 2);
  }
  // 24: WorkbenchSide
  {
    const { tx, ty } = pos(TileIndex.WorkbenchSide);
    fillPixelNoise(ctx, tx, ty, '#855628', 0.09, 124);
    const ox = tx * TILE_PX;
    const oy = ty * TILE_PX;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(ox + 8, oy + 8, 6, 12);
    ctx.fillStyle = '#475569';
    ctx.fillRect(ox + 18, oy + 10, 6, 10);
  }
  // 25: Bedrock
  {
    const { tx, ty } = pos(TileIndex.Bedrock);
    fillPixelNoise(ctx, tx, ty, '#27272a', 0.16, 125);
  }

  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.magFilter = THREE.NearestFilter;
  colorMap.minFilter = THREE.NearestMipmapLinearFilter;
  colorMap.anisotropy = Math.min(8, maxAnisotropy);
  colorMap.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.magFilter = THREE.NearestFilter;
  emissiveMap.minFilter = THREE.NearestFilter;
  emissiveMap.needsUpdate = true;

  const opaqueMaterial = new THREE.MeshStandardMaterial({
    map: colorMap,
    emissiveMap,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.75,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.08,
  });

  const transparentMaterial = new THREE.MeshStandardMaterial({
    map: colorMap,
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
    vertexColors: true,
    roughness: 0.35,
    metalness: 0.15,
  });

  return {
    colorMap,
    emissiveMap,
    opaqueMaterial,
    transparentMaterial,
  };
}

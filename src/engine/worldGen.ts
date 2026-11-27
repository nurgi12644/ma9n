import * as THREE from 'three';
import { BLOCK_META } from '../data/items';
import { BiomeId, BlockId, MobType } from '../types/game';
import { ATLAS_GRID, getBlockTile } from './textures';

export const WORLD_X = 48;
export const WORLD_Y = 28;
export const WORLD_Z = 48;
export const CHUNK_SIZE = 16;
export const CHUNKS_X = WORLD_X / CHUNK_SIZE; // 3
export const CHUNKS_Z = WORLD_Z / CHUNK_SIZE; // 3

export interface BiomeWorldData {
  biome: BiomeId;
  blocks: Uint8Array;
  playerSpawn: THREE.Vector3;
  merchantSpawn: { id: string; pos: THREE.Vector3; yaw: number };
  portals: Array<{ targetBiome: BiomeId; pos: THREE.Vector3; label: string }>;
  mobSpawns: Array<{ type: MobType; pos: THREE.Vector3 }>;
  bossSpawn: { type: MobType; pos: THREE.Vector3 };
}

function hash2(x: number, z: number, seed: number): number {
  let h = (x * 374761393 + z * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function hash3(x: number, y: number, z: number, seed: number): number {
  let h = (x * 374761393 + y * 982451653 + z * 668265263 + seed * 2147483647) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function smoothNoise2(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2(x: number, z: number, seed: number): number {
  let val = 0;
  let amp = 0.5;
  let freq = 0.08;
  for (let i = 0; i < 3; i++) {
    val += amp * smoothNoise2(x * freq, z * freq, seed + i * 17);
    freq *= 2.1;
    amp *= 0.5;
  }
  return val;
}

export function blockIndex(x: number, y: number, z: number): number {
  return x + z * WORLD_X + y * WORLD_X * WORLD_Z;
}

export function inBounds(x: number, y: number, z: number): boolean {
  return x >= 0 && x < WORLD_X && y >= 0 && y < WORLD_Y && z >= 0 && z < WORLD_Z;
}

export function getBlock(blocks: Uint8Array, x: number, y: number, z: number): BlockId {
  if (!inBounds(x, y, z)) return BlockId.Air;
  return blocks[blockIndex(x, y, z)] as BlockId;
}

export function setBlock(blocks: Uint8Array, x: number, y: number, z: number, id: BlockId): void {
  if (!inBounds(x, y, z)) return;
  blocks[blockIndex(x, y, z)] = id;
}

export function findSurfaceY(blocks: Uint8Array, x: number, z: number, maxScanY = WORLD_Y - 2): number {
  for (let y = maxScanY; y >= 1; y--) {
    const b = getBlock(blocks, x, y, z);
    if (b !== BlockId.Air && b !== BlockId.OakLeaves && b !== BlockId.Torch) {
      return y + 1;
    }
  }
  return 8;
}

function placeOakTree(blocks: Uint8Array, tx: number, ty: number, tz: number, height: number): void {
  for (let h = 0; h < height; h++) {
    setBlock(blocks, tx, ty + h, tz, BlockId.OakLog);
  }
  const crownBase = ty + height - 2;
  for (let dy = 0; dy <= 3; dy++) {
    const rad = dy === 3 ? 1 : 2;
    for (let dx = -rad; dx <= rad; dx++) {
      for (let dz = -rad; dz <= rad; dz++) {
        if (Math.abs(dx) === 2 && Math.abs(dz) === 2 && dy !== 1) continue;
        const bx = tx + dx;
        const by = crownBase + dy;
        const bz = tz + dz;
        if (getBlock(blocks, bx, by, bz) === BlockId.Air) {
          setBlock(blocks, bx, by, bz, BlockId.OakLeaves);
        }
      }
    }
  }
}

export function generateBiomeWorld(biome: BiomeId): BiomeWorldData {
  const blocks = new Uint8Array(WORLD_X * WORLD_Y * WORLD_Z);

  if (biome === 'forest') {
    const seed = 4201;
    for (let x = 0; x < WORLD_X; x++) {
      for (let z = 0; z < WORLD_Z; z++) {
        const distCenter = Math.hypot(x - 24, z - 24);
        const distBoss = Math.hypot(x - 39, z - 39);
        const edgeDist = Math.min(x, z, WORLD_X - 1 - x, WORLD_Z - 1 - z);
        const ridgeBoost = edgeDist < 4 ? (4 - edgeDist) * 1.4 : 0;

        let surfaceY = Math.round(7 + fbm2(x, z, seed) * 6 + ridgeBoost);
        if (distCenter < 7.5) surfaceY = 9;
        if (distBoss < 6.5) surfaceY = 10;
        surfaceY = Math.min(WORLD_Y - 8, Math.max(4, surfaceY));

        setBlock(blocks, x, 0, z, BlockId.Bedrock);
        for (let y = 1; y < surfaceY; y++) {
          if (y < surfaceY - 3) {
            const r = hash3(x, y, z, seed + 99);
            if (y <= 3 && r > 0.945) setBlock(blocks, x, y, z, BlockId.GoldOre);
            else if (y <= 5 && r > 0.895) setBlock(blocks, x, y, z, BlockId.IronOre);
            else if (r > 0.855) setBlock(blocks, x, y, z, BlockId.CoalOre);
            else setBlock(blocks, x, y, z, BlockId.Stone);
          } else {
            setBlock(blocks, x, y, z, BlockId.Dirt);
          }
        }
        setBlock(blocks, x, surfaceY, z, distBoss < 5.5 ? BlockId.StoneBrick : BlockId.Grass);
      }
    }

    // Central Forest Camp
    for (let dx = -3; dx <= 3; dx++) {
      for (let dz = -3; dz <= 3; dz++) {
        if (Math.abs(dx) === 3 && Math.abs(dz) === 3) continue;
        setBlock(blocks, 24 + dx, 9, 24 + dz, BlockId.Planks);
      }
    }
    setBlock(blocks, 22, 10, 22, BlockId.Workbench);
    setBlock(blocks, 21, 10, 24, BlockId.Torch);
    setBlock(blocks, 27, 10, 24, BlockId.Torch);
    setBlock(blocks, 24, 10, 21, BlockId.Lantern);

    // Surface Ore Boulders so players immediately see Coal & Iron veins!
    const boulderCoords = [
      [14, 15, BlockId.CoalOre],
      [15, 15, BlockId.CoalOre],
      [14, 16, BlockId.Stone],
      [33, 15, BlockId.IronOre],
      [34, 15, BlockId.IronOre],
      [33, 16, BlockId.CoalOre],
      [12, 33, BlockId.IronOre],
      [13, 34, BlockId.CoalOre],
      [29, 31, BlockId.GoldOre],
    ] as const;
    for (const [bx, bz, ore] of boulderCoords) {
      const sy = findSurfaceY(blocks, bx, bz);
      setBlock(blocks, bx, sy, bz, ore);
      setBlock(blocks, bx, sy + 1, bz, ore);
    }

    // Oak Trees around the forest (keep camp & boss arena clear)
    for (let x = 3; x < WORLD_X - 3; x += 4) {
      for (let z = 3; z < WORLD_Z - 3; z += 4) {
        const jx = x + Math.floor(hash2(x, z, 77) * 3) - 1;
        const jz = z + Math.floor(hash2(z, x, 88) * 3) - 1;
        if (Math.hypot(jx - 24, jz - 24) < 9.5) continue;
        if (Math.hypot(jx - 39, jz - 39) < 7.5) continue;
        if (Math.hypot(jx - 16, jz - 24) < 4) continue;
        if (Math.hypot(jx - 32, jz - 24) < 4) continue;
        if (hash2(jx, jz, 555) > 0.42) {
          const sy = findSurfaceY(blocks, jx, jz);
          placeOakTree(blocks, jx, sy, jz, 4 + Math.floor(hash2(jx, jz, 333) * 2));
        }
      }
    }

    // Boss Arena Ruins
    setBlock(blocks, 35, 11, 35, BlockId.StoneBrick);
    setBlock(blocks, 35, 12, 35, BlockId.Lantern);
    setBlock(blocks, 43, 11, 35, BlockId.StoneBrick);
    setBlock(blocks, 43, 12, 35, BlockId.Lantern);
    setBlock(blocks, 35, 11, 43, BlockId.StoneBrick);
    setBlock(blocks, 35, 12, 43, BlockId.Lantern);

    return {
      biome,
      blocks,
      playerSpawn: new THREE.Vector3(24.5, 10.5, 26.5),
      merchantSpawn: {
        id: 'forest_trader',
        pos: new THREE.Vector3(24.5, 10, 22.5),
        yaw: 0,
      },
      portals: [
        { targetBiome: 'underground', pos: new THREE.Vector3(17.5, findSurfaceY(blocks, 17, 24), 24.5), label: 'Жер асты үңгірі' },
        { targetBiome: 'space', pos: new THREE.Vector3(31.5, findSurfaceY(blocks, 31, 24), 24.5), label: 'Ғарыш порталы' },
      ],
      mobSpawns: [
        { type: 'slime', pos: new THREE.Vector3(15.5, findSurfaceY(blocks, 15, 16), 16.5) },
        { type: 'slime', pos: new THREE.Vector3(33.5, findSurfaceY(blocks, 33, 14), 14.5) },
        { type: 'slime', pos: new THREE.Vector3(14.5, findSurfaceY(blocks, 14, 34), 34.5) },
        { type: 'raider', pos: new THREE.Vector3(10.5, findSurfaceY(blocks, 10, 12), 12.5) },
        { type: 'raider', pos: new THREE.Vector3(36.5, findSurfaceY(blocks, 36, 12), 12.5) },
        { type: 'raider', pos: new THREE.Vector3(24.5, findSurfaceY(blocks, 24, 10), 10.5) },
      ],
      bossSpawn: {
        type: 'treant_boss',
        pos: new THREE.Vector3(39.5, 11, 39.5),
      },
    };
  }

  if (biome === 'underground') {
    const seed = 8802;
    for (let x = 0; x < WORLD_X; x++) {
      for (let z = 0; z < WORLD_Z; z++) {
        const distCenter = Math.hypot(x - 24, z - 24);
        const distBoss = Math.hypot(x - 38, z - 38);
        const edgeDist = Math.min(x, z, WORLD_X - 1 - x, WORLD_Z - 1 - z);
        const wallH = edgeDist < 3 ? 22 : 0;

        let floorY = Math.round(5 + fbm2(x, z, seed) * 4);
        if (distCenter < 7.5) floorY = 7;
        if (distBoss < 7) floorY = 7;

        const ceilingY = Math.round(22 - fbm2(x + 30, z + 30, seed + 5) * 4);

        setBlock(blocks, x, 0, z, BlockId.Bedrock);
        setBlock(blocks, x, WORLD_Y - 1, z, BlockId.Bedrock);

        for (let y = 1; y < WORLD_Y - 1; y++) {
          if (wallH > 0 || y <= floorY || y >= ceilingY) {
            const r = hash3(x, y, z, seed + 123);
            if (distBoss > 7 && y <= floorY && y >= floorY - 1 && r > 0.94 && distCenter > 9) {
              setBlock(blocks, x, y, z, BlockId.Magma);
            } else if (r > 0.955) {
              setBlock(blocks, x, y, z, BlockId.DiamondOre);
            } else if (r > 0.925) {
              setBlock(blocks, x, y, z, BlockId.RubyOre);
            } else if (r > 0.885) {
              setBlock(blocks, x, y, z, BlockId.GoldOre);
            } else if (r > 0.83) {
              setBlock(blocks, x, y, z, BlockId.IronOre);
            } else if (r > 0.79) {
              setBlock(blocks, x, y, z, BlockId.Obsidian);
            } else {
              setBlock(blocks, x, y, z, BlockId.Stone);
            }
          }
        }

        // Stalactites & exposed ore pillars
        if (distCenter > 8 && distBoss > 7 && edgeDist > 4 && hash2(x, z, 901) > 0.93) {
          const dropLen = 2 + Math.floor(hash2(x, z, 902) * 3);
          for (let d = 1; d <= dropLen; d++) {
            setBlock(blocks, x, ceilingY - d, z, d === dropLen ? BlockId.RubyOre : BlockId.Stone);
          }
        }
        if (distCenter > 9 && distBoss > 7 && edgeDist > 4 && hash2(x, z, 903) > 0.945) {
          setBlock(blocks, x, floorY + 1, z, BlockId.DiamondOre);
          setBlock(blocks, x, floorY + 2, z, BlockId.CrystalPillar);
        }
      }
    }

    // Blacksmith Safe Camp
    for (let dx = -3; dx <= 3; dx++) {
      for (let dz = -3; dz <= 3; dz++) {
        setBlock(blocks, 24 + dx, 7, 24 + dz, BlockId.StoneBrick);
      }
    }
    setBlock(blocks, 22, 8, 22, BlockId.Workbench);
    setBlock(blocks, 21, 8, 24, BlockId.Lantern);
    setBlock(blocks, 27, 8, 24, BlockId.Lantern);
    setBlock(blocks, 24, 8, 21, BlockId.Torch);

    // Boss Magma Arena floor
    for (let dx = -5; dx <= 5; dx++) {
      for (let dz = -5; dz <= 5; dz++) {
        const d = Math.hypot(dx, dz);
        if (d <= 5.5) {
          setBlock(blocks, 38 + dx, 7, 38 + dz, d > 4.2 ? BlockId.Magma : BlockId.Obsidian);
        }
      }
    }
    setBlock(blocks, 34, 8, 34, BlockId.Lantern);
    setBlock(blocks, 42, 8, 34, BlockId.Lantern);
    setBlock(blocks, 34, 8, 42, BlockId.Lantern);

    return {
      biome,
      blocks,
      playerSpawn: new THREE.Vector3(24.5, 8.5, 26.5),
      merchantSpawn: {
        id: 'underground_smith',
        pos: new THREE.Vector3(24.5, 8, 22.5),
        yaw: 0,
      },
      portals: [
        { targetBiome: 'forest', pos: new THREE.Vector3(17.5, findSurfaceY(blocks, 17, 24, 15), 24.5), label: 'Орман порталы' },
        { targetBiome: 'space', pos: new THREE.Vector3(31.5, findSurfaceY(blocks, 31, 24, 15), 24.5), label: 'Ғарыш порталы' },
      ],
      mobSpawns: [
        { type: 'beetle', pos: new THREE.Vector3(13.5, findSurfaceY(blocks, 13, 15, 15), 15.5) },
        { type: 'beetle', pos: new THREE.Vector3(33.5, findSurfaceY(blocks, 33, 13, 15), 13.5) },
        { type: 'beetle', pos: new THREE.Vector3(14.5, findSurfaceY(blocks, 14, 34, 15), 34.5) },
        { type: 'golem', pos: new THREE.Vector3(10.5, findSurfaceY(blocks, 10, 26, 15), 26.5) },
        { type: 'golem', pos: new THREE.Vector3(26.5, findSurfaceY(blocks, 26, 10, 15), 10.5) },
        { type: 'golem', pos: new THREE.Vector3(24.5, findSurfaceY(blocks, 24, 38, 15), 38.5) },
      ],
      bossSpawn: {
        type: 'magma_boss',
        pos: new THREE.Vector3(38.5, 8, 38.5),
      },
    };
  }

  // SPACE BIOME
  const seed = 9903;
  for (let x = 0; x < WORLD_X; x++) {
    for (let z = 0; z < WORLD_Z; z++) {
      const distCenter = Math.hypot(x - 24, z - 24);
      const distBoss = Math.hypot(x - 39, z - 39);
      const distWest = Math.hypot(x - 11, z - 24);
      const distNorth = Math.hypot(x - 24, z - 10);
      const distSouth = Math.hypot(x - 12, z - 37);

      const n = fbm2(x, z, seed);
      let topY = 0;
      let thickness = 4;

      // Connected Lunar Plateau + Asteroid Islands with cosmic bridges
      const onBridgeWest = Math.abs(z - 24) <= 2 && x >= 11 && x <= 24;
      const onBridgeNorth = Math.abs(x - 24) <= 2 && z >= 10 && z <= 24;
      const onBridgeBoss = Math.abs(x - z) <= 2.4 && x >= 24 && x <= 39;
      const onBridgeSouth = Math.abs(x - 12) <= 2 && z >= 24 && z <= 37;

      if (distCenter < 10.5) {
        topY = 9;
        thickness = 5;
      } else if (distBoss < 7.2) {
        topY = 11;
        thickness = 5;
      } else if (distWest < 6.5 || distNorth < 6.5 || distSouth < 5.5) {
        topY = Math.round(9 + n * 4);
        thickness = 4;
      } else if (onBridgeWest || onBridgeNorth || onBridgeBoss || onBridgeSouth) {
        topY = onBridgeBoss ? Math.round(9 + ((x - 24) / 15) * 2) : 9;
        thickness = 2;
      } else if (n > 0.58) {
        topY = Math.round(8 + n * 5);
        thickness = 3;
      }

      if (topY > 0) {
        for (let y = topY - thickness; y <= topY; y++) {
          if (y < 1) continue;
          const r = hash3(x, y, z, seed + 55);
          if (y === topY) {
            if (distCenter < 5) setBlock(blocks, x, y, z, BlockId.SpaceStone);
            else if (distBoss < 5.5) setBlock(blocks, x, y, z, BlockId.Obsidian);
            else setBlock(blocks, x, y, z, BlockId.MoonRock);
          } else if (r > 0.91) {
            setBlock(blocks, x, y, z, BlockId.AstralOre);
          } else if (r > 0.87) {
            setBlock(blocks, x, y, z, BlockId.DiamondOre);
          } else {
            setBlock(blocks, x, y, z, BlockId.SpaceStone);
          }
        }
      }
    }
  }

  // Space Observatory Deck
  for (let dx = -3; dx <= 3; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      if (Math.abs(dx) === 3 || Math.abs(dz) === 3) {
        setBlock(blocks, 24 + dx, 9, 24 + dz, BlockId.SpaceGlass);
      }
    }
  }
  setBlock(blocks, 22, 10, 22, BlockId.Workbench);
  setBlock(blocks, 21, 10, 24, BlockId.CrystalPillar);
  setBlock(blocks, 27, 10, 24, BlockId.CrystalPillar);
  setBlock(blocks, 24, 10, 21, BlockId.Lantern);

  // Astral Crystal outcrops on asteroid islands
  const crystalSpots = [
    [10, 22], [11, 26], [23, 9], [25, 11], [11, 36], [13, 38], [35, 39], [39, 35],
  ];
  for (const [cx, cz] of crystalSpots) {
    const sy = findSurfaceY(blocks, cx, cz);
    setBlock(blocks, cx, sy, cz, BlockId.AstralOre);
    setBlock(blocks, cx, sy + 1, cz, BlockId.CrystalPillar);
  }

  return {
    biome,
    blocks,
    playerSpawn: new THREE.Vector3(24.5, 10.5, 26.5),
    merchantSpawn: {
      id: 'space_trader',
      pos: new THREE.Vector3(24.5, 10, 22.5),
      yaw: 0,
    },
    portals: [
      { targetBiome: 'forest', pos: new THREE.Vector3(18.5, 10, 24.5), label: 'Орман порталы' },
      { targetBiome: 'underground', pos: new THREE.Vector3(30.5, 10, 24.5), label: 'Жер асты үңгірі' },
    ],
    mobSpawns: [
      { type: 'drone', pos: new THREE.Vector3(12.5, findSurfaceY(blocks, 12, 24), 24.5) },
      { type: 'drone', pos: new THREE.Vector3(24.5, findSurfaceY(blocks, 24, 11), 11.5) },
      { type: 'drone', pos: new THREE.Vector3(12.5, findSurfaceY(blocks, 12, 37), 37.5) },
      { type: 'trooper', pos: new THREE.Vector3(9.5, findSurfaceY(blocks, 9, 24), 24.5) },
      { type: 'trooper', pos: new THREE.Vector3(24.5, findSurfaceY(blocks, 24, 8), 8.5) },
      { type: 'trooper', pos: new THREE.Vector3(12.5, findSurfaceY(blocks, 12, 39), 39.5) },
    ],
    bossSpawn: {
      type: 'overlord_boss',
      pos: new THREE.Vector3(39.5, 12, 39.5),
    },
  };
}

interface FaceSpec {
  dir: [number, number, number];
  corners: Array<[number, number, number]>;
  normal: [number, number, number];
  faceType: 'top' | 'bottom' | 'side';
  shade: number;
}

const FACES: FaceSpec[] = [
  {
    // +Y Top
    dir: [0, 1, 0],
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    normal: [0, 1, 0],
    faceType: 'top',
    shade: 1.0,
  },
  {
    // -Y Bottom
    dir: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    normal: [0, -1, 0],
    faceType: 'bottom',
    shade: 0.58,
  },
  {
    // +X Right
    dir: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    normal: [1, 0, 0],
    faceType: 'side',
    shade: 0.8,
  },
  {
    // -X Left
    dir: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    normal: [-1, 0, 0],
    faceType: 'side',
    shade: 0.78,
  },
  {
    // +Z Front
    dir: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    normal: [0, 0, 1],
    faceType: 'side',
    shade: 0.88,
  },
  {
    // -Z Back
    dir: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    normal: [0, 0, -1],
    faceType: 'side',
    shade: 0.86,
  },
];

const QUAD_UVS: Array<[number, number]> = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

function isSolidOpaque(id: BlockId): boolean {
  if (id === BlockId.Air) return false;
  const meta = BLOCK_META[id];
  return !meta.transparent && !meta.isDecorProp;
}

export function buildChunkGeometry(
  blocks: Uint8Array,
  cx: number,
  cz: number
): { opaqueGeo: THREE.BufferGeometry; transGeo: THREE.BufferGeometry } {
  const opPos: number[] = [];
  const opNorm: number[] = [];
  const opUv: number[] = [];
  const opCol: number[] = [];
  const opIdx: number[] = [];

  const trPos: number[] = [];
  const trNorm: number[] = [];
  const trUv: number[] = [];
  const trCol: number[] = [];
  const trIdx: number[] = [];

  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const tileSize = 1 / ATLAS_GRID;
  const pad = 0.0015; // slight UV inset to prevent atlas bleeding

  for (let y = 0; y < WORLD_Y; y++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const x = x0 + lx;
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const z = z0 + lz;
        const id = getBlock(blocks, x, y, z);
        if (id === BlockId.Air) continue;
        const meta = BLOCK_META[id];
        if (meta.isDecorProp) continue; // rendered as 3D composite props

        const isTrans = Boolean(meta.transparent);
        const pos = isTrans ? trPos : opPos;
        const norm = isTrans ? trNorm : opNorm;
        const uv = isTrans ? trUv : opUv;
        const col = isTrans ? trCol : opCol;
        const idx = isTrans ? trIdx : opIdx;

        for (const f of FACES) {
          const nx = x + f.dir[0];
          const ny = y + f.dir[1];
          const nz = z + f.dir[2];
          const neighbor = getBlock(blocks, nx, ny, nz);

          if (isTrans) {
            if (neighbor === id || isSolidOpaque(neighbor)) continue;
          } else {
            if (isSolidOpaque(neighbor)) continue;
          }

          const tile = getBlockTile(id, f.faceType);
          const tx = tile % ATLAS_GRID;
          const ty = Math.floor(tile / ATLAS_GRID);
          const uMin = tx * tileSize + pad;
          const uMax = (tx + 1) * tileSize - pad;
          // Canvas Y=0 is top, WebGL texture V=1 is top
          const vMax = 1 - ty * tileSize - pad;
          const vMin = 1 - (ty + 1) * tileSize + pad;

          const baseVertex = pos.length / 3;
          for (let i = 0; i < 4; i++) {
            const c = f.corners[i];
            pos.push(x + c[0], y + c[1], z + c[2]);
            norm.push(f.normal[0], f.normal[1], f.normal[2]);
            const quv = QUAD_UVS[i];
            uv.push(quv[0] === 0 ? uMin : uMax, quv[1] === 0 ? vMin : vMax);
            col.push(f.shade, f.shade, f.shade);
          }

          idx.push(baseVertex, baseVertex + 1, baseVertex + 2, baseVertex, baseVertex + 2, baseVertex + 3);
        }
      }
    }
  }

  const opaqueGeo = new THREE.BufferGeometry();
  opaqueGeo.setAttribute('position', new THREE.Float32BufferAttribute(opPos, 3));
  opaqueGeo.setAttribute('normal', new THREE.Float32BufferAttribute(opNorm, 3));
  opaqueGeo.setAttribute('uv', new THREE.Float32BufferAttribute(opUv, 2));
  opaqueGeo.setAttribute('color', new THREE.Float32BufferAttribute(opCol, 3));
  opaqueGeo.setIndex(opIdx);
  opaqueGeo.computeBoundingSphere();

  const transGeo = new THREE.BufferGeometry();
  transGeo.setAttribute('position', new THREE.Float32BufferAttribute(trPos, 3));
  transGeo.setAttribute('normal', new THREE.Float32BufferAttribute(trNorm, 3));
  transGeo.setAttribute('uv', new THREE.Float32BufferAttribute(trUv, 2));
  transGeo.setAttribute('color', new THREE.Float32BufferAttribute(trCol, 3));
  transGeo.setIndex(trIdx);
  transGeo.computeBoundingSphere();

  return { opaqueGeo, transGeo };
}

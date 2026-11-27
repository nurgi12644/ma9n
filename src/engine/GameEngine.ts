import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BIOMES,
  BLOCK_META,
  ITEMS,
  MERCHANTS,
  MOB_CONFIGS,
  RECIPES,
} from '../data/items';
import {
  ActiveModal,
  BiomeId,
  BlockId,
  BossHudState,
  GameScreen,
  HudSnapshot,
  InventorySlot,
  MobType,
  SkinId,
  TargetInfo,
} from '../types/game';
import { soundEngine } from './audio';
import {
  createDecorProp,
  createHeldItemMesh,
  createMerchantModel,
  createMobModel,
  createPlayerModel,
  createPortalModel,
} from './models';
import { AtlasBundle, createBlockAtlas } from './textures';
import {
  BiomeWorldData,
  buildChunkGeometry,
  CHUNKS_X,
  CHUNKS_Z,
  CHUNK_SIZE,
  findSurfaceY,
  generateBiomeWorld,
  getBlock,
  inBounds,
  setBlock,
  WORLD_X,
  WORLD_Y,
  WORLD_Z,
} from './worldGen';

interface ChunkRenderNode {
  opaqueMesh: THREE.Mesh;
  transMesh: THREE.Mesh;
}

interface MobEntity {
  id: number;
  type: MobType;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  spawnPos: THREE.Vector3;
  hitFlashTimer: number;
  windupTimer: number;
  attackCooldown: number;
  wanderAngle: number;
  wanderTimer: number;
  isBoss: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

interface Projectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fromPlayer: boolean;
  damage: number;
  life: number;
  active: boolean;
}

interface BiomeRuntime {
  data: BiomeWorldData;
  mobs: MobEntity[];
  bossDefeated: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onToast: (text: string, tone: 'info' | 'loot' | 'warn' | 'boss') => void;
  onOpenMerchant: (merchantId: string) => void;
  onToggleModal: (modal: ActiveModal) => void;
  onScreenChange: (screen: GameScreen) => void;
}

// Module-scope reusable math helpers (Zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private atlas!: AtlasBundle;
  private isSoftwareGl = false;

  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private playerLight!: THREE.PointLight;
  private starsPoints!: THREE.Points;
  private outerGroundMesh!: THREE.Mesh;

  private worldGroup = new THREE.Group();
  private entitiesGroup = new THREE.Group();
  private decorGroup = new THREE.Group();
  private decorProps = new Map<string, THREE.Group>();
  private chunks: ChunkRenderNode[][] = [];

  private playerModel!: THREE.Group;
  private viewModelGroup = new THREE.Group();
  private targetBoxMesh!: THREE.LineSegments;

  private merchantMeshes: Array<{ id: string; group: THREE.Group; pos: THREE.Vector3 }> = [];
  private portalMeshes: Array<{ targetBiome: BiomeId; group: THREE.Group; pos: THREE.Vector3; label: string }> = [];
  private particles: Particle[] = [];
  private projectiles: Projectile[] = [];

  private biomeRuntimes = new Map<BiomeId, BiomeRuntime>();
  private currentBiome: BiomeId = 'forest';

  // Game & UI state
  private screen: GameScreen = 'menu';
  private activeModal: ActiveModal = 'none';
  private skinId: SkinId = 'explorer';
  private isThirdPerson = false;

  // Player state
  private playerPos = new THREE.Vector3(24.5, 11, 26.5);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI;
  private playerPitch = -0.1;
  private onGround = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private hp = 100;
  private maxHp = 100;
  private coins = 35;
  private score = 0;
  private kills = 0;
  private equippedArmorId: string | null = null;
  private selectedHotbarIndex = 0;
  private hotbar: Array<InventorySlot | null> = new Array(9).fill(null);
  private inventory: InventorySlot[] = [];

  // Input state
  private keys: Record<string, boolean> = {};
  private mouseLeftDown = false;
  private mouseDragLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private isPointerLocked = false;

  // Action timers & feel
  private mineProgress = 0;
  private mineTargetKey = '';
  private attackCooldown = 0;
  private swingTimer = 0;
  private hurtCooldown = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private portalCooldown = 0;
  private menuOrbitAngle = 0.6;
  private hudSyncTimer = 0;
  private mobIdCounter = 1;

  // Loop management
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Raycast cache
  private targetedBlock: { x: number; y: number; z: number; nx: number; ny: number; nz: number; blockId: BlockId } | null = null;
  private currentTarget: TargetInfo = { type: 'none', label: '' };

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.initRendererAndScene();
    this.initParticleAndProjectilePools();
    this.initStarterInventory();
    this.initAllBiomes();
    this.loadBiomeScene('forest', true);
    this.rebuildPlayerVisuals();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitHud();
    this.startLoop();
  }

  private detectSoftwareGl(): boolean {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (this.container.clientWidth || window.innerWidth) / (this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(72, aspect, 0.1, 180);
    this.scene.add(this.camera);

    // Viewmodel attached to camera for crisp 1st-person tool/weapon feel
    this.viewModelGroup.position.set(0.46, -0.38, -0.62);
    this.camera.add(this.viewModelGroup);

    // Lighting rig (Warm key + Cool Hemisphere + Rim + Player light)
    this.hemiLight = new THREE.HemisphereLight(0x9bd7ff, 0x3b4d2b, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
    this.keyLight.position.set(42, 48, 34);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 110;
    const d = 28;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.keyLight.target.position.set(24, 8, 24);
    this.scene.add(this.keyLight, this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x8ecae6, 0.42);
    this.rimLight.position.set(-20, 26, -24);
    this.scene.add(this.rimLight);

    this.playerLight = new THREE.PointLight(0xffdca8, 0.8, 16, 1.5);
    this.scene.add(this.playerLight);

    // Horizon skirt floor so world blends naturally into fog
    const outerGeo = new THREE.PlaneGeometry(240, 240);
    outerGeo.rotateX(-Math.PI / 2);
    this.outerGroundMesh = new THREE.Mesh(
      outerGeo,
      new THREE.MeshStandardMaterial({ color: 0x355e2b, roughness: 0.95 })
    );
    this.outerGroundMesh.position.set(24, 4.2, 24);
    this.outerGroundMesh.receiveShadow = true;
    this.scene.add(this.outerGroundMesh);

    // Starfield for Space biome
    const starCount = 650;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 75 + Math.random() * 35;
      starPos[i * 3] = 24 + r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = 12 + r * Math.cos(phi);
      starPos[i * 3 + 2] = 24 + r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starsPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xe0e7ff, size: 0.48, sizeAttenuation: true })
    );
    this.starsPoints.visible = false;
    this.scene.add(this.starsPoints);

    // Block target highlight wireframe
    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01));
    this.targetBoxMesh = new THREE.LineSegments(
      boxEdges,
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
    );
    this.targetBoxMesh.visible = false;
    this.scene.add(this.targetBoxMesh);

    this.atlas = createBlockAtlas(this.renderer.capabilities.getMaxAnisotropy());
    this.scene.add(this.worldGroup, this.decorGroup, this.entitiesGroup);
  }

  private initParticleAndProjectilePools(): void {
    const pGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    for (let i = 0; i < 64; i++) {
      const mesh = new THREE.Mesh(pGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, vel: new THREE.Vector3(), life: 0, maxLife: 0.5, active: false });
    }

    const projGeo = new THREE.OctahedronGeometry(0.18, 0);
    for (let i = 0; i < 24; i++) {
      const mesh = new THREE.Mesh(
        projGeo,
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x38bdf8,
          emissiveIntensity: 1.8,
        })
      );
      mesh.visible = false;
      this.scene.add(mesh);
      this.projectiles.push({
        mesh,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        fromPlayer: true,
        damage: 20,
        life: 0,
        active: false,
      });
    }
  }

  private initStarterInventory(): void {
    this.hotbar = new Array(9).fill(null);
    this.inventory = [];
    this.addItem('pickaxe_wood', 1);
    this.addItem('sword_wood', 1);
    this.addItem('decor_torch', 6);
    this.addItem('apple', 4);
    this.addItem('block_planks', 12);
    this.addItem('decor_stone_brick', 8);
  }

  private initAllBiomes(): void {
    const ids: BiomeId[] = ['forest', 'underground', 'space'];
    for (const id of ids) {
      const data = generateBiomeWorld(id);
      const mobs: MobEntity[] = [];
      for (const ms of data.mobSpawns) {
        mobs.push(this.createMobEntity(ms.type, ms.pos, false));
      }
      mobs.push(this.createMobEntity(data.bossSpawn.type, data.bossSpawn.pos, true));
      this.biomeRuntimes.set(id, { data, mobs, bossDefeated: false });
    }
  }

  private createMobEntity(type: MobType, spawnPos: THREE.Vector3, isBoss: boolean): MobEntity {
    const cfg = MOB_CONFIGS[type];
    const mesh = createMobModel(type);
    mesh.position.copy(spawnPos);
    return {
      id: this.mobIdCounter++,
      type,
      mesh,
      pos: spawnPos.clone(),
      vel: new THREE.Vector3(),
      yaw: Math.random() * Math.PI * 2,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      alive: true,
      respawnTimer: 0,
      spawnPos: spawnPos.clone(),
      hitFlashTimer: 0,
      windupTimer: 0,
      attackCooldown: 0.8,
      wanderAngle: Math.random() * Math.PI * 2,
      wanderTimer: 1 + Math.random() * 2,
      isBoss,
    };
  }

  private loadBiomeScene(biome: BiomeId, resetToSpawn = true): void {
    this.currentBiome = biome;
    const rt = this.biomeRuntimes.get(biome)!;
    const meta = BIOMES[biome];

    // Sky, Fog, Lights
    this.scene.background = new THREE.Color(meta.skyColor);
    this.scene.fog = new THREE.FogExp2(meta.fogColor, biome === 'forest' ? 0.014 : biome === 'underground' ? 0.025 : 0.011);

    if (biome === 'forest') {
      this.hemiLight.color.setHex(0x9bd7ff);
      this.hemiLight.groundColor.setHex(0x3b4d2b);
      this.hemiLight.intensity = 0.78;
      this.keyLight.color.setHex(0xfff1d6);
      this.keyLight.intensity = 1.45;
      this.playerLight.intensity = 0.45;
      this.outerGroundMesh.visible = true;
      (this.outerGroundMesh.material as THREE.MeshStandardMaterial).color.setHex(0x3a6e2d);
      this.outerGroundMesh.position.y = 4.2;
      this.starsPoints.visible = false;
    } else if (biome === 'underground') {
      this.hemiLight.color.setHex(0x6d4c7d);
      this.hemiLight.groundColor.setHex(0x2a1410);
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.setHex(0xffb48a);
      this.keyLight.intensity = 0.95;
      this.playerLight.color.setHex(0xffc978);
      this.playerLight.intensity = 2.6;
      this.outerGroundMesh.visible = false;
      this.starsPoints.visible = false;
    } else {
      this.hemiLight.color.setHex(0x818cf8);
      this.hemiLight.groundColor.setHex(0x1e1b4b);
      this.hemiLight.intensity = 0.76;
      this.keyLight.color.setHex(0xdbeafe);
      this.keyLight.intensity = 1.35;
      this.playerLight.color.setHex(0xa78bfa);
      this.playerLight.intensity = 1.6;
      this.outerGroundMesh.visible = false;
      this.starsPoints.visible = true;
    }

    // Clear old chunk meshes
    for (const row of this.chunks) {
      for (const c of row) {
        c.opaqueMesh.geometry.dispose();
        c.transMesh.geometry.dispose();
        this.worldGroup.remove(c.opaqueMesh, c.transMesh);
      }
    }
    this.chunks = [];

    for (let cx = 0; cx < CHUNKS_X; cx++) {
      const row: ChunkRenderNode[] = [];
      for (let cz = 0; cz < CHUNKS_Z; cz++) {
        const { opaqueGeo, transGeo } = buildChunkGeometry(rt.data.blocks, cx, cz);
        const opaqueMesh = new THREE.Mesh(opaqueGeo, this.atlas.opaqueMaterial);
        opaqueMesh.castShadow = !this.isSoftwareGl;
        opaqueMesh.receiveShadow = true;
        const transMesh = new THREE.Mesh(transGeo, this.atlas.transparentMaterial);
        transMesh.receiveShadow = true;
        this.worldGroup.add(opaqueMesh, transMesh);
        row.push({ opaqueMesh, transMesh });
      }
      this.chunks.push(row);
    }

    // Rebuild decor props
    this.decorGroup.clear();
    this.decorProps.clear();
    for (let y = 0; y < WORLD_Y; y++) {
      for (let x = 0; x < WORLD_X; x++) {
        for (let z = 0; z < WORLD_Z; z++) {
          const b = getBlock(rt.data.blocks, x, y, z);
          if (BLOCK_META[b].isDecorProp) {
            this.spawnDecorPropMesh(x, y, z, b);
          }
        }
      }
    }

    // Entities: Merchant, Portals, Mobs
    this.entitiesGroup.clear();
    this.merchantMeshes = [];
    this.portalMeshes = [];

    const mMesh = createMerchantModel(rt.data.merchantSpawn.id);
    mMesh.position.copy(rt.data.merchantSpawn.pos);
    mMesh.rotation.y = rt.data.merchantSpawn.yaw;
    this.entitiesGroup.add(mMesh);
    this.merchantMeshes.push({
      id: rt.data.merchantSpawn.id,
      group: mMesh,
      pos: rt.data.merchantSpawn.pos.clone(),
    });

    for (const p of rt.data.portals) {
      const pMesh = createPortalModel(p.targetBiome);
      pMesh.position.copy(p.pos);
      this.entitiesGroup.add(pMesh);
      this.portalMeshes.push({
        targetBiome: p.targetBiome,
        group: pMesh,
        pos: p.pos.clone(),
        label: p.label,
      });
    }

    for (const mob of rt.mobs) {
      if (mob.alive) {
        this.entitiesGroup.add(mob.mesh);
      }
    }

    if (resetToSpawn) {
      this.playerPos.copy(rt.data.playerSpawn);
      this.playerVel.set(0, 0, 0);
      this.playerYaw = Math.PI;
      this.playerPitch = -0.06;
    }

    // Clear active projectiles
    for (const pr of this.projectiles) {
      pr.active = false;
      pr.mesh.visible = false;
    }
  }

  private spawnDecorPropMesh(x: number, y: number, z: number, blockId: BlockId): void {
    const key = `${x},${y},${z}`;
    const existing = this.decorProps.get(key);
    if (existing) this.decorGroup.remove(existing);
    const prop = createDecorProp(blockId);
    prop.position.set(x + 0.5, y, z + 0.5);
    this.decorGroup.add(prop);
    this.decorProps.set(key, prop);
  }

  private rebuildChunkAt(bx: number, bz: number): void {
    const cx = Math.floor(bx / CHUNK_SIZE);
    const cz = Math.floor(bz / CHUNK_SIZE);
    const rt = this.biomeRuntimes.get(this.currentBiome)!;

    const toRebuild = new Set<string>([`${cx},${cz}`]);
    if (bx % CHUNK_SIZE === 0 && cx > 0) toRebuild.add(`${cx - 1},${cz}`);
    if (bx % CHUNK_SIZE === CHUNK_SIZE - 1 && cx < CHUNKS_X - 1) toRebuild.add(`${cx + 1},${cz}`);
    if (bz % CHUNK_SIZE === 0 && cz > 0) toRebuild.add(`${cx},${cz - 1}`);
    if (bz % CHUNK_SIZE === CHUNK_SIZE - 1 && cz < CHUNKS_Z - 1) toRebuild.add(`${cx},${cz + 1}`);

    for (const k of toRebuild) {
      const [rx, rz] = k.split(',').map(Number);
      const node = this.chunks[rx]?.[rz];
      if (!node) continue;
      const { opaqueGeo, transGeo } = buildChunkGeometry(rt.data.blocks, rx, rz);
      node.opaqueMesh.geometry.dispose();
      node.transMesh.geometry.dispose();
      node.opaqueMesh.geometry = opaqueGeo;
      node.transMesh.geometry = transGeo;
    }
  }

  private rebuildPlayerVisuals(): void {
    if (this.playerModel) {
      this.scene.remove(this.playerModel);
    }
    const heldId = this.getHeldItemId();
    this.playerModel = createPlayerModel(this.skinId, this.equippedArmorId, heldId);
    this.playerModel.position.copy(this.playerPos);
    this.scene.add(this.playerModel);

    // Update 1st-person viewmodel
    this.viewModelGroup.clear();
    const vm = createHeldItemMesh(heldId);
    vm.rotation.set(-0.35, -0.3, 0.2);
    this.viewModelGroup.add(vm);
  }

  // --- Public API for React UI ---

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen !== 'playing' && document.pointerLockElement) {
      document.exitPointerLock();
    }
    if (screen === 'playing' && this.activeModal === 'none') {
      this.playerModel.visible = this.isThirdPerson;
      this.viewModelGroup.visible = !this.isThirdPerson;
    } else {
      this.playerModel.visible = true;
      this.viewModelGroup.visible = false;
    }
    this.emitHud();
  }

  public setModal(modal: ActiveModal): void {
    this.activeModal = modal;
    if (modal !== 'none' && document.pointerLockElement) {
      document.exitPointerLock();
    }
    if (this.screen === 'playing' && modal === 'none') {
      this.playerModel.visible = this.isThirdPerson;
      this.viewModelGroup.visible = !this.isThirdPerson;
    }
    this.emitHud();
  }

  public setSkin(skinId: SkinId): void {
    this.skinId = skinId;
    this.rebuildPlayerVisuals();
    this.emitHud();
  }

  public travelToBiome(biome: BiomeId): void {
    if (biome === this.currentBiome) return;
    soundEngine.playPortal();
    this.loadBiomeScene(biome, true);
    this.callbacks.onToast(`${BIOMES[biome].name} аймағына өттіңіз!`, 'info');
    this.emitHud();
  }

  public selectHotbar(index: number): void {
    if (index < 0 || index > 8) return;
    this.selectedHotbarIndex = index;
    this.rebuildPlayerVisuals();
    this.emitHud();
  }

  public equipArmor(itemId: string): void {
    const item = ITEMS[itemId];
    if (!item || item.category !== 'armor') return;
    const prevBonus = this.equippedArmorId ? ITEMS[this.equippedArmorId]?.maxHpBonus || 0 : 0;
    const nextBonus = item.maxHpBonus || 0;
    this.equippedArmorId = itemId;
    this.maxHp = 100 + nextBonus;
    this.hp = Math.min(this.maxHp, this.hp + Math.max(0, nextBonus - prevBonus));
    this.rebuildPlayerVisuals();
    soundEngine.playCraft();
    this.callbacks.onToast(`${item.name} киілді!`, 'info');
    this.emitHud();
  }

  public craftRecipe(recipeId: string): boolean {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    for (const ing of recipe.ingredients) {
      if (this.getItemCount(ing.itemId) < ing.count) {
        this.callbacks.onToast('Ресурстар жеткіліксіз!', 'warn');
        return false;
      }
    }
    for (const ing of recipe.ingredients) {
      this.consumeItem(ing.itemId, ing.count);
    }
    this.addItem(recipe.resultId, recipe.resultCount);
    const crafted = ITEMS[recipe.resultId];
    if (crafted.category === 'armor') {
      this.equipArmor(crafted.id);
    }
    soundEngine.playCraft();
    this.score += 15;
    this.callbacks.onToast(`Жасалды: ${crafted.name} x${recipe.resultCount}`, 'loot');
    this.rebuildPlayerVisuals();
    this.emitHud();
    return true;
  }

  public buyMerchantOffer(merchantId: string, offerId: string): boolean {
    const merchant = MERCHANTS[merchantId];
    if (!merchant) return false;
    const offer = merchant.offers.find((o) => o.id === offerId);
    if (!offer) return false;
    if (this.coins < offer.price) {
      this.callbacks.onToast('Монета жеткіліксіз!', 'warn');
      return false;
    }
    this.coins -= offer.price;
    this.addItem(offer.itemId, offer.count);
    const item = ITEMS[offer.itemId];
    if (item.category === 'armor') {
      this.equipArmor(item.id);
    }
    soundEngine.playCoin();
    this.callbacks.onToast(`Сатып алынды: ${item.name} x${offer.count}`, 'loot');
    this.rebuildPlayerVisuals();
    this.emitHud();
    return true;
  }

  public sellInventoryItem(itemId: string, count = 1): boolean {
    const item = ITEMS[itemId];
    if (!item || this.getItemCount(itemId) < count) return false;
    this.consumeItem(itemId, count);
    const earned = item.sellPrice * count;
    this.coins += earned;
    soundEngine.playCoin();
    this.callbacks.onToast(`+${earned} монета (${item.name})`, 'loot');
    this.rebuildPlayerVisuals();
    this.emitHud();
    return true;
  }

  public respawnPlayer(): void {
    const rt = this.biomeRuntimes.get(this.currentBiome)!;
    this.hp = this.maxHp;
    this.playerPos.copy(rt.data.playerSpawn);
    this.playerVel.set(0, 0, 0);
    this.screen = 'playing';
    this.activeModal = 'none';
    this.callbacks.onScreenChange('playing');
    this.callbacks.onToggleModal('none');
    this.emitHud();
  }

  public resetWorld(): void {
    this.hp = 100;
    this.maxHp = 100;
    this.coins = 35;
    this.score = 0;
    this.kills = 0;
    this.equippedArmorId = null;
    this.initStarterInventory();
    this.initAllBiomes();
    this.loadBiomeScene('forest', true);
    this.rebuildPlayerVisuals();
    this.emitHud();
  }

  public toggleCameraMode(): void {
    this.isThirdPerson = !this.isThirdPerson;
    this.playerModel.visible = this.isThirdPerson || this.screen !== 'playing';
    this.viewModelGroup.visible = !this.isThirdPerson && this.screen === 'playing';
    this.emitHud();
  }

  public requestPointerLock(): void {
    if (this.screen === 'playing' && this.activeModal === 'none') {
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Fallback drag look remains active
      }
    }
  }

  // --- Inventory helpers ---

  private getHeldItemId(): string | null {
    return this.hotbar[this.selectedHotbarIndex]?.itemId || null;
  }

  private getItemCount(itemId: string): number {
    let total = 0;
    for (const s of this.hotbar) if (s && s.itemId === itemId) total += s.count;
    for (const s of this.inventory) if (s.itemId === itemId) total += s.count;
    return total;
  }

  private addItem(itemId: string, count: number): void {
    const def = ITEMS[itemId];
    if (!def || count <= 0) return;
    let rem = count;

    // 1. Stack in hotbar
    for (const s of this.hotbar) {
      if (s && s.itemId === itemId && s.count < def.maxStack) {
        const add = Math.min(rem, def.maxStack - s.count);
        s.count += add;
        rem -= add;
        if (rem <= 0) return;
      }
    }
    // 2. Stack in inventory
    for (const s of this.inventory) {
      if (s.itemId === itemId && s.count < def.maxStack) {
        const add = Math.min(rem, def.maxStack - s.count);
        s.count += add;
        rem -= add;
        if (rem <= 0) return;
      }
    }
    // 3. Empty hotbar slot
    for (let i = 0; i < 9 && rem > 0; i++) {
      if (!this.hotbar[i]) {
        const add = Math.min(rem, def.maxStack);
        this.hotbar[i] = { itemId, count: add };
        rem -= add;
      }
    }
    // 4. Push to inventory
    while (rem > 0) {
      const add = Math.min(rem, def.maxStack);
      this.inventory.push({ itemId, count: add });
      rem -= add;
    }
  }

  private consumeItem(itemId: string, count: number): void {
    let rem = count;
    for (let i = 0; i < 9 && rem > 0; i++) {
      const s = this.hotbar[i];
      if (s && s.itemId === itemId) {
        const take = Math.min(rem, s.count);
        s.count -= take;
        rem -= take;
        if (s.count <= 0) this.hotbar[i] = null;
      }
    }
    for (let i = this.inventory.length - 1; i >= 0 && rem > 0; i--) {
      const s = this.inventory[i];
      if (s.itemId === itemId) {
        const take = Math.min(rem, s.count);
        s.count -= take;
        rem -= take;
        if (s.count <= 0) this.inventory.splice(i, 1);
      }
    }
  }

  // --- Events ---

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys[e.code] = true;

    if (e.code === 'Escape') {
      if (this.screen === 'playing') {
        if (this.activeModal !== 'none') {
          this.setModal('none');
          this.callbacks.onToggleModal('none');
        } else {
          this.setScreen('paused');
          this.callbacks.onScreenChange('paused');
        }
      } else if (this.screen === 'paused') {
        this.setScreen('playing');
        this.callbacks.onScreenChange('playing');
      }
      return;
    }

    if (this.screen !== 'playing') return;

    if (e.code === 'KeyE') {
      const next = this.activeModal === 'craft' ? 'none' : 'craft';
      this.setModal(next);
      this.callbacks.onToggleModal(next);
      return;
    }
    if (e.code === 'KeyM') {
      const next = this.activeModal === 'biomes' ? 'none' : 'biomes';
      this.setModal(next);
      this.callbacks.onToggleModal(next);
      return;
    }
    if (e.code === 'KeyK') {
      const next = this.activeModal === 'skins' ? 'none' : 'skins';
      this.setModal(next);
      this.callbacks.onToggleModal(next);
      return;
    }

    if (this.activeModal !== 'none') return;

    if (e.code === 'Space') {
      this.jumpBufferTimer = 0.14;
    }
    if (e.code === 'F5') {
      e.preventDefault();
      this.toggleCameraMode();
    }
    if (e.code === 'KeyF') {
      this.handleInteract();
    }
    if (e.code === 'KeyQ') {
      this.handleUseOrPlace();
    }
    if (e.code.startsWith('Digit')) {
      const n = Number(e.code.replace('Digit', ''));
      if (n >= 1 && n <= 9) {
        this.selectHotbar(n - 1);
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private onBlur = (): void => {
    this.keys = {};
    this.mouseLeftDown = false;
    this.mouseDragLook = false;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.screen !== 'playing' || this.activeModal !== 'none') return;

    if (e.button === 0) {
      if (!this.isPointerLocked) {
        this.requestPointerLock();
        this.mouseDragLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
      this.mouseLeftDown = true;
      this.triggerAttackOrMineClick();
    } else if (e.button === 2) {
      this.handleUseOrPlace();
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseLeftDown = false;
      this.mouseDragLook = false;
      this.mineProgress = 0;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.screen !== 'playing' || this.activeModal !== 'none') return;
    if (this.isPointerLocked) {
      this.playerYaw -= e.movementX * 0.0024;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - e.movementY * 0.0024, -1.42, 1.42);
    } else if (this.mouseDragLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.playerYaw -= dx * 0.0045;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * 0.0045, -1.42, 1.42);
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.screen !== 'playing' || this.activeModal !== 'none') return;
    const dir = e.deltaY > 0 ? 1 : -1;
    this.selectHotbar((this.selectedHotbarIndex + dir + 9) % 9);
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onPointerLockChange = (): void => {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('contextmenu', this.onContextMenu);
  }

  // --- Gameplay Actions ---

  private handleInteract(): void {
    if (this.currentTarget.type === 'merchant' && this.currentTarget.merchantId) {
      this.setModal('shop');
      this.callbacks.onOpenMerchant(this.currentTarget.merchantId);
      return;
    }
    if (this.currentTarget.type === 'portal' && this.currentTarget.portalBiome) {
      this.travelToBiome(this.currentTarget.portalBiome);
      return;
    }
    if (this.targetedBlock && this.targetedBlock.blockId === BlockId.Workbench) {
      this.setModal('craft');
      this.callbacks.onToggleModal('craft');
    }
  }

  private handleUseOrPlace(): void {
    // Check if looking at merchant first
    if (this.currentTarget.type === 'merchant' && this.currentTarget.merchantId) {
      this.setModal('shop');
      this.callbacks.onOpenMerchant(this.currentTarget.merchantId);
      return;
    }
    if (this.targetedBlock && this.targetedBlock.blockId === BlockId.Workbench) {
      this.setModal('craft');
      this.callbacks.onToggleModal('craft');
      return;
    }

    const heldId = this.getHeldItemId();
    if (!heldId) return;
    const item = ITEMS[heldId];
    if (!item) return;

    // Consumable healing
    if (item.category === 'consumable' && item.healAmount) {
      if (this.hp >= this.maxHp) {
        this.callbacks.onToast('Денсаулығыңыз толық!', 'info');
        return;
      }
      this.hp = Math.min(this.maxHp, this.hp + item.healAmount);
      this.consumeItem(heldId, 1);
      soundEngine.playCraft();
      this.spawnParticles(this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x4ade80, 10);
      this.callbacks.onToast(`+${item.healAmount} HP қалпына келді!`, 'loot');
      this.rebuildPlayerVisuals();
      this.emitHud();
      return;
    }

    // Equip armor directly from hotbar
    if (item.category === 'armor') {
      this.equipArmor(item.id);
      return;
    }

    // Place block or decor
    if (item.blockId !== undefined && this.targetedBlock) {
      const px = this.targetedBlock.x + this.targetedBlock.nx;
      const py = this.targetedBlock.y + this.targetedBlock.ny;
      const pz = this.targetedBlock.z + this.targetedBlock.nz;
      if (!inBounds(px, py, pz)) return;

      // Prevent placing block directly inside player's body
      const overlapsPlayer =
        Math.abs(px + 0.5 - this.playerPos.x) < 0.75 &&
        Math.abs(pz + 0.5 - this.playerPos.z) < 0.75 &&
        py >= Math.floor(this.playerPos.y) &&
        py <= Math.floor(this.playerPos.y + 1.7);
      if (overlapsPlayer) return;

      const rt = this.biomeRuntimes.get(this.currentBiome)!;
      if (getBlock(rt.data.blocks, px, py, pz) !== BlockId.Air) return;

      setBlock(rt.data.blocks, px, py, pz, item.blockId);
      if (BLOCK_META[item.blockId].isDecorProp) {
        this.spawnDecorPropMesh(px, py, pz, item.blockId);
      } else {
        this.rebuildChunkAt(px, pz);
      }
      this.consumeItem(heldId, 1);
      this.swingTimer = 0.2;
      soundEngine.playBlockPlace();
      this.rebuildPlayerVisuals();
      this.emitHud();
    }
  }

  private triggerAttackOrMineClick(): void {
    const heldId = this.getHeldItemId();
    const held = heldId ? ITEMS[heldId] : null;

    if (held?.isRanged && this.attackCooldown <= 0) {
      this.attackCooldown = 0.35;
      this.swingTimer = 0.22;
      soundEngine.playBlaster();
      this.getCameraRay(_rayOrigin, _rayDir);
      this.spawnProjectile(_rayOrigin.clone().addScaledVector(_rayDir, 0.7), _rayDir.clone().multiplyScalar(28), true, held.attackDamage || 42);
      return;
    }

    // Check melee mob hit
    if (this.attackCooldown <= 0) {
      const rt = this.biomeRuntimes.get(this.currentBiome)!;
      this.getCameraRay(_rayOrigin, _rayDir);
      let bestMob: MobEntity | null = null;
      let bestDist = 4.1;

      for (const mob of rt.mobs) {
        if (!mob.alive) continue;
        const centerY = mob.isBoss ? 2.1 : 0.9;
        _vec3A.set(mob.pos.x, mob.pos.y + centerY, mob.pos.z).sub(_rayOrigin);
        const dist = _vec3A.length();
        const hitRadius = mob.isBoss ? 1.85 : 1.05;
        if (dist < bestDist) {
          const proj = _vec3A.dot(_rayDir);
          if (proj > 0) {
            const perpSq = _vec3A.lengthSq() - proj * proj;
            if (perpSq < hitRadius * hitRadius) {
              bestDist = dist;
              bestMob = mob;
            }
          }
        }
      }

      if (bestMob) {
        const dmg = held?.attackDamage || 5;
        this.damageMob(bestMob, dmg, _rayDir);
        this.attackCooldown = 0.32;
        this.swingTimer = 0.24;
        return;
      }
    }

    if (this.swingTimer <= 0) {
      this.swingTimer = 0.2;
      soundEngine.playSwing();
    }
  }

  private damageMob(mob: MobEntity, dmg: number, dir: THREE.Vector3): void {
    const cfg = MOB_CONFIGS[mob.type];
    mob.hp -= dmg;
    mob.hitFlashTimer = 0.14;
    mob.vel.x += dir.x * (mob.isBoss ? 2.5 : 5.8);
    mob.vel.z += dir.z * (mob.isBoss ? 2.5 : 5.8);
    mob.vel.y = mob.isBoss ? 1.8 : 3.4;

    const isHeavy = dmg >= 22 || mob.isBoss;
    if (isHeavy) {
      this.hitstopTimer = 0.04;
      this.shakeIntensity = 0.08;
    } else {
      this.shakeIntensity = 0.035;
    }

    soundEngine.playHitEnemy(isHeavy);
    this.spawnParticles(mob.pos.clone().add(new THREE.Vector3(0, mob.isBoss ? 2 : 0.9, 0)), isHeavy ? 0xfbbf24 : 0xef4444, 10);

    if (mob.hp <= 0) {
      mob.alive = false;
      mob.respawnTimer = mob.isBoss ? 99999 : 18;
      this.entitiesGroup.remove(mob.mesh);
      this.kills += 1;
      this.score += cfg.scoreValue;

      const [minC, maxC] = cfg.coinDrop;
      const gainedCoins = minC + Math.floor(Math.random() * (maxC - minC + 1));
      this.coins += gainedCoins;
      this.addItem(cfg.lootItemId, 1);

      if (mob.isBoss) {
        const rt = this.biomeRuntimes.get(this.currentBiome)!;
        rt.bossDefeated = true;
        soundEngine.playVictory();
        this.callbacks.onToast(`БОСС ЖЕҢІЛДІ: ${cfg.name}! +${gainedCoins} монета!`, 'boss');
      } else {
        soundEngine.playCoin();
        this.callbacks.onToast(`${cfg.name} жойылды! +${gainedCoins} монета`, 'loot');
      }
      this.emitHud();
    }
  }

  private spawnParticles(origin: THREE.Vector3, colorHex: number, count: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.life = 0.42 + Math.random() * 0.25;
      p.maxLife = p.life;
      p.mesh.position.copy(origin);
      p.mesh.visible = true;
      (p.mesh.material as THREE.MeshStandardMaterial).color.setHex(colorHex);
      p.vel.set((Math.random() - 0.5) * 6.5, 2 + Math.random() * 4.5, (Math.random() - 0.5) * 6.5);
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnProjectile(origin: THREE.Vector3, vel: THREE.Vector3, fromPlayer: boolean, damage: number): void {
    for (const pr of this.projectiles) {
      if (pr.active) continue;
      pr.active = true;
      pr.fromPlayer = fromPlayer;
      pr.damage = damage;
      pr.life = 1.6;
      pr.pos.copy(origin);
      pr.vel.copy(vel);
      pr.mesh.position.copy(origin);
      (pr.mesh.material as THREE.MeshStandardMaterial).color.setHex(fromPlayer ? 0x38bdf8 : 0xf43f5e);
      (pr.mesh.material as THREE.MeshStandardMaterial).emissive.setHex(fromPlayer ? 0x38bdf8 : 0xf43f5e);
      pr.mesh.visible = true;
      return;
    }
  }

  // --- Physics & Raycasting ---

  private getCameraRay(originOut: THREE.Vector3, dirOut: THREE.Vector3): void {
    originOut.copy(this.camera.position);
    this.camera.getWorldDirection(dirOut);
  }

  private isSolidAt(x: number, y: number, z: number): boolean {
    const rt = this.biomeRuntimes.get(this.currentBiome)!;
    const b = getBlock(rt.data.blocks, Math.floor(x), Math.floor(y), Math.floor(z));
    return b !== BlockId.Air && !BLOCK_META[b].isDecorProp;
  }

  private collidesPlayer(pos: THREE.Vector3): boolean {
    const r = 0.32;
    const h = 1.72;
    const minX = Math.floor(pos.x - r);
    const maxX = Math.floor(pos.x + r);
    const minY = Math.floor(pos.y + 0.02);
    const maxY = Math.floor(pos.y + h);
    const minZ = Math.floor(pos.z - r);
    const maxZ = Math.floor(pos.z + r);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        for (let z = minZ; z <= maxZ; z++) {
          if (this.isSolidAt(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  private updatePlayerPhysics(dt: number): void {
    const biomeMeta = BIOMES[this.currentBiome];
    const gravity = 24 * biomeMeta.gravityScale;

    // Keyboard turn fallback (ArrowLeft / ArrowRight)
    if (this.keys['ArrowLeft']) this.playerYaw += 2.1 * dt;
    if (this.keys['ArrowRight']) this.playerYaw -= 2.1 * dt;
    if (this.keys['ArrowUp']) this.playerPitch = THREE.MathUtils.clamp(this.playerPitch + 1.5 * dt, -1.4, 1.4);
    if (this.keys['ArrowDown']) this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - 1.5 * dt, -1.4, 1.4);

    // Move vector relative to yaw
    const forwardX = -Math.sin(this.playerYaw);
    const forwardZ = -Math.cos(this.playerYaw);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);

    let moveX = 0;
    let moveZ = 0;
    if (this.keys['KeyW']) {
      moveX += forwardX;
      moveZ += forwardZ;
    }
    if (this.keys['KeyS']) {
      moveX -= forwardX;
      moveZ -= forwardZ;
    }
    if (this.keys['KeyD']) {
      moveX += rightX;
      moveZ += rightZ;
    }
    if (this.keys['KeyA']) {
      moveX -= rightX;
      moveZ -= rightZ;
    }

    const len = Math.hypot(moveX, moveZ);
    const sprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    const moveSpeed = sprinting ? 7.8 : 5.4;

    if (len > 0.001) {
      moveX = (moveX / len) * moveSpeed;
      moveZ = (moveZ / len) * moveSpeed;
      if (this.onGround) soundEngine.playStep();
    }

    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, moveX, 14, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, moveZ, 14, dt);

    // Coyote time & jump buffer
    if (this.onGround) this.coyoteTimer = 0.12;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.playerVel.y = this.currentBiome === 'space' ? 8.2 : 8.8;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      soundEngine.playJump();
    }

    this.playerVel.y -= gravity * dt;

    // Move X
    const prevX = this.playerPos.x;
    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, 1.2, WORLD_X - 1.2);
    if (this.collidesPlayer(this.playerPos)) {
      this.playerPos.x = prevX;
      this.playerVel.x = 0;
    }

    // Move Z
    const prevZ = this.playerPos.z;
    this.playerPos.z += this.playerVel.z * dt;
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, 1.2, WORLD_Z - 1.2);
    if (this.collidesPlayer(this.playerPos)) {
      this.playerPos.z = prevZ;
      this.playerVel.z = 0;
    }

    // Move Y
    const prevY = this.playerPos.y;
    this.playerPos.y += this.playerVel.y * dt;
    if (this.collidesPlayer(this.playerPos)) {
      if (this.playerVel.y < 0) {
        this.onGround = true;
      }
      this.playerPos.y = prevY;
      this.playerVel.y = 0;
    } else {
      this.onGround = false;
    }

    // Void safety net (Space craters)
    if (this.playerPos.y < -3) {
      const rt = this.biomeRuntimes.get(this.currentBiome)!;
      this.playerPos.copy(rt.data.playerSpawn);
      this.playerVel.set(0, 0, 0);
      this.damagePlayer(15);
    }

    // Portal walk-in detection
    if (this.portalCooldown > 0) this.portalCooldown -= dt;
    else {
      for (const p of this.portalMeshes) {
        if (this.playerPos.distanceTo(p.pos) < 1.45) {
          this.portalCooldown = 1.6;
          this.travelToBiome(p.targetBiome);
          return;
        }
      }
    }

    // Animate player 3D model
    this.playerModel.position.copy(this.playerPos);
    this.playerModel.rotation.y = this.playerYaw + Math.PI;
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const t = this.clock.elapsedTime;
    const { leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot } = this.playerModel.userData;
    if (leftLegPivot && rightLegPivot) {
      const swing = horizSpeed > 0.4 ? Math.sin(t * 10) * 0.6 : 0;
      leftLegPivot.rotation.x = swing;
      rightLegPivot.rotation.x = -swing;
      leftArmPivot.rotation.x = -swing * 0.7;
      rightArmPivot.rotation.x = this.swingTimer > 0 ? -Math.sin((1 - this.swingTimer / 0.24) * Math.PI) * 1.4 : swing * 0.7;
    }
  }

  private updateCamera(dt: number): void {
    if (this.screen === 'menu' || this.activeModal === 'skins') {
      this.menuOrbitAngle += dt * 0.42;
      const dist = this.activeModal === 'skins' ? 3.5 : 5.2;
      const targetX = this.playerPos.x + Math.sin(this.menuOrbitAngle) * dist;
      const targetZ = this.playerPos.z + Math.cos(this.menuOrbitAngle) * dist;
      const targetY = this.playerPos.y + 2.15;
      this.camera.position.set(targetX, targetY, targetZ);
      this.camera.lookAt(this.playerPos.x, this.playerPos.y + 1.15, this.playerPos.z);
      return;
    }

    // Decaying camera shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.001) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 14, dt);
    }

    const eyeX = this.playerPos.x;
    const eyeY = this.playerPos.y + 1.56;
    const eyeZ = this.playerPos.z;

    if (!this.isThirdPerson) {
      this.camera.position.set(eyeX + shakeX, eyeY + shakeY, eyeZ);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.playerYaw;
      this.camera.rotation.x = this.playerPitch;
      this.camera.rotation.z = 0;
    } else {
      const dist = 4.2;
      const cosP = Math.cos(this.playerPitch);
      const camX = eyeX + Math.sin(this.playerYaw) * cosP * dist + shakeX;
      const camY = eyeY - Math.sin(this.playerPitch) * dist + 0.45 + shakeY;
      const camZ = eyeZ + Math.cos(this.playerYaw) * cosP * dist;
      this.camera.position.set(camX, Math.max(this.playerPos.y + 0.5, camY), camZ);
      this.camera.lookAt(eyeX, eyeY - 0.2, eyeZ);
    }

    // Viewmodel swing animation
    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
      const phase = Math.sin((1 - this.swingTimer / 0.24) * Math.PI);
      this.viewModelGroup.rotation.set(-phase * 0.9, phase * 0.35, 0);
      this.viewModelGroup.position.set(0.46 - phase * 0.14, -0.38 - phase * 0.1, -0.62 - phase * 0.12);
    } else {
      const bob = Math.hypot(this.playerVel.x, this.playerVel.z) > 0.5 && this.onGround ? Math.sin(this.clock.elapsedTime * 11) * 0.025 : 0;
      this.viewModelGroup.rotation.set(0, 0, 0);
      this.viewModelGroup.position.set(0.46, -0.38 + bob, -0.62);
    }

    this.playerLight.position.set(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z);
  }

  private updateTargetingAndMining(dt: number): void {
    this.getCameraRay(_rayOrigin, _rayDir);
    const rt = this.biomeRuntimes.get(this.currentBiome)!;

    // 1. Check nearby Merchants & Portals
    let nextTarget: TargetInfo = { type: 'none', label: '' };
    for (const m of this.merchantMeshes) {
      if (m.pos.distanceTo(this.playerPos) < 4.2) {
        const def = MERCHANTS[m.id];
        nextTarget = {
          type: 'merchant',
          label: `${def.name} (${def.title})`,
          sublabel: '[F / Оң батырма] Сауда жасау',
          merchantId: m.id,
        };
        break;
      }
    }
    if (nextTarget.type === 'none') {
      for (const p of this.portalMeshes) {
        if (p.pos.distanceTo(this.playerPos) < 3.6) {
          nextTarget = {
            type: 'portal',
            label: p.label,
            sublabel: '[F немесе ішіне кіріңіз] Биомға өту',
            portalBiome: p.targetBiome,
          };
          break;
        }
      }
    }

    // 2. Raycast voxel block (step march)
    this.targetedBlock = null;
    let prevBx = Math.floor(_rayOrigin.x);
    let prevBy = Math.floor(_rayOrigin.y);
    let prevBz = Math.floor(_rayOrigin.z);

    for (let d = 0.25; d <= 5.5; d += 0.08) {
      const sx = _rayOrigin.x + _rayDir.x * d;
      const sy = _rayOrigin.y + _rayDir.y * d;
      const sz = _rayOrigin.z + _rayDir.z * d;
      const bx = Math.floor(sx);
      const by = Math.floor(sy);
      const bz = Math.floor(sz);

      const bid = getBlock(rt.data.blocks, bx, by, bz);
      if (bid !== BlockId.Air) {
        this.targetedBlock = {
          x: bx,
          y: by,
          z: bz,
          nx: prevBx - bx,
          ny: prevBy - by,
          nz: prevBz - bz,
          blockId: bid,
        };
        break;
      }
      prevBx = bx;
      prevBy = by;
      prevBz = bz;
    }

    if (this.targetedBlock) {
      this.targetBoxMesh.visible = true;
      this.targetBoxMesh.position.set(this.targetedBlock.x + 0.5, this.targetedBlock.y + 0.5, this.targetedBlock.z + 0.5);
      if (nextTarget.type === 'none') {
        const meta = BLOCK_META[this.targetedBlock.blockId];
        nextTarget = {
          type: 'block',
          label: meta.name,
          sublabel: this.targetedBlock.blockId === BlockId.Workbench ? '[F] Крафт үстелін ашу' : undefined,
        };
      }
    } else {
      this.targetBoxMesh.visible = false;
    }

    // Check targeted mob for HUD health readout
    for (const mob of rt.mobs) {
      if (!mob.alive) continue;
      _vec3A.set(mob.pos.x, mob.pos.y + (mob.isBoss ? 2.0 : 0.9), mob.pos.z).sub(_rayOrigin);
      const dist = _vec3A.length();
      if (dist < 10 && _vec3A.dot(_rayDir) / dist > 0.94) {
        const cfg = MOB_CONFIGS[mob.type];
        nextTarget = {
          type: 'mob',
          label: `${cfg.name} (${cfg.difficultyLabel})`,
          hp: Math.max(0, Math.ceil(mob.hp)),
          maxHp: mob.maxHp,
        };
        break;
      }
    }

    this.currentTarget = nextTarget;

    // 3. Continuous mining on held Left Mouse
    if (this.mouseLeftDown && this.targetedBlock && this.targetedBlock.blockId !== BlockId.Bedrock) {
      const tb = this.targetedBlock;
      const key = `${tb.x},${tb.y},${tb.z}`;
      const meta = BLOCK_META[tb.blockId];
      const heldId = this.getHeldItemId();
      const held = heldId ? ITEMS[heldId] : null;
      const tier = held?.miningPower || 0;
      const speed = held?.miningSpeed || 1.0;

      if (tier < meta.minTier) {
        if (this.mineTargetKey !== key) {
          this.mineTargetKey = key;
          const reqName = meta.minTier === 1 ? 'Ағаш қайла' : meta.minTier === 2 ? 'Темір қайла' : 'Алмаз қайла';
          this.callbacks.onToast(`${meta.name} үшін ${reqName} қажет!`, 'warn');
        }
        this.mineProgress = 0;
        return;
      }

      if (this.mineTargetKey !== key) {
        this.mineTargetKey = key;
        this.mineProgress = 0;
      }

      const prevStep = Math.floor(this.mineProgress * 4);
      this.mineProgress += (dt * speed) / meta.hardness;
      const nextStep = Math.floor(this.mineProgress * 4);
      if (nextStep > prevStep) {
        this.swingTimer = 0.2;
        soundEngine.playMineHit(meta.hardness);
      }

      if (this.mineProgress >= 1) {
        this.mineProgress = 0;
        setBlock(rt.data.blocks, tb.x, tb.y, tb.z, BlockId.Air);
        if (meta.isDecorProp) {
          const prop = this.decorProps.get(key);
          if (prop) {
            this.decorGroup.remove(prop);
            this.decorProps.delete(key);
          }
        } else {
          this.rebuildChunkAt(tb.x, tb.z);
        }
        soundEngine.playBlockBreak();
        const dropDef = ITEMS[meta.dropItemId];
        const colorNum = dropDef ? new THREE.Color(dropDef.color).getHex() : 0x94a3b8;
        this.spawnParticles(new THREE.Vector3(tb.x + 0.5, tb.y + 0.5, tb.z + 0.5), colorNum, 9);
        if (meta.dropItemId) {
          this.addItem(meta.dropItemId, 1);
          this.score += 5;
          this.rebuildPlayerVisuals();
          this.emitHud();
        }
      }
    } else {
      this.mineProgress = 0;
      this.mineTargetKey = '';
    }
  }

  private damagePlayer(rawDmg: number): void {
    if (this.hurtCooldown > 0 || this.screen !== 'playing') return;
    const def = this.equippedArmorId ? ITEMS[this.equippedArmorId]?.defense || 0 : 0;
    const finalDmg = Math.max(1, Math.round(rawDmg * (1 - def)));
    this.hp = Math.max(0, this.hp - finalDmg);
    this.hurtCooldown = 0.65;
    this.shakeIntensity = 0.1;
    soundEngine.playPlayerHurt();

    if (this.hp <= 0) {
      this.setScreen('gameover');
      this.callbacks.onScreenChange('gameover');
    } else {
      this.emitHud();
    }
  }

  private updateMobs(dt: number): void {
    const rt = this.biomeRuntimes.get(this.currentBiome)!;
    const t = this.clock.elapsedTime;

    for (const mob of rt.mobs) {
      if (!mob.alive) {
        mob.respawnTimer -= dt;
        if (mob.respawnTimer <= 0) {
          const cfg = MOB_CONFIGS[mob.type];
          mob.hp = cfg.maxHp;
          mob.alive = true;
          mob.pos.copy(mob.spawnPos);
          mob.vel.set(0, 0, 0);
          this.entitiesGroup.add(mob.mesh);
        }
        continue;
      }

      const cfg = MOB_CONFIGS[mob.type];
      if (mob.hitFlashTimer > 0) mob.hitFlashTimer = Math.max(0, mob.hitFlashTimer - dt);
      if (mob.attackCooldown > 0) mob.attackCooldown = Math.max(0, mob.attackCooldown - dt);

      const distToPlayer = mob.pos.distanceTo(this.playerPos);

      // AI Movement
      let moveSpeed = 0;
      if (distToPlayer < cfg.aggroRange && this.screen === 'playing') {
        const dx = this.playerPos.x - mob.pos.x;
        const dz = this.playerPos.z - mob.pos.z;
        mob.yaw = Math.atan2(dx, dz);

        if (distToPlayer > cfg.attackRange * 0.85) {
          moveSpeed = cfg.speed;
        } else if (mob.attackCooldown <= 0 && mob.windupTimer <= 0) {
          mob.windupTimer = 0.48; // Visible telegraph before strike!
          if (mob.isBoss) soundEngine.playBossRoar();
        }
      } else {
        mob.wanderTimer -= dt;
        if (mob.wanderTimer <= 0) {
          mob.wanderTimer = 2 + Math.random() * 2.5;
          mob.wanderAngle = Math.random() * Math.PI * 2;
        }
        mob.yaw = mob.wanderAngle;
        if (mob.pos.distanceTo(mob.spawnPos) > 8) {
          mob.yaw = Math.atan2(mob.spawnPos.x - mob.pos.x, mob.spawnPos.z - mob.pos.z);
        }
        moveSpeed = cfg.speed * 0.35;
      }

      // Windup attack execution
      if (mob.windupTimer > 0) {
        mob.windupTimer -= dt;
        moveSpeed *= 0.2;
        if (mob.windupTimer <= 0) {
          mob.attackCooldown = mob.isBoss ? 1.55 : 1.25;
          if (cfg.isRanged) {
            _vec3B
              .set(this.playerPos.x - mob.pos.x, this.playerPos.y + 1.1 - (mob.pos.y + 1.5), this.playerPos.z - mob.pos.z)
              .normalize()
              .multiplyScalar(15);
            this.spawnProjectile(
              new THREE.Vector3(mob.pos.x, mob.pos.y + (mob.isBoss ? 2.4 : 1.2), mob.pos.z),
              _vec3B.clone(),
              false,
              cfg.damage
            );
          } else if (distToPlayer <= cfg.attackRange + 0.7) {
            this.damagePlayer(cfg.damage);
          }
        }
      }

      // Horizontal & vertical mob movement with voxel step-up
      const vx = Math.sin(mob.yaw) * moveSpeed;
      const vz = Math.cos(mob.yaw) * moveSpeed;
      mob.vel.x = THREE.MathUtils.damp(mob.vel.x, vx, 8, dt);
      mob.vel.z = THREE.MathUtils.damp(mob.vel.z, vz, 8, dt);
      mob.vel.y -= 22 * dt;

      const nx = THREE.MathUtils.clamp(mob.pos.x + mob.vel.x * dt, 1.5, WORLD_X - 1.5);
      const nz = THREE.MathUtils.clamp(mob.pos.z + mob.vel.z * dt, 1.5, WORLD_Z - 1.5);
      if (!this.isSolidAt(nx, mob.pos.y + 0.3, nz)) {
        mob.pos.x = nx;
        mob.pos.z = nz;
      } else if (!this.isSolidAt(nx, mob.pos.y + 1.3, nz)) {
        mob.vel.y = 6.2; // step/jump onto 1-block ledge
      }

      const groundY = findSurfaceY(rt.data.blocks, Math.floor(mob.pos.x), Math.floor(mob.pos.z), Math.floor(mob.pos.y + 2.5));
      mob.pos.y += mob.vel.y * dt;
      if (mob.pos.y <= groundY) {
        mob.pos.y = groundY;
        mob.vel.y = 0;
      }

      mob.mesh.position.copy(mob.pos);
      mob.mesh.rotation.y = mob.yaw;

      // Visual animations & telegraph flash
      const ud = mob.mesh.userData;
      if (ud.leftLeg && ud.rightLeg) {
        const w = moveSpeed > 0.3 ? Math.sin(t * 9 + mob.id) * 0.55 : 0;
        ud.leftLeg.rotation.x = w;
        ud.rightLeg.rotation.x = -w;
        if (ud.leftArm && ud.rightArm) {
          if (mob.windupTimer > 0) {
            ud.leftArm.rotation.x = -1.6;
            ud.rightArm.rotation.x = -1.6;
          } else {
            ud.leftArm.rotation.x = -w * 0.6;
            ud.rightArm.rotation.x = w * 0.6;
          }
        }
      }
      if (mob.type === 'slime' && ud.body) {
        const bounce = Math.abs(Math.sin(t * 4 + mob.id)) * 0.16;
        ud.body.scale.set(1 + bounce * 0.4, 1 - bounce * 0.5, 1 + bounce * 0.4);
      }
      if (ud.ring1 && ud.ring2) {
        ud.ring1.rotation.z += dt * 1.4;
        ud.ring2.rotation.x += dt * 1.1;
      }
      if (ud.ring) {
        ud.ring.rotation.z += dt * 2.2;
      }

      // Hit flash or windup glow
      mob.mesh.traverse((c) => {
        const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (!m || !m.emissive) return;
        if (mob.hitFlashTimer > 0) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = 0.85;
        } else if (mob.windupTimer > 0) {
          m.emissive.setHex(0xff3b30);
          m.emissiveIntensity = 0.55;
        } else if (m.emissiveIntensity === 0.85 || m.emissiveIntensity === 0.55) {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      });
    }
  }

  private updateParticlesAndProjectiles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 5;
      p.mesh.scale.setScalar(Math.max(0.1, p.life / p.maxLife));
    }

    const rt = this.biomeRuntimes.get(this.currentBiome)!;
    for (const pr of this.projectiles) {
      if (!pr.active) continue;
      pr.life -= dt;
      pr.pos.addScaledVector(pr.vel, dt);
      pr.mesh.position.copy(pr.pos);
      pr.mesh.rotation.y += dt * 10;

      if (pr.life <= 0 || this.isSolidAt(pr.pos.x, pr.pos.y, pr.pos.z)) {
        pr.active = false;
        pr.mesh.visible = false;
        this.spawnParticles(pr.pos, pr.fromPlayer ? 0x38bdf8 : 0xf43f5e, 5);
        continue;
      }

      if (pr.fromPlayer) {
        for (const mob of rt.mobs) {
          if (!mob.alive) continue;
          _vec3C.set(mob.pos.x, mob.pos.y + (mob.isBoss ? 2.0 : 0.9), mob.pos.z);
          if (pr.pos.distanceTo(_vec3C) < (mob.isBoss ? 1.8 : 1.0)) {
            this.damageMob(mob, pr.damage, pr.vel.clone().normalize());
            pr.active = false;
            pr.mesh.visible = false;
            break;
          }
        }
      } else {
        _vec3C.set(this.playerPos.x, this.playerPos.y + 1.0, this.playerPos.z);
        if (pr.pos.distanceTo(_vec3C) < 0.85) {
          this.damagePlayer(pr.damage);
          pr.active = false;
          pr.mesh.visible = false;
        }
      }
    }
  }

  private updateAmbientEntities(dt: number): void {
    const t = this.clock.elapsedTime;
    for (const m of this.merchantMeshes) {
      const gem = m.group.userData.gem as THREE.Mesh | undefined;
      if (gem) {
        gem.rotation.y += dt * 1.8;
        gem.position.y = 2.38 + Math.sin(t * 2.5) * 0.1;
      }
    }
    for (const p of this.portalMeshes) {
      const ring = p.group.userData.ring as THREE.Mesh | undefined;
      if (ring) {
        ring.rotation.z += dt * 1.6;
      }
    }
    this.decorProps.forEach((prop) => {
      const flame = prop.userData.flame as THREE.Mesh | undefined;
      if (flame) {
        flame.scale.setScalar(0.92 + Math.sin(t * 14 + prop.position.x) * 0.12);
      }
    });
  }

  private getBossHudState(): BossHudState | null {
    const rt = this.biomeRuntimes.get(this.currentBiome)!;
    const boss = rt.mobs.find((m) => m.isBoss && m.alive);
    if (!boss) return null;
    if (boss.pos.distanceTo(this.playerPos) > 22) return null;
    const cfg = MOB_CONFIGS[boss.type];
    return {
      name: cfg.name,
      hp: Math.max(0, Math.ceil(boss.hp)),
      maxHp: boss.maxHp,
      difficultyLabel: cfg.difficultyLabel,
    };
  }

  private emitHud(): void {
    const defeatedBosses: BiomeId[] = [];
    this.biomeRuntimes.forEach((rt, id) => {
      if (rt.bossDefeated) defeatedBosses.push(id);
    });
    const armorDefense = this.equippedArmorId ? Math.round((ITEMS[this.equippedArmorId]?.defense || 0) * 100) : 0;

    this.callbacks.onHudUpdate({
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      armorDefense,
      coins: this.coins,
      score: this.score,
      biome: this.currentBiome,
      isThirdPerson: this.isThirdPerson,
      isPointerLocked: this.isPointerLocked,
      selectedHotbarIndex: this.selectedHotbarIndex,
      hotbar: this.hotbar.map((s) => (s ? { ...s } : null)),
      inventory: this.inventory.map((s) => ({ ...s })),
      equippedArmorId: this.equippedArmorId,
      target: this.currentTarget,
      boss: this.getBossHudState(),
      defeatedBosses,
      kills: this.kills,
    });
  }

  // --- Loop ---

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      } else {
        if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
        if (this.hurtCooldown > 0) this.hurtCooldown = Math.max(0, this.hurtCooldown - dt);

        if (this.screen === 'playing' && this.activeModal === 'none') {
          this.updatePlayerPhysics(dt);
          this.updateTargetingAndMining(dt);
          this.updateMobs(dt);
          this.updateParticlesAndProjectiles(dt);
        }
        this.updateAmbientEntities(dt);
        this.updateCamera(dt);

        this.hudSyncTimer += dt;
        if (this.hudSyncTimer >= 0.09) {
          this.hudSyncTimer = 0;
          this.emitHud();
        }
      }

      this.renderer.render(this.scene, this.camera);
      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    dom.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('contextmenu', this.onContextMenu);

    for (const row of this.chunks) {
      for (const c of row) {
        c.opaqueMesh.geometry.dispose();
        c.transMesh.geometry.dispose();
      }
    }
    this.atlas.colorMap.dispose();
    this.atlas.emissiveMap.dispose();
    this.atlas.opaqueMaterial.dispose();
    this.atlas.transparentMaterial.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}

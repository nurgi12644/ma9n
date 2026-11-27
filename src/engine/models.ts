import * as THREE from 'three';
import { ITEMS, MERCHANTS, SKINS } from '../data/items';
import { BiomeId, BlockId, MobType, SkinId } from '../types/game';

const contactShadowGeo = new THREE.CircleGeometry(0.55, 20);
contactShadowGeo.rotateX(-Math.PI / 2);

function addContactShadow(group: THREE.Group, scale = 1): void {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(contactShadowGeo, mat);
  shadow.position.y = 0.02;
  shadow.scale.setScalar(scale);
  group.add(shadow);
}

export function createHeldItemMesh(itemId: string | null): THREE.Group {
  const group = new THREE.Group();
  if (!itemId || !ITEMS[itemId]) return group;
  const item = ITEMS[itemId];

  if (item.category === 'tool') {
    // Handle
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.56, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.85, metalness: 0.05 })
    );
    handle.position.y = 0.24;
    group.add(handle);

    // Pickaxe head
    const headMat = new THREE.MeshStandardMaterial({
      color: item.color,
      roughness: 0.25,
      metalness: 0.78,
      emissive: item.id === 'pickaxe_astral' ? new THREE.Color(0x581c87) : new THREE.Color(0x000000),
    });
    const headBar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.1), headMat);
    headBar.position.set(0, 0.5, 0);
    group.add(headBar);

    const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.08), headMat);
    tipL.position.set(-0.22, 0.44, 0);
    tipL.rotation.z = 0.4;
    group.add(tipL);

    const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.08), headMat);
    tipR.position.set(0.22, 0.44, 0);
    tipR.rotation.z = -0.4;
    group.add(tipR);
  } else if (item.category === 'weapon') {
    if (item.isRanged) {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.16, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x312e81, metalness: 0.75, roughness: 0.25 })
      );
      body.position.set(0, 0.22, 0.12);
      group.add(body);

      const core = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.08, 0.34),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x38bdf8,
          emissiveIntensity: 1.4,
          roughness: 0.2,
        })
      );
      core.position.set(0, 0.28, 0.16);
      group.add(core);

      const grip = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.18, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
      );
      grip.position.set(0, 0.11, 0);
      group.add(grip);
    } else {
      const grip = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.18, 0.07),
        new THREE.MeshStandardMaterial({ color: 0x5b3a1e, roughness: 0.85 })
      );
      grip.position.y = 0.09;
      group.add(grip);

      const guard = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.06, 0.1),
        new THREE.MeshStandardMaterial({ color: item.accentColor || '#eab308', metalness: 0.8, roughness: 0.25 })
      );
      guard.position.y = 0.2;
      group.add(guard);

      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.56, 0.04),
        new THREE.MeshStandardMaterial({
          color: item.color,
          metalness: 0.75,
          roughness: 0.2,
          emissive: item.id === 'sword_ruby' ? new THREE.Color(0x9f1239) : new THREE.Color(0x000000),
          emissiveIntensity: 0.6,
        })
      );
      blade.position.y = 0.5;
      group.add(blade);
    }
  } else {
    const miniCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.24, 0.24),
      new THREE.MeshStandardMaterial({
        color: item.color,
        roughness: 0.55,
        metalness: item.category === 'material' ? 0.5 : 0.15,
      })
    );
    miniCube.position.y = 0.18;
    group.add(miniCube);
  }

  return group;
}

export function createPlayerModel(
  skinId: SkinId,
  equippedArmorId: string | null,
  heldItemId: string | null
): THREE.Group {
  const skin = SKINS.find((s) => s.id === skinId) || SKINS[0];
  const group = new THREE.Group();
  addContactShadow(group, 0.9);

  const skinMat = new THREE.MeshStandardMaterial({
    color: skin.headColor,
    roughness: 0.72,
    metalness: 0.05,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: skin.bodyColor,
    roughness: skin.roughness,
    metalness: skin.metalness,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: skin.legsColor,
    roughness: 0.75,
    metalness: skin.metalness * 0.6,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skin.accentColor,
    roughness: 0.28,
    metalness: 0.78,
  });

  // Legs (pivot at hip y = 0.68)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.14, 0.68, 0);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.24), legMat);
  leftLeg.position.y = -0.34;
  leftLeg.castShadow = true;
  leftLegPivot.add(leftLeg);
  group.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.14, 0.68, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.24), legMat);
  rightLeg.position.y = -0.34;
  rightLeg.castShadow = true;
  rightLegPivot.add(rightLeg);
  group.add(rightLegPivot);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.68, 0.28), bodyMat);
  torso.position.y = 1.02;
  torso.castShadow = true;
  group.add(torso);

  // Optional Armor Chestplate Overlay
  if (equippedArmorId && ITEMS[equippedArmorId]) {
    const armor = ITEMS[equippedArmorId];
    const armorMat = new THREE.MeshStandardMaterial({
      color: armor.color,
      metalness: 0.85,
      roughness: 0.22,
    });
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.34), armorMat);
    chestPlate.position.y = 1.06;
    group.add(chestPlate);

    const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.32), armorMat);
    shoulderL.position.set(-0.37, 1.32, 0);
    group.add(shoulderL);

    const shoulderR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.32), armorMat);
    shoulderR.position.set(0.37, 1.32, 0);
    group.add(shoulderR);
  }

  // Cape or Jetpack
  if (skin.hasCape) {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.05), accentMat);
    cape.position.set(0, 0.96, -0.18);
    cape.rotation.x = 0.12;
    group.add(cape);
  }
  if (skin.hasJetpack) {
    const jet = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.18), accentMat);
    jet.position.set(0, 1.05, -0.22);
    group.add(jet);
  }

  // Arms (pivot at shoulder y = 1.32)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.37, 1.32, 0);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.64, 0.22), bodyMat);
  leftArm.position.y = -0.3;
  leftArm.castShadow = true;
  leftArmPivot.add(leftArm);
  group.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.37, 1.32, 0);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.64, 0.22), bodyMat);
  rightArm.position.y = -0.3;
  rightArm.castShadow = true;
  rightArmPivot.add(rightArm);

  // Held tool in right hand
  const held = createHeldItemMesh(heldItemId);
  held.position.set(0, -0.58, 0.14);
  held.rotation.x = Math.PI / 2.2;
  rightArmPivot.add(held);
  group.add(rightArmPivot);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.58, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // Eyes
  const eyeMat = new THREE.MeshStandardMaterial({
    color: skin.visorColor || '#1e293b',
    emissive: skinId === 'ninja' ? new THREE.Color(0x10b981) : new THREE.Color(0x000000),
    emissiveIntensity: 1.2,
    roughness: 0.3,
  });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), eyeMat);
  eyeL.position.set(-0.11, 0.02, 0.23);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), eyeMat);
  eyeR.position.set(0.11, 0.02, 0.23);
  headGroup.add(eyeL, eyeR);

  // Hat / Helmet / Crown
  if (skin.hatStyle === 'helmet') {
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.52), accentMat);
    helm.position.y = 0.17;
    headGroup.add(helm);
    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.36), accentMat);
    plume.position.set(0, 0.33, -0.04);
    headGroup.add(plume);
  } else if (skin.hatStyle === 'astro') {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.26, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.95, roughness: 0.12 })
    );
    visor.position.set(0, 0.02, 0.23);
    headGroup.add(visor);
  } else if (skin.hatStyle === 'headband') {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), accentMat);
    band.position.y = 0.14;
    headGroup.add(band);
  } else if (skin.hatStyle === 'hardhat') {
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.54), accentMat);
    brim.position.y = 0.2;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), accentMat);
    cap.position.y = 0.28;
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.1, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 1.5 })
    );
    lamp.position.set(0, 0.28, 0.25);
    headGroup.add(brim, cap, lamp);
  } else if (skin.hatStyle === 'crown') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), accentMat);
    base.position.y = 0.26;
    headGroup.add(base);
    for (const px of [-0.18, 0, 0.18]) {
      const spike = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.1), accentMat);
      spike.position.set(px, 0.36, 0.2);
      headGroup.add(spike);
    }
  }

  group.add(headGroup);

  group.userData = {
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    headGroup,
  };

  return group;
}

export function createMerchantModel(merchantId: string): THREE.Group {
  const def = MERCHANTS[merchantId];
  const group = new THREE.Group();
  addContactShadow(group, 1.0);

  const robeMat = new THREE.MeshStandardMaterial({ color: def.robeColor, roughness: 0.78 });
  const accentMat = new THREE.MeshStandardMaterial({ color: def.accentColor, roughness: 0.3, metalness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b88a, roughness: 0.7 });

  const robe = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.15, 0.42), robeMat);
  robe.position.y = 0.58;
  robe.castShadow = true;
  group.add(robe);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.18, 0.46), accentMat);
  sash.position.y = 0.65;
  group.add(sash);

  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.52, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.85 })
  );
  pack.position.set(0, 0.85, -0.3);
  group.add(pack);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.2), robeMat);
  armL.position.set(-0.4, 0.9, 0.06);
  armL.rotation.x = -0.35;
  group.add(armL);

  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.2), robeMat);
  armR.position.set(0.4, 0.9, 0.06);
  armR.rotation.x = -0.35;
  group.add(armR);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), skinMat);
  head.position.y = 1.42;
  head.castShadow = true;
  group.add(head);

  const hatBrim = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.68), accentMat);
  hatBrim.position.y = 1.66;
  const hatTop = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.26, 0.44), robeMat);
  hatTop.position.y = 1.82;
  group.add(hatBrim, hatTop);

  // Floating trade emblem above merchant
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshStandardMaterial({
      color: def.accentColor,
      emissive: def.accentColor,
      emissiveIntensity: 0.9,
      metalness: 0.6,
      roughness: 0.2,
    })
  );
  gem.position.y = 2.38;
  group.add(gem);
  group.userData = { gem };

  return group;
}

export function createPortalModel(targetBiome: BiomeId): THREE.Group {
  const group = new THREE.Group();
  const colorMap: Record<BiomeId, number> = {
    forest: 0x22c55e,
    underground: 0xf97316,
    space: 0xa855f7,
  };
  const glowColor = colorMap[targetBiome];
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.4, metalness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 1.1,
    roughness: 0.25,
  });

  // Base pedestal
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 1.0), frameMat);
  base.position.y = 0.12;
  group.add(base);

  // Pillars
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.8, 0.5), frameMat);
  pillarL.position.set(-1.05, 1.5, 0);
  const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.8, 0.5), frameMat);
  pillarR.position.set(1.05, 1.5, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.36, 0.56), frameMat);
  lintel.position.set(0, 2.95, 0);
  group.add(pillarL, pillarR, lintel);

  // Glowing runes
  const runeTop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.62), trimMat);
  runeTop.position.set(0, 2.96, 0);
  group.add(runeTop);

  // Swirling inner plane
  const core = new THREE.Mesh(
    new THREE.PlaneGeometry(1.74, 2.55),
    new THREE.MeshStandardMaterial({
      color: glowColor,
      emissive: glowColor,
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    })
  );
  core.position.set(0, 1.5, 0);
  group.add(core);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.05, 8, 24), trimMat);
  ring.position.set(0, 1.5, 0);
  group.add(ring);

  group.userData = { core, ring };
  return group;
}

export function createDecorProp(blockId: BlockId): THREE.Group {
  const group = new THREE.Group();
  if (blockId === BlockId.Torch) {
    const stick = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.58, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 })
    );
    stick.position.y = 0.29;
    const flame = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.22, 0.2),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf97316,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      })
    );
    flame.position.y = 0.68;
    group.add(stick, flame);
    group.userData = { flame };
  } else if (blockId === BlockId.Lantern) {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.1, 0.46),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 })
    );
    base.position.y = 0.05;
    const cap = base.clone();
    cap.position.y = 0.68;
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.54, 0.36),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
        roughness: 0.18,
      })
    );
    glass.position.y = 0.36;
    group.add(base, cap, glass);
  } else if (blockId === BlockId.CrystalPillar) {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.18, 0.6),
      new THREE.MeshStandardMaterial({ color: 0x3f3a6e, roughness: 0.7 })
    );
    base.position.y = 0.09;
    const cMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 1.2,
      roughness: 0.15,
      metalness: 0.3,
    });
    const main = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), cMat);
    main.scale.set(0.9, 2.2, 0.9);
    main.position.y = 0.58;
    const side1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), cMat);
    side1.scale.set(0.8, 1.5, 0.8);
    side1.position.set(0.18, 0.36, 0.1);
    side1.rotation.z = -0.35;
    const side2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), cMat);
    side2.scale.set(0.8, 1.3, 0.8);
    side2.position.set(-0.16, 0.32, -0.1);
    side2.rotation.z = 0.32;
    group.add(base, main, side1, side2);
  }
  return group;
}

export function createMobModel(type: MobType): THREE.Group {
  const group = new THREE.Group();

  if (type === 'slime') {
    addContactShadow(group, 0.95);
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.45, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x15803d, emissive: 0x16a34a, emissiveIntensity: 0.4 })
    );
    core.position.y = 0.42;
    const outer = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.78, 0.82),
      new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0.72,
        roughness: 0.2,
      })
    );
    outer.position.y = 0.4;
    outer.castShadow = true;
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.08), eyeMat);
    eyeL.position.set(-0.18, 0.48, 0.42);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.18;
    group.add(core, outer, eyeL, eyeR);
    group.userData = { body: outer };
    return group;
  }

  if (type === 'beetle') {
    addContactShadow(group, 0.9);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0x3b0764, metalness: 0.55, roughness: 0.3 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.4 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.92), shellMat);
    body.position.y = 0.34;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.34), shellMat);
    head.position.set(0, 0.32, 0.52);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.08), glowMat);
    eyeL.position.set(-0.14, 0.36, 0.7);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.14;
    group.add(body, head, eyeL, eyeR);
    for (const side of [-1, 1]) {
      for (const lz of [-0.3, 0, 0.3]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.1), shellMat);
        leg.position.set(side * 0.46, 0.16, lz);
        leg.rotation.z = side * -0.4;
        group.add(leg);
      }
    }
    group.userData = { body };
    return group;
  }

  if (type === 'drone') {
    addContactShadow(group, 0.8);
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.82, roughness: 0.25 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.5 });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), hullMat);
    core.position.y = 1.1;
    core.castShadow = true;
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.16), eyeMat);
    eye.position.set(0, 1.1, 0.36);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.06, 6, 16), eyeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.1;
    group.add(core, eye, ring);
    group.userData = { body: core, ring };
    return group;
  }

  if (type === 'raider') {
    addContactShadow(group, 0.95);
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.72 });
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6, metalness: 0.2 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 1.2 });

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 0.22), armorMat);
    leftLeg.position.set(-0.15, 0.32, 0);
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 0.15;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.68, 0.3), armorMat);
    torso.position.y = 0.98;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), skinMat);
    head.position.y = 1.56;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), eyeMat);
    eyeL.position.set(-0.1, 1.58, 0.22);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.18), skinMat);
    leftArm.position.set(-0.36, 1.0, 0.1);
    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.18), skinMat);
    rightArm.position.set(0.36, 1.0, 0.1);
    const club = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.5, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
    );
    club.position.set(0.36, 0.76, 0.34);
    club.rotation.x = Math.PI / 2.5;

    group.add(leftLeg, rightLeg, torso, head, eyeL, eyeR, leftArm, rightArm, club);
    group.userData = { leftLeg, rightLeg, leftArm, rightArm };
    return group;
  }

  if (type === 'golem') {
    addContactShadow(group, 1.35);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
    const veinMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.2 });

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.72, 0.34), stoneMat);
    leftLeg.position.set(-0.24, 0.36, 0);
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 0.24;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.95, 0.52), stoneMat);
    torso.position.y = 1.2;
    torso.castShadow = true;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.55), veinMat);
    core.position.y = 1.22;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.46), stoneMat);
    head.position.y = 1.9;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.06), veinMat);
    visor.position.set(0, 1.92, 0.23);
    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.95, 0.3), stoneMat);
    leftArm.position.set(-0.62, 1.12, 0.12);
    const rightArm = leftArm.clone();
    rightArm.position.x = 0.62;
    group.add(leftLeg, rightLeg, torso, core, head, visor, leftArm, rightArm);
    group.userData = { leftLeg, rightLeg, leftArm, rightArm };
    return group;
  }

  if (type === 'trooper') {
    addContactShadow(group, 1.0);
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x4c1d95, metalness: 0.55, roughness: 0.32 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0xe879f9, emissive: 0xd946ef, emissiveIntensity: 1.4 });
    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.24), suitMat);
    leftLeg.position.set(-0.16, 0.34, 0);
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 0.16;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.32), suitMat);
    torso.position.y = 1.04;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.46), suitMat);
    head.position.y = 1.66;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.06), glowMat);
    visor.position.set(0, 1.66, 0.24);
    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.6, 0.2), suitMat);
    leftArm.position.set(-0.38, 1.05, 0);
    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.6, 0.2), suitMat);
    rightArm.position.set(0.38, 1.05, 0.2);
    rightArm.rotation.x = -Math.PI / 2.2;
    const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.58), glowMat);
    rifle.position.set(0.38, 1.05, 0.55);
    group.add(leftLeg, rightLeg, torso, head, visor, leftArm, rightArm, rifle);
    group.userData = { leftLeg, rightLeg, leftArm, rightArm };
    return group;
  }

  // BOSSES
  if (type === 'treant_boss') {
    addContactShadow(group, 2.1);
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x452712, roughness: 0.92 });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 1.5 });

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.3, 0.55), barkMat);
    leftLeg.position.set(-0.48, 0.65, 0);
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 0.48;

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.7, 0.9), barkMat);
    torso.position.y = 2.05;
    torso.castShadow = true;
    const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), glowMat);
    heart.position.set(0, 2.05, 0.42);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 1.2), mossMat);
    canopy.position.y = 3.0;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.84, 0.82), barkMat);
    head.position.y = 3.35;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), glowMat);
    eyeL.position.set(-0.2, 3.38, 0.42);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.2;

    const hornL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.65, 0.2), barkMat);
    hornL.position.set(-0.48, 3.85, 0);
    hornL.rotation.z = 0.35;
    const hornR = hornL.clone();
    hornR.position.x = 0.48;
    hornR.rotation.z = -0.35;

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.65, 0.46), barkMat);
    leftArm.position.set(-1.05, 1.95, 0.16);
    const rightArm = leftArm.clone();
    rightArm.position.x = 1.05;

    group.add(leftLeg, rightLeg, torso, heart, canopy, head, eyeL, eyeR, hornL, hornR, leftArm, rightArm);
    group.userData = { leftLeg, rightLeg, leftArm, rightArm };
    return group;
  }

  if (type === 'magma_boss') {
    addContactShadow(group, 2.2);
    const obsMat = new THREE.MeshStandardMaterial({ color: 0x1c1426, metalness: 0.55, roughness: 0.35 });
    const lavaMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.6 });

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.35, 0.58), obsMat);
    leftLeg.position.set(-0.5, 0.67, 0);
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 0.5;

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.8, 1.0), obsMat);
    torso.position.y = 2.15;
    torso.castShadow = true;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.72, 1.04), lavaMat);
    core.position.y = 2.15;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.86), obsMat);
    head.position.y = 3.48;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.08), lavaMat);
    visor.position.set(0, 3.52, 0.44);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.24, 0.96), lavaMat);
    crown.position.y = 3.98;

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.7, 0.52), obsMat);
    leftArm.position.set(-1.14, 2.1, 0.16);
    const fistL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.48, 0.58), lavaMat);
    fistL.position.set(-1.14, 1.18, 0.16);
    const rightArm = leftArm.clone();
    rightArm.position.x = 1.14;
    const fistR = fistL.clone();
    fistR.position.x = 1.14;

    group.add(leftLeg, rightLeg, torso, core, head, visor, crown, leftArm, rightArm, fistL, fistR);
    group.userData = { leftLeg, rightLeg, leftArm, rightArm };
    return group;
  }

  // overlord_boss
  addContactShadow(group, 2.3);
  const voidMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, metalness: 0.85, roughness: 0.2 });
  const plasmaMat = new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0xa855f7, emissiveIntensity: 1.7 });
  const cyanMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.6 });

  const body = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), voidMat);
  body.position.y = 2.4;
  body.scale.set(1.1, 1.35, 0.9);
  body.castShadow = true;

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), cyanMat);
  core.position.set(0, 2.4, 0.65);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.84, 0.84), voidMat);
  head.position.y = 3.9;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.2, 0.08), plasmaMat);
  visor.position.set(0, 3.92, 0.44);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.09, 8, 28), plasmaMat);
  ring1.position.y = 2.4;
  ring1.rotation.x = Math.PI / 3;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.07, 8, 24), cyanMat);
  ring2.position.y = 2.4;
  ring2.rotation.y = Math.PI / 3;

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.4, 0.44), voidMat);
  leftArm.position.set(-1.35, 2.4, 0.2);
  const rightArm = leftArm.clone();
  rightArm.position.x = 1.35;

  group.add(body, core, head, visor, ring1, ring2, leftArm, rightArm);
  group.userData = { body, ring1, ring2, leftArm, rightArm };
  return group;
}

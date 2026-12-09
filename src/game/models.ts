import * as THREE from 'three';
import { LootKind, OutfitConfig, WeaponId } from '../types/game';
import { WEAPONS } from './constants';
import type { createVillageTextures } from './textures';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface CharacterRig {
  group: THREE.Group;
  headGroup: THREE.Group;
  torsoMesh: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponAnchor: THREE.Group;
  helmetMesh: THREE.Mesh;
  vestMesh: THREE.Mesh;
  hitMeshes: THREE.Mesh[];
  muzzleFlash: THREE.Mesh;
}

/**
 * Builds a composite 10+ part procedural Bihari Battle Royale operator
 * supporting Kurta-Dhoti, Bihari Commando (Kurta + Vest), or Kurta-Pajama,
 * plus Gamcha/Pagri headwear and articulated limbs + weapon mount.
 */
export function buildCharacterRig(
  outfit: OutfitConfig,
  gamchaTexture: THREE.Texture,
  isBot = false,
): CharacterRig {
  const group = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];

  const skinMat = new THREE.MeshStandardMaterial({
    color: isBot ? '#B67B52' : '#C68B59',
    roughness: 0.72,
    metalness: 0.04,
  });

  const kurtaMat = new THREE.MeshStandardMaterial({
    color: outfit.kurtaColor,
    roughness: 0.85,
    metalness: 0.03,
  });

  const lowerColor =
    outfit.style === 'kurta_dhoti'
      ? '#EFECE2'
      : outfit.style === 'tactical_kurta'
        ? '#2F3629'
        : '#E5E7EB';

  const lowerMat = new THREE.MeshStandardMaterial({
    color: lowerColor,
    roughness: 0.86,
    metalness: 0.04,
  });

  const gamchaMat = new THREE.MeshStandardMaterial({
    color: outfit.gamchaColor,
    map: gamchaTexture,
    roughness: 0.8,
    metalness: 0.04,
  });

  const vestMat = new THREE.MeshStandardMaterial({
    color: '#252A30',
    roughness: 0.55,
    metalness: 0.25,
  });

  const bootMat = new THREE.MeshStandardMaterial({
    color: '#2A1E17',
    roughness: 0.7,
    metalness: 0.15,
  });

  // Legs (pivoted at hip y = 0.82)
  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.82, 0);

    const thighWidth = outfit.style === 'kurta_dhoti' ? 0.21 : 0.17;
    const thigh = new THREE.Mesh(
      new THREE.BoxGeometry(thighWidth, 0.44, thighWidth),
      lowerMat,
    );
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    thigh.userData.hitPart = 'body';
    legPivot.add(thigh);
    hitMeshes.push(thigh);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.065, 0.36, 8),
      lowerMat,
    );
    shin.position.y = -0.58;
    shin.castShadow = true;
    shin.userData.hitPart = 'body';
    legPivot.add(shin);
    hitMeshes.push(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.22), bootMat);
    shoe.position.set(0, -0.77, 0.03);
    shoe.castShadow = true;
    legPivot.add(shoe);

    return legPivot;
  };

  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);
  group.add(leftLeg, rightLeg);

  // Torso (Kurta body + flowing kurta tail)
  const torsoMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.58, 0.26),
    kurtaMat,
  );
  torsoMesh.position.y = 1.12;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoMesh.userData.hitPart = 'body';
  group.add(torsoMesh);
  hitMeshes.push(torsoMesh);

  // Kurta hem / dhoti waist band
  const kurtaSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.27, 0.24, 10),
    kurtaMat,
  );
  kurtaSkirt.position.y = 0.84;
  kurtaSkirt.castShadow = true;
  group.add(kurtaSkirt);

  // Gamcha scarf draped over shoulder
  const gamchaDrape = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.54, 0.29),
    gamchaMat,
  );
  gamchaDrape.position.set(-0.16, 1.13, 0);
  gamchaDrape.castShadow = true;
  group.add(gamchaDrape);

  // Tactical Vest (visible on Bihari Commando outfit OR when Lv2/Lv3 vest picked up)
  const vestMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.44, 0.31),
    vestMat,
  );
  vestMesh.position.y = 1.15;
  vestMesh.visible = outfit.style === 'tactical_kurta';
  vestMesh.castShadow = true;
  group.add(vestMesh);

  // Head Group (pivoted at neck y = 1.44)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.44, 0);
  group.add(headGroup);

  const headMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.29, 0.28),
    skinMat,
  );
  headMesh.position.y = 0.16;
  headMesh.castShadow = true;
  headMesh.userData.hitPart = 'head';
  headGroup.add(headMesh);
  hitMeshes.push(headMesh);

  // Hair / Beard / Mustache accent for authentic Bihari look
  const hairMat = new THREE.MeshStandardMaterial({ color: '#1B1917', roughness: 0.9 });
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.3), hairMat);
  hairTop.position.set(0, 0.3, 0);
  headGroup.add(hairTop);

  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.03, 0.03), hairMat);
  mustache.position.set(0, 0.11, 0.145);
  headGroup.add(mustache);

  // Headwear (Gamcha tie, Mithila Pagri, or Desa Cap)
  if (outfit.headwear === 'gamcha_band') {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.07, 0.31), gamchaMat);
    band.position.set(0, 0.25, 0);
    headGroup.add(band);
  } else if (outfit.headwear === 'mithila_pagri') {
    const pagri = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.06, 8, 14),
      gamchaMat,
    );
    pagri.rotation.x = Math.PI / 2;
    pagri.position.set(0, 0.29, 0);
    headGroup.add(pagri);
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 6), gamchaMat);
    crest.position.set(0.06, 0.36, 0.04);
    headGroup.add(crest);
  } else {
    const capCrown = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.3), gamchaMat);
    capCrown.position.set(0, 0.29, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.14), vestMat);
    visor.position.set(0, 0.25, 0.19);
    headGroup.add(capCrown, visor);
  }

  // Upgradeable Combat Helmet mesh (shown when helmet tier >= 2)
  const helmetMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.4, metalness: 0.5 }),
  );
  helmetMesh.position.set(0, 0.21, 0);
  helmetMesh.visible = false;
  headGroup.add(helmetMesh);

  // Arms (pivoted at shoulder y = 1.34)
  const makeArm = (xOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 1.34, 0);

    const sleeve = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.32, 0.14),
      kurtaMat,
    );
    sleeve.position.y = -0.14;
    sleeve.castShadow = true;
    armPivot.add(sleeve);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.05, 0.26, 8),
      skinMat,
    );
    forearm.position.y = -0.39;
    forearm.castShadow = true;
    armPivot.add(forearm);

    return armPivot;
  };

  const leftArm = makeArm(-0.31);
  const rightArm = makeArm(0.31);
  group.add(leftArm, rightArm);

  // Weapon anchor attached to right arm
  const weaponAnchor = new THREE.Group();
  weaponAnchor.position.set(0, -0.46, 0.12);
  rightArm.add(weaponAnchor);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 6),
    new THREE.MeshBasicMaterial({ color: '#FDE047' }),
  );
  muzzleFlash.visible = false;
  weaponAnchor.add(muzzleFlash);

  return {
    group,
    headGroup,
    torsoMesh,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponAnchor,
    helmetMesh,
    vestMesh,
    hitMeshes,
    muzzleFlash,
  };
}

/**
 * Builds a multi-part 3D weapon mesh for Bans Lathi, Desi Katta, AKM-47, S12K, Kar98k, or Groza.
 */
export function buildWeaponMesh(weaponId: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({
    color: '#22262B',
    roughness: 0.35,
    metalness: 0.78,
  });
  const wood = new THREE.MeshStandardMaterial({
    color: '#7C4A26',
    roughness: 0.78,
    metalness: 0.05,
  });
  const bamboo = new THREE.MeshStandardMaterial({
    color: '#C79B4B',
    roughness: 0.62,
    metalness: 0.05,
  });

  if (weaponId === 'lathi') {
    // Authentic ringed bamboo Bans Lathi with iron ferrule & brass tip
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 1.55, 10), bamboo);
    staff.rotation.x = Math.PI / 2;
    staff.position.z = 0.42;
    g.add(staff);

    for (let i = -2; i <= 2; i++) {
      const node = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 10), wood);
      node.position.z = 0.42 + i * 0.28;
      g.add(node);
    }

    const brassTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.029, 0.025, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.3, metalness: 0.85 }),
    );
    brassTip.rotation.x = Math.PI / 2;
    brassTip.position.z = 1.15;
    g.add(brassTip);
    return g;
  }

  if (weaponId === 'katta') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.32, 8), metal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 0.18);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.18), metal);
    body.position.set(0, 0.02, 0.05);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.14, 0.07), wood);
    grip.position.set(0, -0.06, 0.0);
    grip.rotation.x = -0.28;
    g.add(barrel, body, grip);
    return g;
  }

  // Long rifles (AKM, S12K, Kar98k, Groza)
  const specColor = new THREE.MeshStandardMaterial({
    color: WEAPONS[weaponId].color,
    roughness: 0.42,
    metalness: 0.5,
  });

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.38), metal);
  receiver.position.set(0, 0.03, 0.16);
  const barrelLen = weaponId === 'kar98k' ? 0.62 : weaponId === 's12k' ? 0.42 : 0.46;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, barrelLen, 8), metal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.055, 0.35 + barrelLen * 0.42);

  const stock = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.11, 0.24),
    weaponId === 'groza' ? specColor : wood,
  );
  stock.position.set(0, 0.01, -0.1);

  g.add(receiver, barrel, stock);

  if (weaponId === 'akm47' || weaponId === 'groza') {
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.18, 0.07), specColor);
    mag.position.set(0, -0.08, 0.2);
    mag.rotation.x = 0.25;
    g.add(mag);
  }
  if (weaponId === 'kar98k') {
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 8), metal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.11, 0.16);
    g.add(scope);
  }
  return g;
}

/**
 * Builds glowing 3D loot pickup meshes with clear silhouette + Bihari props (Sattu kulhad/bottle, Litti box, etc.)
 */
export function buildLootMesh(kind: LootKind): THREE.Group {
  const g = new THREE.Group();

  const ringColor =
    kind === 'sattu_drink'
      ? '#F59E0B'
      : kind === 'litti_medkit'
        ? '#10B981'
        : kind.includes('lv3') || kind === 'weapon_groza'
          ? '#A855F7'
          : kind.startsWith('weapon_')
            ? '#38BDF8'
            : '#94A3B8';

  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.42, 20),
    new THREE.MeshBasicMaterial({
      color: ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    }),
  );
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = 0.03;
  g.add(glowRing);

  const itemHolder = new THREE.Group();
  itemHolder.position.y = 0.26;
  g.add(itemHolder);

  if (kind === 'sattu_drink') {
    // Earthen Matka / Kulhad Sattu Energy Bottle with golden saffron band
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.34, 12),
      new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.55, metalness: 0.1 }),
    );
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.118, 0.122, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.4, emissive: '#92400E' }),
    );
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.07, 0.07, 10),
      new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.4 }),
    );
    cap.position.y = 0.2;
    itemHolder.add(bottle, label, cap);
  } else if (kind === 'litti_medkit') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.18, 0.28),
      new THREE.MeshStandardMaterial({ color: '#065F46', roughness: 0.55 }),
    );
    const cross1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.03, 0.06),
      new THREE.MeshBasicMaterial({ color: '#ECFDF5' }),
    );
    cross1.position.y = 0.1;
    const cross2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.03, 0.18),
      new THREE.MeshBasicMaterial({ color: '#ECFDF5' }),
    );
    cross2.position.y = 0.1;
    itemHolder.add(box, cross1, cross2);
  } else if (kind.startsWith('weapon_')) {
    const wId = kind.replace('weapon_', '') as WeaponId;
    const wMesh = buildWeaponMesh(wId);
    wMesh.scale.setScalar(0.95);
    wMesh.rotation.z = 0.3;
    itemHolder.add(wMesh);
  } else if (kind.startsWith('helmet_')) {
    const tier3 = kind === 'helmet_lv3';
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
      new THREE.MeshStandardMaterial({
        color: tier3 ? '#312E81' : '#334155',
        roughness: 0.35,
        metalness: 0.6,
      }),
    );
    itemHolder.add(dome);
  } else if (kind.startsWith('vest_')) {
    const tier3 = kind === 'vest_lv3';
    const vest = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.32, 0.16),
      new THREE.MeshStandardMaterial({
        color: tier3 ? '#581C87' : '#3F3F46',
        roughness: 0.5,
        metalness: 0.35,
      }),
    );
    itemHolder.add(vest);
  } else {
    // Ammo pack
    const ammoBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.18, 0.22),
      new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.65, metalness: 0.2 }),
    );
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.29, 0.05, 0.23),
      new THREE.MeshStandardMaterial({ color: '#FBBF24', roughness: 0.4, metalness: 0.6 }),
    );
    itemHolder.add(ammoBox, band);
  }

  return g;
}

export interface WorldBuildResult {
  colliders: ColliderBox[];
  waterMesh: THREE.Mesh;
}

/**
 * Builds the continuous 3D Bihar Village & Ganga Ghat arena:
 * - North-West: Iconic Golghar Granary Dome + Brick Kiln (Bhatta) Chimney
 * - Center: Chai Tapri, Sattu Carts, Haat Bazaar, Parked Auto-Rickshaws
 * - North-East: Khaprail Clay-Tile Courtyard Houses
 * - South: Terraced Ganga Ghat Sandstone Steps, Wooden Boats, Mustard Fields & River
 */
export function buildBihariVillageWorld(
  scene: THREE.Scene,
  textures: ReturnType<typeof createVillageTextures>,
): WorldBuildResult {
  const colliders: ColliderBox[] = [];

  const addCollider = (x: number, z: number, w: number, d: number, h: number) => {
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      maxY: h,
    });
  };

  // 1. Main Village Terrain (extended far beyond playable boundary for horizon depth)
  const groundGeo = new THREE.PlaneGeometry(420, 420);
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.groundMap,
    roughness: 0.94,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Dirt Village Roads (offset Y >= 0.02 to prevent Z-fighting)
  const roadMat = new THREE.MeshStandardMaterial({
    color: '#A18258',
    roughness: 0.95,
    metalness: 0.01,
  });
  const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(10, 175), roadMat);
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.set(0, 0.03, -14);
  roadNS.receiveShadow = true;
  const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(185, 9), roadMat);
  roadEW.rotation.x = -Math.PI / 2;
  roadEW.position.set(0, 0.035, -18);
  roadEW.receiveShadow = true;
  scene.add(roadNS, roadEW);

  // Shared materials
  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.brickMap,
    roughness: 0.85,
    metalness: 0.04,
  });
  const mudPlasterMat = new THREE.MeshStandardMaterial({
    color: '#D5B895',
    roughness: 0.9,
    metalness: 0.02,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roofMap,
    roughness: 0.8,
    metalness: 0.06,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    roughness: 0.82,
    metalness: 0.05,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#6B4423',
    roughness: 0.86,
    metalness: 0.03,
  });
  const tinBlueMat = new THREE.MeshStandardMaterial({
    color: '#3B6E8C',
    roughness: 0.55,
    metalness: 0.45,
  });

  // 2. Iconic Golghar Granary Dome (North-West Landmark at x=-52, z=-56)
  const golgharGroup = new THREE.Group();
  golgharGroup.position.set(-52, 0, -56);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 1.4, 24), stoneMat);
  plinth.position.y = 0.7;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(10.2, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54),
    mudPlasterMat,
  );
  dome.scale.set(1, 1.25, 1);
  dome.position.y = 1.4;
  dome.castShadow = true;
  dome.receiveShadow = true;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.3, 1.4, 16), brickMat);
  crown.position.y = 14.1;
  crown.castShadow = true;

  // Spiral steps bands wrapping Golghar
  for (let i = 0; i < 6; i++) {
    const stairRing = new THREE.Mesh(
      new THREE.TorusGeometry(10.4 - i * 1.15, 0.35, 6, 20, Math.PI * 0.9),
      stoneMat,
    );
    stairRing.rotation.x = Math.PI / 2;
    stairRing.rotation.z = i * 0.85;
    stairRing.position.y = 2.1 + i * 1.9;
    golgharGroup.add(stairRing);
  }
  golgharGroup.add(plinth, dome, crown);
  scene.add(golgharGroup);
  addCollider(-52, -56, 20.5, 20.5, 14);

  // Brick Kiln (Bhatta) Tall Chimney near Golghar Ridge (-76, -34)
  const bhatta = new THREE.Group();
  bhatta.position.set(-76, 0, -34);
  const kilnBase = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 7, 3.2, 16), brickMat);
  kilnBase.position.y = 1.6;
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.5, 18, 14), brickMat);
  chimney.position.y = 11.5;
  chimney.castShadow = true;
  const chimneyRim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.25, 8, 14), mudPlasterMat);
  chimneyRim.rotation.x = Math.PI / 2;
  chimneyRim.position.y = 20.4;
  bhatta.add(kilnBase, chimney, chimneyRim);
  scene.add(bhatta);
  addCollider(-76, -34, 11.5, 11.5, 18);

  // 3. Khaprail Village Houses (Composite multi-part structures)
  const buildKhaprailHouse = (x: number, z: number, w: number, d: number, h: number, rotY = 0) => {
    const house = new THREE.Group();
    house.position.set(x, 0, z);
    house.rotation.y = rotY;

    const plinthMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.4, d + 0.6), stoneMat);
    plinthMesh.position.y = 0.2;
    plinthMesh.receiveShadow = true;

    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), brickMat);
    walls.position.y = 0.4 + h / 2;
    walls.castShadow = true;
    walls.receiveShadow = true;

    const plasterBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.08, h * 0.45, d + 0.08),
      mudPlasterMat,
    );
    plasterBand.position.y = 0.4 + h * 0.72;

    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.2, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.4 + h + 1.05;
    roof.castShadow = true;

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.1, 0.16), woodMat);
    door.position.set(0, 1.45, d / 2 + 0.04);

    // Bamboo veranda posts
    for (const px of [-w * 0.36, w * 0.36]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, h, 8), woodMat);
      post.position.set(px, 0.4 + h / 2, d / 2 + 1.1);
      post.castShadow = true;
      house.add(post);
    }
    const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.14, 1.6), tinBlueMat);
    awning.position.set(0, h + 0.1, d / 2 + 0.75);
    awning.rotation.x = 0.18;

    house.add(plinthMesh, walls, plasterBand, roof, door, awning);
    scene.add(house);

    // Axis-aligned collider approximation
    const cw = Math.abs(Math.cos(rotY)) * w + Math.abs(Math.sin(rotY)) * d;
    const cd = Math.abs(Math.sin(rotY)) * w + Math.abs(Math.cos(rotY)) * d;
    addCollider(x, z, cw, cd, h + 2.5);
  };

  buildKhaprailHouse(44, -46, 9, 7, 3.8, 0);
  buildKhaprailHouse(62, -38, 8, 6.5, 3.6, Math.PI / 2);
  buildKhaprailHouse(42, -26, 7.5, 6, 3.5, 0);
  buildKhaprailHouse(60, 8, 8.5, 7, 3.8, -Math.PI / 2);
  buildKhaprailHouse(-42, 6, 8.5, 6.5, 3.7, 0);
  buildKhaprailHouse(-64, 18, 9, 7, 3.9, Math.PI / 2);
  buildKhaprailHouse(24, -64, 10, 7, 4.0, 0);

  // 4. Chai Tapri & Sattu Bazaar Stalls (Center Arena)
  const buildTapriStall = (x: number, z: number, accentColor: string, rotY = 0) => {
    const stall = new THREE.Group();
    stall.position.set(x, 0, z);
    stall.rotation.y = rotY;

    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 1.8), woodMat);
    counter.position.y = 0.55;
    counter.castShadow = true;
    counter.receiveShadow = true;

    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.12, 2.4),
      new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.8 }),
    );
    cloth.position.y = 2.65;
    cloth.castShadow = true;

    for (const [px, pz] of [
      [-1.9, -0.8],
      [1.9, -0.8],
      [-1.9, 0.8],
      [1.9, 0.8],
    ]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.7, 6), woodMat);
      pole.position.set(px, 1.35, pz);
      stall.add(pole);
    }

    // Clay Kulhad / Matka pots on counter
    for (let k = -1; k <= 1; k++) {
      const matka = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.72 }),
      );
      matka.position.set(k * 0.9, 1.28, 0);
      stall.add(matka);
    }

    stall.add(counter, cloth);
    scene.add(stall);
    const cw = Math.abs(Math.cos(rotY)) * 4.2 + Math.abs(Math.sin(rotY)) * 1.9;
    const cd = Math.abs(Math.sin(rotY)) * 4.2 + Math.abs(Math.cos(rotY)) * 1.9;
    addCollider(x, z, cw, cd, 2.7);
  };

  buildTapriStall(-7, -7, '#DC2626', 0.12);
  buildTapriStall(10, -4, '#F59E0B', -0.2);
  buildTapriStall(-6, 11, '#0891B2', Math.PI / 2);
  buildTapriStall(12, 13, '#16A34A', -Math.PI / 2);

  // 5. Iconic Yellow-Green Bihari Auto-Rickshaws (Tuktuk) as Tactical Cover
  const buildAutoRickshaw = (x: number, z: number, rotY: number) => {
    const auto = new THREE.Group();
    auto.position.set(x, 0, z);
    auto.rotation.y = rotY;

    const greenMat = new THREE.MeshStandardMaterial({
      color: '#15803D',
      roughness: 0.42,
      metalness: 0.4,
    });
    const yellowMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      roughness: 0.45,
      metalness: 0.35,
    });
    const blackMat = new THREE.MeshStandardMaterial({ color: '#18181B', roughness: 0.8 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 2.9), greenMat);
    chassis.position.y = 0.65;
    chassis.castShadow = true;

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.95, 2.2), yellowMat);
    hood.position.set(0, 1.45, -0.25);
    hood.castShadow = true;

    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 0.9, 8), greenMat);
    nose.position.set(0, 0.85, 1.35);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.55, 0.08),
      new THREE.MeshStandardMaterial({ color: '#93C5FD', roughness: 0.15, metalness: 0.3 }),
    );
    windshield.position.set(0, 1.5, 0.88);
    windshield.rotation.x = -0.22;

    for (const [wx, wz] of [
      [0, 1.35],
      [-0.75, -1.0],
      [0.75, -1.0],
    ]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12), blackMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.28, wz);
      auto.add(wheel);
    }

    auto.add(chassis, hood, nose, windshield);
    scene.add(auto);
    const cw = Math.abs(Math.cos(rotY)) * 1.6 + Math.abs(Math.sin(rotY)) * 3.0;
    const cd = Math.abs(Math.sin(rotY)) * 1.6 + Math.abs(Math.cos(rotY)) * 3.0;
    addCollider(x, z, cw, cd, 2.0);
  };

  buildAutoRickshaw(-16, -24, 0.6);
  buildAutoRickshaw(18, -14, -0.9);
  buildAutoRickshaw(-24, 34, 0.25);
  buildAutoRickshaw(34, 28, 1.3);

  // 6. Terraced Ganga Ghat Steps & Riverfront (South side z = 58..75+)
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(220, 0.35, 3.6), stoneMat);
    step.position.set(0, 0.17 - s * 0.18, 56 + s * 3.4);
    step.receiveShadow = true;
    scene.add(step);
  }

  // Ghat Chhatris (Sandstone River Pavilions)
  const buildGhatChhatri = (x: number, z: number) => {
    const chhatri = new THREE.Group();
    chhatri.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.5, 5.2), stoneMat);
    base.position.y = 0.25;
    for (const [px, pz] of [
      [-2.1, -2.1],
      [2.1, -2.1],
      [-2.1, 2.1],
      [2.1, 2.1],
    ]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 3.4, 8), stoneMat);
      pillar.position.set(px, 2.0, pz);
      pillar.castShadow = true;
      chhatri.add(pillar);
    }
    const roofDome = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      stoneMat,
    );
    roofDome.position.y = 3.7;
    roofDome.castShadow = true;
    chhatri.add(base, roofDome);
    scene.add(chhatri);
    addCollider(x, z, 5.2, 5.2, 5);
  };

  buildGhatChhatri(-34, 52);
  buildGhatChhatri(26, 52);

  // Ganga River Water Plane (z = 70 to +210)
  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 180),
    new THREE.MeshStandardMaterial({
      map: textures.waterMap,
      roughness: 0.22,
      metalness: 0.45,
      color: '#2A6F82',
    }),
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, -0.55, 160);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // Wooden Country Boats Moored at Ganga Ghat
  const buildWoodenBoat = (x: number, z: number, rotY: number) => {
    const boat = new THREE.Group();
    boat.position.set(x, -0.3, z);
    boat.rotation.y = rotY;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.65, 6.2), woodMat);
    hull.castShadow = true;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.8, 4), woodMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.z = Math.PI / 4;
    bow.position.z = 3.6;
    boat.add(hull, bow);
    scene.add(boat);
  };

  buildWoodenBoat(-20, 74, 0.2);
  buildWoodenBoat(14, 76, -0.15);
  buildWoodenBoat(48, 75, 0.1);

  // 7. Sarson (Mustard) Fields & Low Sandbag/Brick Cover Walls
  const sarsonMat = new THREE.MeshStandardMaterial({
    color: '#D9A71A',
    roughness: 0.9,
    metalness: 0.02,
  });
  const sarsonStalk = new THREE.MeshStandardMaterial({ color: '#4D7C0F', roughness: 0.9 });
  const sarsonPatches = [
    [-72, 42],
    [-64, 48],
    [64, 42],
    [72, 34],
    [16, -42],
  ];
  sarsonPatches.forEach(([sx, sz]) => {
    const patch = new THREE.Group();
    patch.position.set(sx, 0, sz);
    const stalkBed = new THREE.Mesh(new THREE.BoxGeometry(11, 0.65, 9), sarsonStalk);
    stalkBed.position.y = 0.32;
    const bloomTop = new THREE.Mesh(new THREE.BoxGeometry(11, 0.3, 9), sarsonMat);
    bloomTop.position.y = 0.78;
    patch.add(stalkBed, bloomTop);
    scene.add(patch);
  });

  // Tactical Low Brick/Sandbag Cover Walls around Maidan
  const coverPositions: Array<[number, number, number, number]> = [
    [-22, -16, 6, 0],
    [22, -26, 6, Math.PI / 2],
    [-14, 24, 7, 0.2],
    [18, 22, 6, -0.3],
    [0, -34, 8, 0],
    [-34, -22, 6, Math.PI / 2],
    [40, 2, 7, 0.1],
  ];
  coverPositions.forEach(([cx, cz, len, rot]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 1.25, 0.8), brickMat);
    wall.position.set(cx, 0.62, cz);
    wall.rotation.y = rot;
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);
    const cw = Math.abs(Math.cos(rot)) * len + Math.abs(Math.sin(rot)) * 0.9;
    const cd = Math.abs(Math.sin(rot)) * len + Math.abs(Math.cos(rot)) * 0.9;
    addCollider(cx, cz, cw, cd, 1.3);
  });

  // 8. Instanced Neem & Banyan Village Trees (natural perimeter + village shade)
  const treeCoords: Array<[number, number]> = [
    [-28, -42],
    [-12, -56],
    [14, -52],
    [34, -58],
    [76, -54],
    [82, -16],
    [78, 16],
    [84, 48],
    [-82, 4],
    [-86, 36],
    [-80, -64],
    [-24, 30],
    [32, -12],
    [52, 32],
    [-54, 34],
    [8, 34],
    [-95, -88],
    [-40, -92],
    [10, -92],
    [65, -90],
    [94, -84],
    [96, -32],
    [94, 22],
    [-96, -24],
    [-95, 28],
    [-94, 60],
    [95, 58],
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.6, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.9 });
  const canopyGeo = new THREE.DodecahedronGeometry(2.5, 1);
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#3F6E2A', roughness: 0.85 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
  trunkInst.castShadow = true;
  canopyInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  treeCoords.forEach(([tx, tz], i) => {
    const scale = 0.88 + ((i * 19) % 30) / 100;
    dummy.position.set(tx, 1.8 * scale, tz);
    dummy.scale.set(scale, scale, scale);
    dummy.rotation.y = i * 1.1;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 4.3 * scale, tz);
    dummy.scale.set(scale * 1.12, scale * 0.88, scale * 1.12);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(i, dummy.matrix);

    tint.setHSL(0.27 + ((i % 5) - 2) * 0.012, 0.48, 0.28 + (i % 3) * 0.03);
    canopyInst.setColorAt(i, tint);

    addCollider(tx, tz, 1.0, 1.0, 4.5);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  scene.add(trunkInst, canopyInst);

  // Natural perimeter bamboo fencing & earthen embankments on N/W/E edges
  const fenceCoords: Array<[number, number, number, number]> = [
    [0, -104, 212, 2.2],
    [-104, -15, 2.2, 180],
    [104, -15, 2.2, 180],
  ];
  fenceCoords.forEach(([fx, fz, fw, fd]) => {
    const berm = new THREE.Mesh(
      new THREE.BoxGeometry(fw, 2.6, fd),
      new THREE.MeshStandardMaterial({ color: '#6E5A3E', roughness: 0.95 }),
    );
    berm.position.set(fx, 1.3, fz);
    berm.receiveShadow = true;
    scene.add(berm);
  });

  return { colliders, waterMesh };
}

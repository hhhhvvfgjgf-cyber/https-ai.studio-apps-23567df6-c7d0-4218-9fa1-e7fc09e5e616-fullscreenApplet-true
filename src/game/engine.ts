import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DropSectorId,
  GamePhase,
  HudSnapshot,
  KillFeedItem,
  LootKind,
  MatchTelemetry,
  OutfitConfig,
  RadarActor,
  WeaponId,
} from '../types/game';
import {
  BIHARI_BOT_NAMES,
  DROP_SECTORS,
  GAMCHA_PALETTES,
  KURTA_PALETTES,
  TOTAL_SURVIVORS,
  WATER_Z_THRESHOLD,
  WEAPONS,
  WORLD_HALF_SIZE,
  ZONE_PHASES,
} from './constants';
import { soundEngine } from './audio';
import {
  buildBihariVillageWorld,
  buildCharacterRig,
  buildLootMesh,
  buildWeaponMesh,
  CharacterRig,
  ColliderBox,
} from './models';
import { createVillageTextures } from './textures';

interface WeaponInstance {
  id: WeaponId;
  magAmmo: number;
  reserveAmmo: number;
}

interface BotActor {
  id: string;
  name: string;
  rig: CharacterRig;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  alive: boolean;
  weaponId: WeaponId;
  outfit: OutfitConfig;
  patrolTargetX: number;
  patrolTargetZ: number;
  nextFireAt: number;
  strafeDir: number;
  strafeSwitchAt: number;
  walkPhase: number;
  muzzleOffAt: number;
}

interface LootEntity {
  id: string;
  kind: LootKind;
  label: string;
  x: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
}

interface TracerLine {
  mesh: THREE.Line;
  expiresAt: number;
}

interface EngineCallbacks {
  onPhaseChange: (phase: GamePhase) => void;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onMatchEnd: (telemetry: MatchTelemetry) => void;
  onContextLost: (lost: boolean) => void;
}

// Reusable math objects outside render loop (zero GC)
const _raycaster = new THREE.Raycaster();
const _origin = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function randomOutfit(): OutfitConfig {
  const styles: OutfitConfig['style'][] = ['kurta_dhoti', 'tactical_kurta', 'gamcha_pajama'];
  const headwears: OutfitConfig['headwear'][] = ['gamcha_band', 'mithila_pagri', 'desa_cap'];
  return {
    style: styles[Math.floor(Math.random() * styles.length)],
    kurtaColor: KURTA_PALETTES[Math.floor(Math.random() * KURTA_PALETTES.length)].hex,
    gamchaColor: GAMCHA_PALETTES[Math.floor(Math.random() * GAMCHA_PALETTES.length)].hex,
    headwear: headwears[Math.floor(Math.random() * headwears.length)],
  };
}

export class PatnaRoyaleEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  private textures!: ReturnType<typeof createVillageTextures>;
  private colliders: ColliderBox[] = [];
  private waterMesh!: THREE.Mesh;

  // Game state
  private phase: GamePhase = 'lobby';
  private selectedSector: DropSectorId = 'bazaar';
  private playerOutfit: OutfitConfig = {
    style: 'kurta_dhoti',
    kurtaColor: KURTA_PALETTES[0].hex,
    gamchaColor: GAMCHA_PALETTES[0].hex,
    headwear: 'gamcha_band',
  };

  // Player state
  private playerRig!: CharacterRig;
  private parachuteGroup!: THREE.Group;
  private playerWeaponMeshes: Partial<Record<WeaponId, THREE.Group>> = {};
  private px = 0;
  private py = 0;
  private pz = 0;
  private vy = 0;
  private yaw = 0;
  private pitch = 0.12;
  private hp = 100;
  private boost = 0;
  private sattuBuffSec = 0;
  private helmetTier = 1;
  private vestTier = 1;
  private stance: 'stand' | 'crouch' = 'stand';
  private isAiming = false;
  private isFiring = false;
  private isReloading = false;
  private reloadTimer = 0;
  private isHealing = false;
  private healType: 'medkit' | 'sattu' | null = null;
  private healTimer = 0;
  private activeSlot = 0;
  private slots: Array<WeaponInstance | null> = [null, null, null];
  private medkits = 1;
  private sattuDrinks = 1;
  private nextPlayerFireAt = 0;
  private meleeSwingTimer = 0;
  private muzzleOffAt = 0;
  private walkPhase = 0;

  // Telemetry & Match stats
  private matchStartTime = 0;
  private kills = 0;
  private headshots = 0;
  private damageDealt = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private healsUsed = 0;
  private boostsUsed = 0;
  private distanceMoved = 0;
  private zoneDamageTaken = 0;
  private weaponsUsedSet = new Set<string>();

  // Entities
  private bots: BotActor[] = [];
  private lootItems: LootEntity[] = [];
  private tracers: TracerLine[] = [];
  private gunfirePings: Array<{ x: number; z: number; expiresAt: number }> = [];
  private killFeed: KillFeedItem[] = [];

  // Airdrop
  private airdropMesh!: THREE.Group;
  private airdropX = 0;
  private airdropZ = 0;
  private airdropY = 60;
  private airdropActive = false;
  private airdropLooted = false;
  private airdropSpawned = false;

  // Zone
  private zoneMesh!: THREE.Mesh;
  private zonePhaseIdx = 0;
  private zoneState: 'waiting' | 'shrinking' = 'waiting';
  private zoneTimer = 18;
  private zoneCX = 0;
  private zoneCZ = 0;
  private zoneR = 115;
  private zoneStartCX = 0;
  private zoneStartCZ = 0;
  private zoneStartR = 115;
  private nextZoneCX = 0;
  private nextZoneCZ = 0;
  private nextZoneR = 72;

  // Feedback
  private hitmarkerUntil = 0;
  private hitmarkerHeadshot = false;
  private damageFlash = 0;
  private damageDirDeg: number | null = null;
  private radioCallout: string | null = null;
  private radioUntil = 0;
  private lastHudPush = 0;

  // Input state
  private keys: Record<string, boolean> = {};
  private pointerLocked = false;
  private touchMoveVec = { x: 0, y: 0 };

  // Lobby preview camera
  private lobbyAngle = 0;
  private lobbyFocusPos = new THREE.Vector3(2, 2, -6);

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.initThree();
    this.bindEvents();
    this.startLoop();
  }

  private initThree() {
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color('#D9B98C');
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2('#D9B98C', 0.0058);

    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.15, 320);

    // Studio IBL environment for crisp metal/water reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm golden-hour Bihari sunlight + cool sky/ground fill
    const hemi = new THREE.HemisphereLight('#FFEBD2', '#5C4A33', 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF0CC', 1.85);
    sun.position.set(65, 92, 42);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -95;
    sun.shadow.camera.right = 95;
    sun.shadow.camera.top = 95;
    sun.shadow.camera.bottom = -95;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 230;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight('#93C5FD', 0.45);
    rim.position.set(-60, 40, -70);
    this.scene.add(rim);

    // Build textures & Bihar village world
    this.textures = createVillageTextures(this.renderer.capabilities.getMaxAnisotropy());
    const world = buildBihariVillageWorld(this.scene, this.textures);
    this.colliders = world.colliders;
    this.waterMesh = world.waterMesh;

    // Electric Cyan Safe Zone Wall
    const zoneGeo = new THREE.CylinderGeometry(1, 1, 55, 48, 1, true);
    const zoneMat = new THREE.MeshBasicMaterial({
      color: '#06B6D4',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
    this.zoneMesh.position.y = 27.5;
    this.zoneMesh.visible = false;
    this.scene.add(this.zoneMesh);

    // Parachute canopy + Airdrop crate
    this.buildParachuteAndAirdrop();

    // Initial Player Rig in Lobby showcase
    this.rebuildPlayerRig();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildParachuteAndAirdrop() {
    this.parachuteGroup = new THREE.Group();
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
      new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        roughness: 0.7,
        side: THREE.DoubleSide,
      }),
    );
    canopy.position.y = 3.2;
    this.parachuteGroup.add(canopy);
    for (const [cx, cz] of [
      [-1.4, 0],
      [1.4, 0],
      [0, -1.4],
      [0, 1.4],
    ]) {
      const cordGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 1.5, 0),
        new THREE.Vector3(cx, 3.2, cz),
      ]);
      this.parachuteGroup.add(
        new THREE.Line(cordGeo, new THREE.LineBasicMaterial({ color: '#E5E7EB' })),
      );
    }
    this.parachuteGroup.visible = false;
    this.scene.add(this.parachuteGroup);

    // Supply Airdrop Crate
    this.airdropMesh = new THREE.Group();
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1.5, 1.8),
      new THREE.MeshStandardMaterial({ color: '#991B1B', roughness: 0.55, metalness: 0.25 }),
    );
    crate.position.y = 0.75;
    crate.castShadow = true;
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.25, 1.9),
      new THREE.MeshStandardMaterial({ color: '#1E3A8A', roughness: 0.45, metalness: 0.4 }),
    );
    lid.position.y = 1.55;
    const smokeBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.36, 26, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#EF4444',
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    smokeBeam.position.y = 14;
    this.airdropMesh.add(crate, lid, smokeBeam);
    this.airdropMesh.visible = false;
    this.scene.add(this.airdropMesh);
  }

  public setOutfit(outfit: OutfitConfig) {
    this.playerOutfit = { ...outfit };
    this.rebuildPlayerRig();
  }

  public setDropSector(sectorId: DropSectorId) {
    this.selectedSector = sectorId;
    const sector = DROP_SECTORS.find((s) => s.id === sectorId);
    if (sector) {
      this.lobbyFocusPos.set(sector.spawnX, 2, sector.spawnZ);
      if (this.phase === 'lobby') {
        this.playerRig.group.position.set(sector.spawnX, 0, sector.spawnZ);
      }
    }
  }

  private rebuildPlayerRig() {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.group);
    }
    this.playerRig = buildCharacterRig(this.playerOutfit, this.textures.gamchaMap, false);
    this.playerWeaponMeshes = {};
    (['lathi', 'katta', 'akm47', 's12k', 'kar98k', 'groza'] as WeaponId[]).forEach((wId) => {
      const m = buildWeaponMesh(wId);
      m.visible = false;
      this.playerRig.weaponAnchor.add(m);
      this.playerWeaponMeshes[wId] = m;
    });
    const sector = DROP_SECTORS.find((s) => s.id === this.selectedSector) ?? DROP_SECTORS[1];
    this.playerRig.group.position.set(sector.spawnX, 0, sector.spawnZ);
    this.scene.add(this.playerRig.group);
    this.syncEquippedWeaponMesh();
  }

  private syncEquippedWeaponMesh() {
    const active = this.slots[this.activeSlot];
    Object.entries(this.playerWeaponMeshes).forEach(([id, mesh]) => {
      if (mesh) mesh.visible = active?.id === id;
    });
    if (this.playerRig) {
      this.playerRig.helmetMesh.visible = this.helmetTier >= 2;
      this.playerRig.vestMesh.visible =
        this.playerOutfit.style === 'tactical_kurta' || this.vestTier >= 2;
    }
  }

  public startMatch() {
    soundEngine.unlock();
    this.clearMatchEntities();

    const sector = DROP_SECTORS.find((s) => s.id === this.selectedSector) ?? DROP_SECTORS[1];
    this.px = sector.spawnX + (Math.random() - 0.5) * 6;
    this.pz = sector.spawnZ + (Math.random() - 0.5) * 6;
    this.py = 44; // Parachute drop height
    this.vy = 0;
    this.yaw = 0;
    this.pitch = 0.22;
    this.hp = 100;
    this.boost = 0;
    this.sattuBuffSec = 0;
    this.helmetTier = 1;
    this.vestTier = 1;
    this.stance = 'stand';
    this.isAiming = false;
    this.isFiring = false;
    this.isReloading = false;
    this.isHealing = false;
    this.healType = null;

    // Starting loadout: Desi Katta (pistol) + Bans Lathi (melee slot 3)
    this.slots = [
      null,
      { id: 'katta', magAmmo: WEAPONS.katta.magSize, reserveAmmo: 32 },
      { id: 'lathi', magAmmo: 1, reserveAmmo: 0 },
    ];
    this.activeSlot = 1;
    this.medkits = 1;
    this.sattuDrinks = 1;

    this.kills = 0;
    this.headshots = 0;
    this.damageDealt = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.healsUsed = 0;
    this.boostsUsed = 0;
    this.distanceMoved = 0;
    this.zoneDamageTaken = 0;
    this.weaponsUsedSet = new Set(['Desi Katta']);
    this.killFeed = [];
    this.matchStartTime = performance.now();

    // Zone setup
    this.zonePhaseIdx = 0;
    this.zoneState = 'waiting';
    this.zoneTimer = ZONE_PHASES[0].waitSec;
    this.zoneCX = 0;
    this.zoneCZ = -6;
    this.zoneR = 112;
    this.zoneStartCX = this.zoneCX;
    this.zoneStartCZ = this.zoneCZ;
    this.zoneStartR = this.zoneR;
    this.nextZoneCX = (Math.random() - 0.5) * 28;
    this.nextZoneCZ = -8 + (Math.random() - 0.5) * 24;
    this.nextZoneR = ZONE_PHASES[0].targetRadius;
    this.zoneMesh.visible = true;

    this.airdropSpawned = false;
    this.airdropActive = false;
    this.airdropLooted = false;
    this.airdropMesh.visible = false;

    this.spawnVillageLoot();
    this.spawnBots();
    this.syncEquippedWeaponMesh();

    this.phase = 'dropping';
    this.callbacks.onPhaseChange('dropping');
    this.setRadioCallout(`${sector.name} par utar rahe hain — Sattu aur bandook jaldi uthao!`);
    this.requestPointerLock();
    this.pushHud(true);
  }

  public pauseGame() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.isFiring = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      this.callbacks.onPhaseChange('paused');
    }
  }

  public resumeGame() {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.callbacks.onPhaseChange('playing');
      this.requestPointerLock();
    }
  }

  public returnToLobby() {
    this.clearMatchEntities();
    this.zoneMesh.visible = false;
    this.parachuteGroup.visible = false;
    this.airdropMesh.visible = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.phase = 'lobby';
    this.callbacks.onPhaseChange('lobby');
    const sector = DROP_SECTORS.find((s) => s.id === this.selectedSector) ?? DROP_SECTORS[1];
    this.playerRig.group.position.set(sector.spawnX, 0, sector.spawnZ);
    this.playerRig.group.rotation.set(0, 0, 0);
  }

  public requestPointerLock() {
    if (this.phase === 'playing' || this.phase === 'dropping') {
      this.renderer.domElement.requestPointerLock?.();
    }
  }

  private setRadioCallout(msg: string) {
    this.radioCallout = msg;
    this.radioUntil = performance.now() + 4200;
  }

  private clearMatchEntities() {
    this.bots.forEach((b) => this.scene.remove(b.rig.group));
    this.bots = [];
    this.lootItems.forEach((l) => this.scene.remove(l.mesh));
    this.lootItems = [];
    this.tracers.forEach((t) => {
      this.scene.remove(t.mesh);
      t.mesh.geometry.dispose();
    });
    this.tracers = [];
    this.gunfirePings = [];
  }

  private findFreeSpot(cx: number, cz: number, spread: number): [number, number] {
    for (let attempt = 0; attempt < 15; attempt++) {
      const x = THREE.MathUtils.clamp(
        cx + (Math.random() - 0.5) * spread,
        -WORLD_HALF_SIZE + 6,
        WORLD_HALF_SIZE - 6,
      );
      const z = THREE.MathUtils.clamp(
        cz + (Math.random() - 0.5) * spread,
        -WORLD_HALF_SIZE + 6,
        WATER_Z_THRESHOLD - 4,
      );
      if (!this.collidesXZ(x, z, 1.0)) return [x, z];
    }
    return [cx, cz];
  }

  private spawnVillageLoot() {
    const lootTable: Array<{ kind: LootKind; label: string }> = [
      { kind: 'weapon_akm47', label: 'AKM-47 Bihar' },
      { kind: 'weapon_s12k', label: 'S12K Dumka Shotgun' },
      { kind: 'weapon_kar98k', label: 'Kar98k Shikari Sniper' },
      { kind: 'sattu_drink', label: 'Sattu Sharbat Power-Up' },
      { kind: 'sattu_drink', label: 'Sattu Sharbat Power-Up' },
      { kind: 'litti_medkit', label: 'Litti-Chokha Medkit' },
      { kind: 'litti_medkit', label: 'Litti-Chokha Medkit' },
      { kind: 'helmet_lv2', label: 'Level 2 Helmet' },
      { kind: 'vest_lv2', label: 'Level 2 Tactical Vest' },
      { kind: 'ammo_pack', label: '7.62mm & 12G Ammo Box' },
      { kind: 'ammo_pack', label: '7.62mm & 12G Ammo Box' },
    ];

    // Guarantee rich loot near all 4 Bihari sectors + scattered across the village
    DROP_SECTORS.forEach((sector) => {
      for (let i = 0; i < 8; i++) {
        const entry = lootTable[(i + Math.floor(Math.random() * 3)) % lootTable.length];
        const [lx, lz] = this.findFreeSpot(sector.spawnX, sector.spawnZ, 26);
        const mesh = buildLootMesh(entry.kind);
        mesh.position.set(lx, 0, lz);
        this.scene.add(mesh);
        this.lootItems.push({
          id: `loot-${sector.id}-${i}`,
          kind: entry.kind,
          label: entry.label,
          x: lx,
          z: lz,
          mesh,
          collected: false,
        });
      }
    });

    // Extra village-wide pickups including Level 3 gear
    for (let i = 0; i < 16; i++) {
      const entry =
        i % 5 === 0
          ? { kind: 'helmet_lv3' as LootKind, label: 'Level 3 Spetsnaz Helmet' }
          : i % 5 === 1
            ? { kind: 'vest_lv3' as LootKind, label: 'Level 3 Heavy Vest' }
            : lootTable[i % lootTable.length];
      const [lx, lz] = this.findFreeSpot(0, -10, 145);
      const mesh = buildLootMesh(entry.kind);
      mesh.position.set(lx, 0, lz);
      this.scene.add(mesh);
      this.lootItems.push({
        id: `loot-world-${i}`,
        kind: entry.kind,
        label: entry.label,
        x: lx,
        z: lz,
        mesh,
        collected: false,
      });
    }
  }

  private spawnBots() {
    const botCount = TOTAL_SURVIVORS - 1;
    const botWeapons: WeaponId[] = ['akm47', 's12k', 'katta', 'kar98k', 'lathi'];

    for (let i = 0; i < botCount; i++) {
      const outfit = randomOutfit();
      const rig = buildCharacterRig(outfit, this.textures.gamchaMap, true);
      const weaponId = botWeapons[i % botWeapons.length];
      const wMesh = buildWeaponMesh(weaponId);
      rig.weaponAnchor.add(wMesh);

      const [bx, bz] = this.findFreeSpot(0, -10, 155);
      rig.group.position.set(bx, 0, bz);
      rig.hitMeshes.forEach((m) => {
        m.userData.botId = `bot-${i}`;
      });
      this.scene.add(rig.group);

      const [tx, tz] = this.findFreeSpot(0, -10, 90);
      this.bots.push({
        id: `bot-${i}`,
        name: BIHARI_BOT_NAMES[i % BIHARI_BOT_NAMES.length],
        rig,
        x: bx,
        z: bz,
        yaw: Math.random() * Math.PI * 2,
        hp: 100,
        alive: true,
        weaponId,
        outfit,
        patrolTargetX: tx,
        patrolTargetZ: tz,
        nextFireAt: performance.now() + 2000 + Math.random() * 2500,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        strafeSwitchAt: 0,
        walkPhase: Math.random() * 6,
        muzzleOffAt: 0,
      });
    }
  }

  private collidesXZ(x: number, z: number, radius = 0.45): boolean {
    if (
      x < -WORLD_HALF_SIZE + 2 ||
      x > WORLD_HALF_SIZE - 2 ||
      z < -WORLD_HALF_SIZE + 2 ||
      z > WATER_Z_THRESHOLD
    ) {
      return true;
    }
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (
        x + radius > c.minX &&
        x - radius < c.maxX &&
        z + radius > c.minZ &&
        z - radius < c.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  private moveWithCollision(
    curX: number,
    curZ: number,
    dx: number,
    dz: number,
    radius = 0.45,
  ): [number, number] {
    let nx = curX;
    let nz = curZ;
    if (!this.collidesXZ(curX + dx, curZ, radius)) nx += dx;
    if (!this.collidesXZ(nx, curZ + dz, radius)) nz += dz;
    return [nx, nz];
  }

  // Controls exposed for touch & HUD actions
  public setTouchMove(x: number, y: number) {
    this.touchMoveVec.x = x;
    this.touchMoveVec.y = y;
  }

  public triggerTouchLook(dx: number, dy: number) {
    this.yaw -= dx * 0.0045;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0035, -0.55, 0.72);
  }

  public triggerFire(active: boolean) {
    soundEngine.unlock();
    this.isFiring = active;
    if (active && this.phase === 'playing') {
      this.tryPlayerFire();
    }
  }

  public toggleAim() {
    this.isAiming = !this.isAiming;
  }

  public toggleCrouch() {
    this.stance = this.stance === 'stand' ? 'crouch' : 'stand';
  }

  public triggerJump() {
    if (this.phase === 'playing' && this.py <= 0.01) {
      this.vy = 6.2;
      this.stance = 'stand';
    }
  }

  public switchSlot(idx: number) {
    if (idx < 0 || idx > 2) return;
    if (!this.slots[idx]) return;
    this.activeSlot = idx;
    this.isReloading = false;
    this.syncEquippedWeaponMesh();
  }

  public triggerReload() {
    const active = this.slots[this.activeSlot];
    if (!active || active.id === 'lathi' || this.isReloading) return;
    const spec = WEAPONS[active.id];
    if (active.magAmmo >= spec.magSize || active.reserveAmmo <= 0) return;
    this.isReloading = true;
    this.reloadTimer = spec.reloadSec;
    soundEngine.playReload();
  }

  public triggerHeal(kind: 'medkit' | 'sattu') {
    if (this.phase !== 'playing' || this.isHealing) return;
    if (kind === 'medkit') {
      if (this.medkits <= 0 || this.hp >= 100) return;
      this.isHealing = true;
      this.healType = 'medkit';
      this.healTimer = 2.0;
    } else {
      if (this.sattuDrinks <= 0) return;
      this.isHealing = true;
      this.healType = 'sattu';
      this.healTimer = 1.4;
    }
  }

  public triggerPickup() {
    if (this.phase !== 'playing') return;

    // Check Airdrop first
    if (
      this.airdropActive &&
      !this.airdropLooted &&
      this.airdropY <= 0.1 &&
      Math.hypot(this.px - this.airdropX, this.pz - this.airdropZ) < 3.4
    ) {
      this.airdropLooted = true;
      this.slots[0] = { id: 'groza', magAmmo: WEAPONS.groza.magSize, reserveAmmo: 140 };
      this.activeSlot = 0;
      this.helmetTier = 3;
      this.vestTier = 3;
      this.sattuDrinks += 2;
      this.medkits += 1;
      this.syncEquippedWeaponMesh();
      soundEngine.playPickup();
      this.setRadioCallout('Airdrop looted! Groza Sher-e-Patna aur Level 3 gear mil gaya!');
      return;
    }

    let closest: LootEntity | null = null;
    let bestDist = 3.0;
    for (const item of this.lootItems) {
      if (item.collected) continue;
      const d = Math.hypot(item.x - this.px, item.z - this.pz);
      if (d < bestDist) {
        bestDist = d;
        closest = item;
      }
    }
    if (!closest) return;

    closest.collected = true;
    closest.mesh.visible = false;
    soundEngine.playPickup();

    switch (closest.kind) {
      case 'weapon_akm47':
      case 'weapon_s12k':
      case 'weapon_kar98k':
      case 'weapon_groza': {
        const wId = closest.kind.replace('weapon_', '') as WeaponId;
        const spec = WEAPONS[wId];
        this.slots[0] = { id: wId, magAmmo: spec.magSize, reserveAmmo: spec.magSize * 3 };
        this.activeSlot = 0;
        this.isReloading = false;
        this.syncEquippedWeaponMesh();
        this.setRadioCallout(`${spec.name} uthaya!`);
        break;
      }
      case 'litti_medkit':
        this.medkits += 1;
        break;
      case 'sattu_drink':
        this.sattuDrinks += 1;
        break;
      case 'helmet_lv2':
        this.helmetTier = Math.max(this.helmetTier, 2);
        this.syncEquippedWeaponMesh();
        break;
      case 'helmet_lv3':
        this.helmetTier = 3;
        this.syncEquippedWeaponMesh();
        break;
      case 'vest_lv2':
        this.vestTier = Math.max(this.vestTier, 2);
        this.syncEquippedWeaponMesh();
        break;
      case 'vest_lv3':
        this.vestTier = 3;
        this.syncEquippedWeaponMesh();
        break;
      case 'ammo_pack':
        if (this.slots[0]) this.slots[0].reserveAmmo += 45;
        if (this.slots[1]) this.slots[1].reserveAmmo += 16;
        break;
    }
  }

  private tryPlayerFire() {
    const active = this.slots[this.activeSlot];
    if (!active || this.isReloading || this.isHealing) return;
    const now = performance.now();
    if (now < this.nextPlayerFireAt) return;

    const spec = WEAPONS[active.id];

    // Bans Lathi Melee Strike
    if (spec.isMelee) {
      this.nextPlayerFireAt = now + spec.fireRateMs;
      this.meleeSwingTimer = 0.28;
      this.weaponsUsedSet.add(spec.name);
      soundEngine.playGunshot('lathi', 0.3);

      // Check bots within melee range & forward arc
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      for (const bot of this.bots) {
        if (!bot.alive) continue;
        const dx = bot.x - this.px;
        const dz = bot.z - this.pz;
        const dist = Math.hypot(dx, dz);
        if (dist <= spec.range) {
          const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.01, dist);
          if (dot > 0.35) {
            this.shotsFired += 1;
            this.shotsHit += 1;
            const dmg = spec.damage;
            this.applyDamageToBot(bot, dmg, false, spec.name, true);
            // Knockback impulse
            const [nx, nz] = this.moveWithCollision(
              bot.x,
              bot.z,
              (dx / Math.max(0.1, dist)) * 1.6,
              (dz / Math.max(0.1, dist)) * 1.6,
            );
            bot.x = nx;
            bot.z = nz;
          }
        }
      }
      return;
    }

    if (active.magAmmo <= 0) {
      this.triggerReload();
      return;
    }

    active.magAmmo -= 1;
    this.nextPlayerFireAt = now + spec.fireRateMs;
    this.weaponsUsedSet.add(spec.name);
    this.shotsFired += 1;

    soundEngine.playGunshot(spec.id, 0.26);
    this.playerRig.muzzleFlash.visible = true;
    this.muzzleOffAt = now + 55;
    this.gunfirePings.push({ x: this.px, z: this.pz, expiresAt: now + 1800 });

    // Camera recoil kick
    this.pitch = THREE.MathUtils.clamp(
      this.pitch - spec.recoilPitch * (this.isAiming ? 0.65 : 1),
      -0.55,
      0.72,
    );

    const spread = this.isAiming ? spec.spreadAds : spec.spreadHip;
    const hitMeshPool: THREE.Mesh[] = [];
    for (const b of this.bots) {
      if (b.alive) hitMeshPool.push(...b.rig.hitMeshes);
    }

    let landedAny = false;
    let landedHeadshot = false;

    for (let p = 0; p < spec.pellets; p++) {
      _origin.copy(this.camera.position);
      _dir.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      _dir.x += (Math.random() - 0.5) * spread * 2;
      _dir.y += (Math.random() - 0.5) * spread * 2;
      _dir.z += (Math.random() - 0.5) * spread * 2;
      _dir.normalize();

      _raycaster.set(_origin, _dir);
      _raycaster.far = spec.range;
      const hits = _raycaster.intersectObjects(hitMeshPool, false);

      let endPoint = _origin.clone().addScaledVector(_dir, Math.min(spec.range, 70));
      if (hits.length > 0) {
        const hit = hits[0];
        endPoint = hit.point;
        const botId = hit.object.userData.botId as string | undefined;
        const bot = this.bots.find((b) => b.id === botId);
        if (bot && bot.alive) {
          const isHead = hit.object.userData.hitPart === 'head';
          const dmg = Math.round(spec.damage * (isHead ? spec.headshotMult : 1));
          landedAny = true;
          if (isHead) landedHeadshot = true;
          this.applyDamageToBot(bot, dmg, isHead, spec.name, false);
        }
      }

      // Visual bullet tracer
      const muzzleStart = new THREE.Vector3(this.px, this.py + 1.35, this.pz);
      const lineGeo = new THREE.BufferGeometry().setFromPoints([muzzleStart, endPoint]);
      const line = new THREE.Line(
        lineGeo,
        new THREE.LineBasicMaterial({ color: '#FDE68A', transparent: true, opacity: 0.72 }),
      );
      this.scene.add(line);
      this.tracers.push({ mesh: line, expiresAt: now + 90 });
    }

    if (landedAny) {
      this.shotsHit += 1;
      this.hitmarkerUntil = now + 160;
      this.hitmarkerHeadshot = landedHeadshot;
      soundEngine.playHitmarker(landedHeadshot);
    }

    if (active.magAmmo === 0 && active.reserveAmmo > 0) {
      this.triggerReload();
    }
  }

  private applyDamageToBot(
    bot: BotActor,
    dmg: number,
    isHeadshot: boolean,
    weaponName: string,
    isFromPlayerMelee: boolean,
  ) {
    bot.hp -= dmg;
    this.damageDealt += dmg;
    if (isFromPlayerMelee) {
      this.hitmarkerUntil = performance.now() + 180;
      this.hitmarkerHeadshot = isHeadshot;
      soundEngine.playHitmarker(isHeadshot);
    }

    if (bot.hp <= 0 && bot.alive) {
      bot.alive = false;
      bot.rig.group.rotation.x = -Math.PI / 2;
      bot.rig.group.position.y = 0.22;
      this.kills += 1;
      if (isHeadshot) this.headshots += 1;

      this.pushKillFeed('Aap (Player)', bot.name, weaponName, isHeadshot, true);
      if (this.kills === 1) {
        this.setRadioCallout('Pehla shikaar! Garda udaa diye!');
      } else if (this.kills >= 4) {
        this.setRadioCallout(`${this.kills} kills! Sher-e-Patna ban rahe ho!`);
      }
      this.checkMatchEnd();
    }
  }

  private pushKillFeed(
    killer: string,
    victim: string,
    weapon: string,
    isHeadshot: boolean,
    isPlayerInvolved: boolean,
  ) {
    this.killFeed.unshift({
      id: `${performance.now()}-${Math.random()}`,
      killer,
      victim,
      weapon,
      isHeadshot,
      isPlayerInvolved,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 5) this.killFeed.pop();
  }

  private checkMatchEnd() {
    const aliveBots = this.bots.filter((b) => b.alive).length;
    if (this.hp <= 0 && this.phase === 'playing') {
      this.finishMatch(aliveBots + 1, false);
    } else if (aliveBots === 0 && this.hp > 0 && (this.phase === 'playing' || this.phase === 'dropping')) {
      this.finishMatch(1, true);
    }
  }

  private finishMatch(placement: number, wonMatch: boolean) {
    this.phase = 'gameover';
    this.isFiring = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.callbacks.onPhaseChange('gameover');
    const survivalSeconds = (performance.now() - this.matchStartTime) / 1000;
    this.callbacks.onMatchEnd({
      placement,
      totalSurvivors: TOTAL_SURVIVORS,
      wonMatch,
      kills: this.kills,
      headshots: this.headshots,
      damageDealt: Math.round(this.damageDealt),
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      healsUsed: this.healsUsed,
      boostsUsed: this.boostsUsed,
      distanceMovedMeters: Math.round(this.distanceMoved),
      survivalSeconds: Math.round(survivalSeconds),
      zoneDamageTaken: Math.round(this.zoneDamageTaken),
      dropSector: this.selectedSector,
      weaponsUsed: Array.from(this.weaponsUsedSet),
    });
  }

  private bindEvents() {
    const canvas = this.renderer.domElement;

    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      this.keys[e.code] = true;
      if (this.phase !== 'playing' && this.phase !== 'dropping') return;

      if (e.code === 'KeyC') this.toggleCrouch();
      if (e.code === 'Space') this.triggerJump();
      if (e.code === 'KeyR') this.triggerReload();
      if (e.code === 'KeyF') this.triggerPickup();
      if (e.code === 'Digit1') this.switchSlot(0);
      if (e.code === 'Digit2') this.switchSlot(1);
      if (e.code === 'Digit3') this.switchSlot(2);
      if (e.code === 'Digit4') this.triggerHeal('medkit');
      if (e.code === 'Digit5') this.triggerHeal('sattu');
      if (e.code === 'Escape' && this.phase === 'playing') {
        this.phase = 'paused';
        this.callbacks.onPhaseChange('paused');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys[e.code] = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!this.pointerLocked || (this.phase !== 'playing' && this.phase !== 'dropping')) return;
      const sens = this.isAiming ? 0.0014 : 0.0022;
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch + e.movementY * sens, -0.55, 0.72);
    };

    const onMouseDown = (e: MouseEvent) => {
      if (this.phase !== 'playing') return;
      if (!this.pointerLocked) {
        this.requestPointerLock();
        return;
      }
      if (e.button === 0) {
        this.triggerFire(true);
      } else if (e.button === 2) {
        this.isAiming = true;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) this.isFiring = false;
      if (e.button === 2) this.isAiming = false;
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === canvas;
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    };
    const onContextRestored = () => {
      this.callbacks.onContextLost(false);
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    this.cleanupListeners = () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
    };
  }

  private cleanupListeners: () => void = () => {};

  private afterDraw(cb: () => void) {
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

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.08);
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private update(dt: number) {
    const now = performance.now();

    // Gentle Ganga river shimmer
    this.textures.waterMap.offset.x += dt * 0.025;
    this.textures.waterMap.offset.y += dt * 0.01;

    // Spin loot items subtly
    for (const item of this.lootItems) {
      if (!item.collected) {
        item.mesh.children[1].rotation.y += dt * 1.4;
      }
    }

    // Cleanup expired tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      if (now > this.tracers[i].expiresAt) {
        this.scene.remove(this.tracers[i].mesh);
        this.tracers[i].mesh.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }

    if (this.phase === 'lobby') {
      this.lobbyAngle += dt * 0.18;
      const sector = DROP_SECTORS.find((s) => s.id === this.selectedSector) ?? DROP_SECTORS[1];
      const radius = 14;
      _camDesired.set(
        sector.spawnX + Math.cos(this.lobbyAngle) * radius,
        7.5,
        sector.spawnZ + Math.sin(this.lobbyAngle) * radius,
      );
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 3, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 3, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 3, dt);
      _camTarget.set(sector.spawnX, 1.5, sector.spawnZ);
      this.camera.lookAt(_camTarget);
      this.playerRig.group.rotation.y = this.lobbyAngle + Math.PI * 0.3;
      return;
    }

    if (this.phase === 'paused' || this.phase === 'gameover') {
      return;
    }

    // Dropping phase (parachute descent)
    if (this.phase === 'dropping') {
      this.parachuteGroup.visible = true;
      const glideSpeed = 12;
      const forward = (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0) + this.touchMoveVec.y;
      const strafe = (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0) + this.touchMoveVec.x;
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);

      const [nx, nz] = this.moveWithCollision(
        this.px,
        this.pz,
        (fwdX * forward + rightX * strafe) * glideSpeed * dt,
        (fwdZ * forward + rightZ * strafe) * glideSpeed * dt,
        0.5,
      );
      this.px = nx;
      this.pz = nz;
      this.py -= 11.5 * dt;

      if (this.py <= 0) {
        this.py = 0;
        this.parachuteGroup.visible = false;
        this.phase = 'playing';
        this.callbacks.onPhaseChange('playing');
        this.setRadioCallout('Zameen par utar gaye! Pehle bandook aur Sattu dhoondho!');
      }

      this.playerRig.group.position.set(this.px, this.py, this.pz);
      this.playerRig.group.rotation.y = this.yaw + Math.PI;
      this.parachuteGroup.position.set(this.px, this.py, this.pz);
      this.updateThirdPersonCamera(dt);
      this.pushHud(false);
      return;
    }

    // Active Playing Loop
    this.updatePlayer(dt, now);
    this.updateBots(dt, now);
    this.updateZoneAndAirdrop(dt, now);
    this.updateThirdPersonCamera(dt);
    this.pushHud(false);
  }

  private updatePlayer(dt: number, now: number) {
    if (now > this.muzzleOffAt) {
      this.playerRig.muzzleFlash.visible = false;
    }

    // Auto-fire if holding trigger
    const active = this.slots[this.activeSlot];
    if (this.isFiring && active && WEAPONS[active.id].auto) {
      this.tryPlayerFire();
    }

    // Reload timer
    if (this.isReloading && active) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const spec = WEAPONS[active.id];
        const needed = spec.magSize - active.magAmmo;
        const take = Math.min(needed, active.reserveAmmo);
        active.magAmmo += take;
        active.reserveAmmo -= take;
        this.isReloading = false;
      }
    }

    // Healing / Sattu Drink timer
    if (this.isHealing) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        if (this.healType === 'medkit' && this.medkits > 0) {
          this.medkits -= 1;
          this.hp = Math.min(100, this.hp + 65);
          this.healsUsed += 1;
          soundEngine.playPickup();
          this.setRadioCallout('Litti-Chokha kha ke jaan wapas aa gayi!');
        } else if (this.healType === 'sattu' && this.sattuDrinks > 0) {
          this.sattuDrinks -= 1;
          this.hp = Math.min(100, this.hp + 20);
          this.boost = Math.min(100, this.boost + 45);
          this.sattuBuffSec = 20;
          this.boostsUsed += 1;
          soundEngine.playDrinkPowerup();
          this.setRadioCallout('Sattu Sharbat Power Active! Speed aur Damdar Takat +20s!');
        }
        this.isHealing = false;
        this.healType = null;
      }
    }

    // Sattu energy drink regen & buff decay
    if (this.sattuBuffSec > 0) {
      this.sattuBuffSec = Math.max(0, this.sattuBuffSec - dt);
      this.hp = Math.min(100, this.hp + 1.8 * dt);
    } else if (this.boost > 0) {
      this.boost = Math.max(0, this.boost - dt * 1.6);
      this.hp = Math.min(100, this.hp + 0.9 * dt);
    }

    // Movement
    const moveFwd =
      (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0) + this.touchMoveVec.y;
    const moveStrafe =
      (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0) + this.touchMoveVec.x;
    const isMoving = Math.abs(moveFwd) > 0.05 || Math.abs(moveStrafe) > 0.05;
    const isSprinting =
      Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']) &&
      moveFwd > 0.2 &&
      !this.isAiming &&
      this.stance === 'stand';

    let speed = 5.8;
    if (this.stance === 'crouch') speed = 3.5;
    else if (isSprinting) speed = 8.4;
    if (this.isAiming) speed *= 0.65;
    if (this.isHealing) speed *= 0.52;
    if (active?.id === 'lathi') speed *= 1.14; // Holding Bans Lathi boosts mobility
    if (this.sattuBuffSec > 0) speed *= 1.22; // Sattu energy drink speed buff!

    if (isMoving) {
      const len = Math.hypot(moveFwd, moveStrafe);
      const nf = moveFwd / Math.max(1, len);
      const ns = moveStrafe / Math.max(1, len);
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);

      const dx = (fwdX * nf + rightX * ns) * speed * dt;
      const dz = (fwdZ * nf + rightZ * ns) * speed * dt;
      const [nx, nz] = this.moveWithCollision(this.px, this.pz, dx, dz, 0.45);
      this.distanceMoved += Math.hypot(nx - this.px, nz - this.pz);
      this.px = nx;
      this.pz = nz;
      this.walkPhase += dt * (isSprinting ? 13 : 8.5);
    }

    // Gravity / Jump
    if (this.py > 0 || this.vy > 0) {
      this.vy -= 18 * dt;
      this.py = Math.max(0, this.py + this.vy * dt);
      if (this.py === 0) this.vy = 0;
    }

    // Animate rig pose & Lathi swing
    const crouchOffset = this.stance === 'crouch' ? -0.32 : 0;
    this.playerRig.group.position.set(this.px, this.py + crouchOffset, this.pz);
    this.playerRig.group.rotation.y = this.yaw + Math.PI;

    const legSwing = isMoving ? Math.sin(this.walkPhase) * 0.55 : 0;
    this.playerRig.leftLeg.rotation.x = legSwing;
    this.playerRig.rightLeg.rotation.x = -legSwing;

    if (this.meleeSwingTimer > 0) {
      this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - dt);
      const t = 1 - this.meleeSwingTimer / 0.28;
      this.playerRig.rightArm.rotation.x = -1.6 + Math.sin(t * Math.PI) * 1.4;
      this.playerRig.rightArm.rotation.z = -0.3 + Math.sin(t * Math.PI) * 0.8;
    } else {
      this.playerRig.rightArm.rotation.x = this.isAiming ? -1.45 : -0.95;
      this.playerRig.rightArm.rotation.z = 0;
    }

    this.damageFlash = Math.max(0, this.damageFlash - dt * 1.8);
  }

  private updateBots(dt: number, now: number) {
    const phaseCfg = ZONE_PHASES[Math.min(this.zonePhaseIdx, ZONE_PHASES.length - 1)];

    for (const bot of this.bots) {
      if (!bot.alive) continue;
      if (now > bot.muzzleOffAt) bot.rig.muzzleFlash.visible = false;

      // Zone damage to bots outside safe circle
      const distBotToZone = Math.hypot(bot.x - this.zoneCX, bot.z - this.zoneCZ);
      if (distBotToZone > this.zoneR) {
        bot.hp -= phaseCfg.dps * 0.65 * dt;
        if (bot.hp <= 0) {
          bot.alive = false;
          bot.rig.group.rotation.x = -Math.PI / 2;
          bot.rig.group.position.y = 0.22;
          this.pushKillFeed('Blue Zone', bot.name, 'Zone', false, false);
          this.checkMatchEnd();
          continue;
        }
      }

      // Find nearest visible target (player or another bot)
      let targetX = bot.patrolTargetX;
      let targetZ = bot.patrolTargetZ;
      let engagingPlayer = false;
      let engagingBot: BotActor | null = null;
      let nearestDist = 48;

      const distToPlayer = Math.hypot(this.px - bot.x, this.pz - bot.z);
      if (distToPlayer < nearestDist && this.hp > 0 && this.phase === 'playing') {
        nearestDist = distToPlayer;
        targetX = this.px;
        targetZ = this.pz;
        engagingPlayer = true;
      }

      for (const other of this.bots) {
        if (other === bot || !other.alive) continue;
        const d = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (d < nearestDist - 4) {
          nearestDist = d;
          targetX = other.x;
          targetZ = other.z;
          engagingPlayer = false;
          engagingBot = other;
        }
      }

      // Override patrol if outside zone
      if (distBotToZone > this.zoneR * 0.92 && !engagingPlayer && !engagingBot) {
        targetX = this.zoneCX;
        targetZ = this.zoneCZ;
      }

      const dx = targetX - bot.x;
      const dz = targetZ - bot.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.5) {
        const desiredYaw = Math.atan2(-dx, -dz);
        bot.yaw = desiredYaw;

        if (now > bot.strafeSwitchAt) {
          bot.strafeDir = -bot.strafeDir;
          bot.strafeSwitchAt = now + 1500 + Math.random() * 1500;
        }

        const isEngaging = engagingPlayer || engagingBot !== null;
        const stopDist = bot.weaponId === 'lathi' ? 2.2 : isEngaging ? 13 : 1.5;
        const botSpeed = isEngaging ? 4.1 : 3.4;

        let mx = 0;
        let mz = 0;
        if (dist > stopDist) {
          mx += (dx / dist) * botSpeed * dt;
          mz += (dz / dist) * botSpeed * dt;
        } else if (isEngaging) {
          // Tactical strafe during gunfight
          mx += (-dz / dist) * bot.strafeDir * 2.4 * dt;
          mz += (dx / dist) * bot.strafeDir * 2.4 * dt;
        } else {
          const [nx, nz] = this.findFreeSpot(this.zoneCX, this.zoneCZ, this.zoneR * 0.75);
          bot.patrolTargetX = nx;
          bot.patrolTargetZ = nz;
        }

        const [nx, nz] = this.moveWithCollision(bot.x, bot.z, mx, mz, 0.45);
        bot.x = nx;
        bot.z = nz;
        bot.walkPhase += dt * 7.5;
      }

      bot.rig.group.position.set(bot.x, 0, bot.z);
      bot.rig.group.rotation.y = bot.yaw + Math.PI;
      const swing = Math.sin(bot.walkPhase) * 0.45;
      bot.rig.leftLeg.rotation.x = swing;
      bot.rig.rightLeg.rotation.x = -swing;
      bot.rig.rightArm.rotation.x = -1.0;

      // Bot Firing Logic
      if ((engagingPlayer || engagingBot) && now >= bot.nextFireAt) {
        const spec = WEAPONS[bot.weaponId];
        const fireGap = spec.isMelee ? 700 : Math.max(380, spec.fireRateMs * 2.6);
        bot.nextFireAt = now + fireGap + Math.random() * 450;

        if (spec.isMelee && dist > 3.2) continue;

        bot.rig.muzzleFlash.visible = true;
        bot.muzzleOffAt = now + 55;
        if (dist < 42) soundEngine.playGunshot(bot.weaponId, 0.09);
        this.gunfirePings.push({ x: bot.x, z: bot.z, expiresAt: now + 1500 });

        if (!spec.isMelee) {
          const tracerEnd = new THREE.Vector3(
            targetX + (Math.random() - 0.5) * 2.5,
            1.2,
            targetZ + (Math.random() - 0.5) * 2.5,
          );
          const geo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(bot.x, 1.35, bot.z),
            tracerEnd,
          ]);
          const line = new THREE.Line(
            geo,
            new THREE.LineBasicMaterial({ color: '#FCA5A5', transparent: true, opacity: 0.55 }),
          );
          this.scene.add(line);
          this.tracers.push({ mesh: line, expiresAt: now + 85 });
        }

        const hitChance = spec.isMelee
          ? 0.55
          : THREE.MathUtils.clamp(0.42 - dist * 0.006, 0.08, 0.38);

        if (Math.random() < hitChance) {
          const rawDmg = spec.isMelee ? 22 : Math.round(spec.damage * 0.48);
          if (engagingPlayer) {
            const armorMult =
              (this.vestTier === 3 ? 0.65 : this.vestTier === 2 ? 0.78 : 0.9) *
              (this.sattuBuffSec > 0 ? 0.82 : 1);
            const finalDmg = Math.max(3, Math.round(rawDmg * armorMult));
            this.hp = Math.max(0, this.hp - finalDmg);
            this.damageFlash = 0.85;
            const angleToBot = Math.atan2(bot.x - this.px, bot.z - this.pz);
            this.damageDirDeg = THREE.MathUtils.radToDeg(angleToBot - this.yaw);
            if (this.hp <= 0) {
              this.pushKillFeed(bot.name, 'Aap (Player)', spec.name, false, true);
              this.checkMatchEnd();
            }
          } else if (engagingBot) {
            engagingBot.hp -= rawDmg * 1.4;
            if (engagingBot.hp <= 0 && engagingBot.alive) {
              engagingBot.alive = false;
              engagingBot.rig.group.rotation.x = -Math.PI / 2;
              engagingBot.rig.group.position.y = 0.22;
              this.pushKillFeed(bot.name, engagingBot.name, spec.name, false, false);
              this.checkMatchEnd();
            }
          }
        }
      }
    }
  }

  private updateZoneAndAirdrop(dt: number, now: number) {
    // Spawn Supply Airdrop 22 seconds into match
    if (!this.airdropSpawned && now - this.matchStartTime > 22000) {
      this.airdropSpawned = true;
      this.airdropActive = true;
      const [ax, az] = this.findFreeSpot(this.nextZoneCX, this.nextZoneCZ, 16);
      this.airdropX = ax;
      this.airdropZ = az;
      this.airdropY = 54;
      this.airdropMesh.position.set(ax, this.airdropY, az);
      this.airdropMesh.visible = true;
      this.setRadioCallout('Supply Airdrop aa raha hai! Groza aur Sattu loot lo!');
    }

    if (this.airdropActive && this.airdropY > 0) {
      this.airdropY = Math.max(0, this.airdropY - 7.5 * dt);
      this.airdropMesh.position.y = this.airdropY;
    }

    // Shrinking Safe Zone state machine
    const cfg = ZONE_PHASES[Math.min(this.zonePhaseIdx, ZONE_PHASES.length - 1)];
    this.zoneTimer -= dt;

    if (this.zoneState === 'waiting') {
      if (this.zoneTimer <= 0) {
        this.zoneState = 'shrinking';
        this.zoneTimer = cfg.shrinkSec;
        this.zoneStartCX = this.zoneCX;
        this.zoneStartCZ = this.zoneCZ;
        this.zoneStartR = this.zoneR;
        this.setRadioCallout('Blue Zone sikud raha hai! Surakshit ghere mein bhago!');
      }
    } else {
      const progress = THREE.MathUtils.clamp(1 - this.zoneTimer / cfg.shrinkSec, 0, 1);
      this.zoneCX = THREE.MathUtils.lerp(this.zoneStartCX, this.nextZoneCX, progress);
      this.zoneCZ = THREE.MathUtils.lerp(this.zoneStartCZ, this.nextZoneCZ, progress);
      this.zoneR = THREE.MathUtils.lerp(this.zoneStartR, this.nextZoneR, progress);

      if (this.zoneTimer <= 0 && this.zonePhaseIdx < ZONE_PHASES.length - 1) {
        this.zonePhaseIdx += 1;
        const nextCfg = ZONE_PHASES[this.zonePhaseIdx];
        this.zoneState = 'waiting';
        this.zoneTimer = nextCfg.waitSec;
        this.nextZoneCX = this.zoneCX + (Math.random() - 0.5) * 14;
        this.nextZoneCZ = this.zoneCZ + (Math.random() - 0.5) * 14;
        this.nextZoneR = nextCfg.targetRadius;
      } else if (this.zoneTimer <= 0) {
        this.zoneTimer = 0;
      }
    }

    this.zoneMesh.position.set(this.zoneCX, 27.5, this.zoneCZ);
    this.zoneMesh.scale.set(this.zoneR, 1, this.zoneR);

    // Apply zone damage to player if outside
    const distFromCenter = Math.hypot(this.px - this.zoneCX, this.pz - this.zoneCZ);
    if (distFromCenter > this.zoneR) {
      const zd = cfg.dps * dt;
      this.hp = Math.max(0, this.hp - zd);
      this.zoneDamageTaken += zd;
      if (this.hp <= 0) {
        this.pushKillFeed('Blue Zone', 'Aap (Player)', 'Zone', false, true);
        this.checkMatchEnd();
      }
    }
  }

  private updateThirdPersonCamera(dt: number) {
    const active = this.slots[this.activeSlot];
    const spec = active ? WEAPONS[active.id] : WEAPONS.katta;
    const targetFov = this.isAiming && this.phase === 'playing' ? spec.adsFov : 64;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 12, dt);
      this.camera.updateProjectionMatrix();
    }

    const shoulderOffset = this.isAiming ? 0.68 : 0.85;
    const camDist = this.phase === 'dropping' ? 6.4 : this.isAiming ? 2.1 : 4.2;
    const lookHeight = this.stance === 'crouch' ? 1.15 : 1.55;

    const fwdX = -Math.sin(this.yaw) * Math.cos(this.pitch);
    const fwdY = -Math.sin(this.pitch);
    const fwdZ = -Math.cos(this.yaw) * Math.cos(this.pitch);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    _camTarget.set(
      this.px + rightX * shoulderOffset,
      this.py + lookHeight,
      this.pz + rightZ * shoulderOffset,
    );

    _camDesired.set(
      _camTarget.x - fwdX * camDist,
      Math.max(0.55, _camTarget.y - fwdY * camDist + 0.35),
      _camTarget.z - fwdZ * camDist,
    );

    const smooth = 1 - Math.exp(-18 * dt);
    this.camera.position.lerp(_camDesired, smooth);
    const lookAhead = _camTarget.clone().addScaledVector(new THREE.Vector3(fwdX, fwdY, fwdZ), 18);
    this.camera.lookAt(lookAhead);
    this.camera.up.copy(_up);
  }

  private pushHud(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 55) return;
    this.lastHudPush = now;

    // Nearby loot prompt
    let nearbyLootLabel: string | null = null;
    if (
      this.airdropActive &&
      !this.airdropLooted &&
      this.airdropY <= 0.1 &&
      Math.hypot(this.px - this.airdropX, this.pz - this.airdropZ) < 3.4
    ) {
      nearbyLootLabel = 'Loot Supply Airdrop (Groza + Lv3)';
    } else {
      let best = 3.0;
      for (const item of this.lootItems) {
        if (item.collected) continue;
        const d = Math.hypot(item.x - this.px, item.z - this.pz);
        if (d < best) {
          best = d;
          nearbyLootLabel = item.label;
        }
      }
    }

    const radarPings: RadarActor[] = [{ x: this.px, z: this.pz, kind: 'self' }];
    for (let i = this.gunfirePings.length - 1; i >= 0; i--) {
      if (now > this.gunfirePings[i].expiresAt) {
        this.gunfirePings.splice(i, 1);
      } else {
        radarPings.push({
          x: this.gunfirePings[i].x,
          z: this.gunfirePings[i].z,
          kind: 'gunfire',
        });
      }
    }
    if (this.airdropActive && !this.airdropLooted) {
      radarPings.push({ x: this.airdropX, z: this.airdropZ, kind: 'airdrop' });
    }

    const activeWeapon = this.slots[this.activeSlot];
    const activeSpec = activeWeapon ? WEAPONS[activeWeapon.id] : null;
    const distFromZoneCenter = Math.hypot(this.px - this.zoneCX, this.pz - this.zoneCZ);

    this.callbacks.onHudUpdate({
      hp: Math.ceil(this.hp),
      maxHp: 100,
      boost: Math.round(this.boost),
      sattuBuffSec: Math.ceil(this.sattuBuffSec),
      helmetTier: this.helmetTier,
      vestTier: this.vestTier,
      aliveCount: this.bots.filter((b) => b.alive).length + (this.hp > 0 ? 1 : 0),
      totalSurvivors: TOTAL_SURVIVORS,
      kills: this.kills,
      damageDealt: Math.round(this.damageDealt),
      stance: this.stance,
      isAiming: this.isAiming,
      isSprinting: Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']),
      isReloading: this.isReloading,
      reloadProgress:
        this.isReloading && activeSpec && activeSpec.reloadSec > 0
          ? 1 - this.reloadTimer / activeSpec.reloadSec
          : 0,
      isHealing: this.isHealing,
      healLabel:
        this.healType === 'sattu'
          ? 'Drinking Sattu Sharbat...'
          : 'Eating Litti-Chokha...',
      healProgress: this.isHealing
        ? 1 - this.healTimer / (this.healType === 'sattu' ? 1.4 : 2.0)
        : 0,
      activeSlotIndex: this.activeSlot,
      weapons: this.slots.map((s) =>
        s
          ? {
              id: s.id,
              name: WEAPONS[s.id].name,
              isMelee: WEAPONS[s.id].isMelee,
              magAmmo: s.magAmmo,
              magSize: WEAPONS[s.id].magSize,
              reserveAmmo: s.reserveAmmo,
            }
          : null,
      ),
      medkits: this.medkits,
      sattuDrinks: this.sattuDrinks,
      nearbyLootLabel,
      zonePhase: this.zonePhaseIdx + 1,
      zoneState: this.zoneState,
      zoneTimerSec: Math.max(0, Math.ceil(this.zoneTimer)),
      zoneCenterX: this.zoneCX,
      zoneCenterZ: this.zoneCZ,
      zoneRadius: this.zoneR,
      nextZoneCenterX: this.nextZoneCX,
      nextZoneCenterZ: this.nextZoneCZ,
      nextZoneRadius: this.nextZoneR,
      outsideZone: distFromZoneCenter > this.zoneR,
      distanceToSafeEdge: Math.round(distFromZoneCenter - this.zoneR),
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.yaw,
      hitmarkerActive: now < this.hitmarkerUntil,
      hitmarkerHeadshot: this.hitmarkerHeadshot,
      damageFlashOpacity: this.damageFlash,
      damageDirectionDeg: this.damageDirDeg,
      radioCallout: now < this.radioUntil ? this.radioCallout : null,
      killFeed: this.killFeed.filter((k) => now - k.timestamp < 6500),
      radarPings,
      pointerLocked: this.pointerLocked,
      dropAltitude: Math.round(this.py),
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();
    this.clearMatchEntities();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export type DropSectorId = 'granary' | 'bazaar' | 'tola' | 'ghat';

export interface DropSector {
  id: DropSectorId;
  name: string;
  hindiSubtitle: string;
  lootTier: string;
  description: string;
  spawnX: number;
  spawnZ: number;
  previewCam: [number, number, number];
  previewTarget: [number, number, number];
}

export type WeaponId = 'lathi' | 'katta' | 'akm47' | 's12k' | 'kar98k' | 'groza';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  bihariTag: string;
  slot: 'primary' | 'secondary' | 'pistol' | 'melee';
  isMelee?: boolean;
  damage: number;
  headshotMult: number;
  fireRateMs: number;
  magSize: number;
  reloadSec: number;
  range: number;
  spreadHip: number;
  spreadAds: number;
  pellets: number;
  auto: boolean;
  adsFov: number;
  recoilPitch: number;
  color: string;
}

export type LootKind =
  | 'weapon_akm47'
  | 'weapon_s12k'
  | 'weapon_kar98k'
  | 'weapon_groza'
  | 'weapon_lathi'
  | 'helmet_lv2'
  | 'helmet_lv3'
  | 'vest_lv2'
  | 'vest_lv3'
  | 'litti_medkit'
  | 'sattu_drink'
  | 'ammo_pack';

export type BihariOutfitStyle = 'kurta_dhoti' | 'tactical_kurta' | 'gamcha_pajama';
export type BihariHeadwear = 'gamcha_band' | 'mithila_pagri' | 'desa_cap';

export interface OutfitConfig {
  style: BihariOutfitStyle;
  kurtaColor: string;
  gamchaColor: string;
  headwear: BihariHeadwear;
}

export interface KillFeedItem {
  id: string;
  killer: string;
  victim: string;
  weapon: string;
  isHeadshot: boolean;
  isPlayerInvolved: boolean;
  timestamp: number;
}

export interface RadarActor {
  x: number;
  z: number;
  kind: 'self' | 'gunfire' | 'airdrop';
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  boost: number;
  sattuBuffSec: number;
  helmetTier: number;
  vestTier: number;
  aliveCount: number;
  totalSurvivors: number;
  kills: number;
  damageDealt: number;
  stance: 'stand' | 'crouch';
  isAiming: boolean;
  isSprinting: boolean;
  isReloading: boolean;
  reloadProgress: number;
  isHealing: boolean;
  healLabel: string;
  healProgress: number;
  activeSlotIndex: number;
  weapons: Array<{
    id: WeaponId;
    name: string;
    isMelee?: boolean;
    magAmmo: number;
    magSize: number;
    reserveAmmo: number;
  } | null>;
  medkits: number;
  sattuDrinks: number;
  nearbyLootLabel: string | null;
  zonePhase: number;
  zoneState: 'waiting' | 'shrinking';
  zoneTimerSec: number;
  zoneCenterX: number;
  zoneCenterZ: number;
  zoneRadius: number;
  nextZoneCenterX: number;
  nextZoneCenterZ: number;
  nextZoneRadius: number;
  outsideZone: boolean;
  distanceToSafeEdge: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  hitmarkerActive: boolean;
  hitmarkerHeadshot: boolean;
  damageFlashOpacity: number;
  damageDirectionDeg: number | null;
  radioCallout: string | null;
  killFeed: KillFeedItem[];
  radarPings: RadarActor[];
  pointerLocked: boolean;
  dropAltitude: number;
}

export interface MatchTelemetry {
  placement: number;
  totalSurvivors: number;
  wonMatch: boolean;
  kills: number;
  headshots: number;
  damageDealt: number;
  shotsFired: number;
  shotsHit: number;
  healsUsed: number;
  boostsUsed: number;
  distanceMovedMeters: number;
  survivalSeconds: number;
  zoneDamageTaken: number;
  dropSector: DropSectorId;
  weaponsUsed: string[];
}

export interface DecisionEvaluation {
  playstyle: {
    choice: string;
    confidence: number;
    probabilities: Record<string, number>;
  };
  combatDiscipline: {
    score: number;
    normalized: number;
    topLevelLabel: string;
    confidence: number;
    probabilities: Record<string, number>;
    legend: Record<string, string>;
  };
  mvpCommendation: {
    awarded: boolean;
    probability: number;
    confidence: number;
  };
  tacticalFocus: {
    choice: string;
    confidence: number;
    probabilities: Record<string, number>;
  };
}

export interface CareerStats {
  matchesPlayed: number;
  booyahWins: number;
  totalKills: number;
  bestPlacement: number;
  highestDamage: number;
  lastPlayedAt: string | null;
}

export type GamePhase = 'lobby' | 'dropping' | 'playing' | 'paused' | 'gameover';

import { DropSector, OutfitConfig, WeaponId, WeaponSpec } from '../types/game';

export const WORLD_HALF_SIZE = 105; // 210m x 210m playable Bihar village & ghat arena
export const WATER_Z_THRESHOLD = 72; // Ganga river shoreline starts around z = 72
export const TOTAL_SURVIVORS = 20;

export const DROP_SECTORS: DropSector[] = [
  {
    id: 'granary',
    name: 'Golghar & Bhatta Ridge',
    hindiSubtitle: 'ऊँचा टीला और ईंट भट्ठा',
    lootTier: 'High-Tier Rifles',
    description:
      'Elevated granary dome and brick kiln overlooking the whole gaon. Ideal for Kar98k snipers.',
    spawnX: -48,
    spawnZ: -52,
    previewCam: [-22, 26, -18],
    previewTarget: [-48, 8, -52],
  },
  {
    id: 'bazaar',
    name: 'Chai Tapri & Haat Bazaar',
    hindiSubtitle: 'चाय टपरी और गाँव हाट',
    lootTier: 'Fast CQB & Sattu',
    description:
      'Dense bamboo stalls, parked autos, and Sattu carts in the heart of the village.',
    spawnX: 2,
    spawnZ: -6,
    previewCam: [28, 18, 22],
    previewTarget: [2, 2, -6],
  },
  {
    id: 'tola',
    name: 'Khaprail Brick Tola',
    hindiSubtitle: 'खपरैल टोला और आँगन',
    lootTier: 'Balanced Gear',
    description:
      'Mud-brick courtyards with clay-tiled roofs, neem shade, and tactical cover walls.',
    spawnX: 48,
    spawnZ: -44,
    previewCam: [20, 20, -14],
    previewTarget: [48, 3, -44],
  },
  {
    id: 'ghat',
    name: 'Ganga Ghat & Sarson Khet',
    hindiSubtitle: 'गंगा घाट और सरसों खेत',
    lootTier: 'Flank & Medkits',
    description:
      'Terraced sandstone river steps, wooden boats, and golden mustard fields.',
    spawnX: -8,
    spawnZ: 46,
    previewCam: [26, 17, 74],
    previewTarget: [-8, 1.5, 46],
  },
];

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  lathi: {
    id: 'lathi',
    name: 'Bans Lathi',
    bihariTag: 'बाँस लाठी · Melee',
    slot: 'melee',
    isMelee: true,
    damage: 58,
    headshotMult: 1.45,
    fireRateMs: 440,
    magSize: 1,
    reloadSec: 0,
    range: 3.4,
    spreadHip: 0,
    spreadAds: 0,
    pellets: 1,
    auto: false,
    adsFov: 60,
    recoilPitch: 0.01,
    color: '#D97706',
  },
  katta: {
    id: 'katta',
    name: 'Desi Katta',
    bihariTag: 'देसी कट्टा · Sidearm',
    slot: 'pistol',
    damage: 34,
    headshotMult: 2.0,
    fireRateMs: 360,
    magSize: 8,
    reloadSec: 1.35,
    range: 65,
    spreadHip: 0.025,
    spreadAds: 0.008,
    pellets: 1,
    auto: false,
    adsFov: 56,
    recoilPitch: 0.026,
    color: '#9CA3AF',
  },
  akm47: {
    id: 'akm47',
    name: 'AKM-47 Bihar',
    bihariTag: 'असॉल्ट राइफल · 7.62mm',
    slot: 'primary',
    damage: 28,
    headshotMult: 1.85,
    fireRateMs: 120,
    magSize: 30,
    reloadSec: 1.8,
    range: 145,
    spreadHip: 0.032,
    spreadAds: 0.009,
    pellets: 1,
    auto: true,
    adsFov: 48,
    recoilPitch: 0.017,
    color: '#F59E0B',
  },
  s12k: {
    id: 's12k',
    name: 'S12K Dumka',
    bihariTag: 'शॉटगन · 12 Gauge',
    slot: 'secondary',
    damage: 16,
    headshotMult: 1.45,
    fireRateMs: 420,
    magSize: 8,
    reloadSec: 2.0,
    range: 38,
    spreadHip: 0.095,
    spreadAds: 0.065,
    pellets: 6,
    auto: false,
    adsFov: 54,
    recoilPitch: 0.038,
    color: '#FB7185',
  },
  kar98k: {
    id: 'kar98k',
    name: 'Kar98k Shikari',
    bihariTag: 'स्नाइपर · 4x Scope',
    slot: 'secondary',
    damage: 76,
    headshotMult: 2.3,
    fireRateMs: 950,
    magSize: 5,
    reloadSec: 2.2,
    range: 220,
    spreadHip: 0.045,
    spreadAds: 0.0015,
    pellets: 1,
    auto: false,
    adsFov: 24,
    recoilPitch: 0.045,
    color: '#38BDF8',
  },
  groza: {
    id: 'groza',
    name: 'Groza Sher-e-Patna',
    bihariTag: 'एयरड्रॉप स्पेशल · 7.62mm',
    slot: 'primary',
    damage: 34,
    headshotMult: 1.9,
    fireRateMs: 95,
    magSize: 35,
    reloadSec: 1.55,
    range: 165,
    spreadHip: 0.022,
    spreadAds: 0.006,
    pellets: 1,
    auto: true,
    adsFov: 44,
    recoilPitch: 0.014,
    color: '#A855F7',
  },
};

export const OUTFIT_STYLES: Array<{
  id: OutfitConfig['style'];
  name: string;
  subtitle: string;
}> = [
  { id: 'kurta_dhoti', name: 'Kurta-Dhoti', subtitle: 'Classic Gaon Attire' },
  { id: 'tactical_kurta', name: 'Bihari Commando', subtitle: 'Kurta + Combat Vest' },
  { id: 'gamcha_pajama', name: 'Kurta-Pajama', subtitle: 'Sleek Village Runner' },
];

export const KURTA_PALETTES = [
  { name: 'Safed Khadi', hex: '#F3EFE6' },
  { name: 'Haldi Peela', hex: '#EAB308' },
  { name: 'Gerua Saffron', hex: '#EA580C' },
  { name: 'Neel Indigo', hex: '#1D4ED8' },
  { name: 'Mehendi Olive', hex: '#4D7C0F' },
];

export const GAMCHA_PALETTES = [
  { name: 'Mithila Laal', hex: '#DC2626' },
  { name: 'Basanti Orange', hex: '#F97316' },
  { name: 'Ganga Cyan', hex: '#0891B2' },
  { name: 'Chhath Hari', hex: '#059669' },
  { name: 'Kala Baahubali', hex: '#1F2937' },
];

export const HEADWEAR_OPTIONS: Array<{
  id: OutfitConfig['headwear'];
  name: string;
}> = [
  { id: 'gamcha_band', name: 'Matha Gamcha' },
  { id: 'mithila_pagri', name: 'Mithila Pagri' },
  { id: 'desa_cap', name: 'Gaon Topi' },
];

export const BIHARI_BOT_NAMES = [
  'Munna_Patna',
  'Guddu_Bhaiya',
  'Chintu_Ghat',
  'Kallu_Bhatta',
  'Raju_Tapri',
  'Bablu_Litti',
  'Sattu_Shikari',
  'Vikram_Ara',
  'Pappu_Danapur',
  'Sonu_Maidan',
  'Rinku_Gaya',
  'Bunty_Katta',
  'Dabloo_Saran',
  'Chhotu_Muzaffar',
  'Golu_Bhojpur',
  'Tuntun_Lathi',
  'Jitendra_Nalanda',
  'Manoj_Begusarai',
  'Bhola_Darbhanga',
];

export const ZONE_PHASES = [
  { waitSec: 18, shrinkSec: 20, targetRadius: 72, dps: 2.5 },
  { waitSec: 15, shrinkSec: 18, targetRadius: 44, dps: 5 },
  { waitSec: 12, shrinkSec: 16, targetRadius: 22, dps: 9 },
  { waitSec: 10, shrinkSec: 14, targetRadius: 8, dps: 15 },
];

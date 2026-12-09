import { useState } from 'react';
import { Volume2, VolumeX, MapPin, Shield, UserCheck, Trophy, Crosshair } from 'lucide-react';
import {
  CareerStats,
  DropSectorId,
  OutfitConfig,
} from '../types/game';
import {
  DROP_SECTORS,
  GAMCHA_PALETTES,
  HEADWEAR_OPTIONS,
  KURTA_PALETTES,
  OUTFIT_STYLES,
} from '../game/constants';

interface LobbyOverlayProps {
  selectedSector: DropSectorId;
  onSelectSector: (sector: DropSectorId) => void;
  outfit: OutfitConfig;
  onChangeOutfit: (outfit: OutfitConfig) => void;
  career: CareerStats;
  muted: boolean;
  onToggleMute: () => void;
  onStartMatch: () => void;
}

type LobbyTab = 'drop' | 'outfit' | 'career';

export function LobbyOverlay({
  selectedSector,
  onSelectSector,
  outfit,
  onChangeOutfit,
  career,
  muted,
  onToggleMute,
  onStartMatch,
}: LobbyOverlayProps) {
  const [tab, setTab] = useState<LobbyTab>('drop');
  const activeSector = DROP_SECTORS.find((s) => s.id === selectedSector) ?? DROP_SECTORS[1];

  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-between p-4 md:p-6 pointer-events-none">
      {/* Top 3-zone bar */}
      <header className="flex items-center justify-between gap-6 pointer-events-auto">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#F9FAFB] whitespace-nowrap">
            PATNA ROYALE
          </h1>
          <span className="hidden sm:inline text-xs text-amber-400 font-medium whitespace-nowrap">
            Bihar Gaon &amp; Ganga Ghat
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-300">
          <button
            onClick={() => setTab('drop')}
            className={`pb-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'drop'
                ? 'text-amber-400 border-b-2 border-amber-400'
                : 'hover:text-white'
            }`}
          >
            Drop Sector
          </button>
          <button
            onClick={() => setTab('outfit')}
            className={`pb-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'outfit'
                ? 'text-amber-400 border-b-2 border-amber-400'
                : 'hover:text-white'
            }`}
          >
            Bihari Outfit
          </button>
          <button
            onClick={() => setTab('career')}
            className={`pb-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'career'
                ? 'text-amber-400 border-b-2 border-amber-400'
                : 'hover:text-white'
            }`}
          >
            Career &amp; Controls
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="h-10 w-10 flex items-center justify-center rounded-lg bg-[#0D1014]/85 border border-white/15 text-neutral-200 hover:border-amber-400/60 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onStartMatch}
            className="h-10 px-5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0E12] font-display font-bold text-sm tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Drop In — Khel Shuru
          </button>
        </div>
      </header>

      {/* Main Layout: Left Compact Drawer + Unobstructed 3D Center/Right Preview */}
      <div className="flex flex-col md:flex-row items-stretch md:items-end justify-between gap-4 my-auto md:my-0">
        <div className="w-full md:w-[410px] max-h-[68vh] overflow-y-auto rounded-xl bg-[#0D1014]/90 border border-white/12 p-5 pointer-events-auto">
          {/* Mobile tab switcher */}
          <div className="flex md:hidden items-center gap-1 p-1 bg-white/5 rounded-lg mb-4">
            {(['drop', 'outfit', 'career'] as LobbyTab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === t ? 'bg-amber-500 text-black font-semibold' : 'text-neutral-300'
                }`}
              >
                {t === 'drop' ? 'Drop' : t === 'outfit' ? 'Outfit' : 'Career'}
              </button>
            ))}
          </div>

          {tab === 'drop' && (
            <div className="space-y-4">
              <div>
                <p className="text-xs text-neutral-400">
                  20 Survivors · Shrinking Zone · Bans Lathi &amp; Sattu Power
                </p>
                <h2 className="font-display text-xl font-bold text-white mt-1">
                  Select Landing Sector
                </h2>
              </div>

              <div className="space-y-2">
                {DROP_SECTORS.map((sector) => {
                  const selected = sector.id === selectedSector;
                  return (
                    <button
                      key={sector.id}
                      onClick={() => onSelectSector(sector.id)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-500/15 border-amber-400/80'
                          : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-semibold text-sm text-white flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          {sector.name}
                        </span>
                        <span className="text-[11px] text-amber-300/90 font-medium whitespace-nowrap">
                          {sector.lootTier}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                        {sector.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'outfit' && (
            <div className="space-y-4">
              <div>
                <p className="text-xs text-neutral-400">Live 3D Character Preview</p>
                <h2 className="font-display text-xl font-bold text-white mt-1">
                  Traditional Bihari Outfit
                </h2>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium text-neutral-300">Attire Style</span>
                <div className="grid grid-cols-3 gap-2">
                  {OUTFIT_STYLES.map((st) => (
                    <button
                      key={st.id}
                      onClick={() => onChangeOutfit({ ...outfit, style: st.id })}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        outfit.style === st.id
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-white/[0.03] border-white/10 text-neutral-300 hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{st.name}</div>
                      <div className="text-[10px] text-neutral-400 truncate mt-0.5">
                        {st.subtitle}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium text-neutral-300">Kurta Shade</span>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {KURTA_PALETTES.map((c) => (
                    <button
                      key={c.hex}
                      onClick={() => onChangeOutfit({ ...outfit, kurtaColor: c.hex })}
                      title={c.name}
                      className={`h-8 px-2.5 rounded-md border flex items-center gap-1.5 text-xs cursor-pointer transition-colors ${
                        outfit.kurtaColor === c.hex
                          ? 'border-amber-400 bg-white/10 text-white'
                          : 'border-white/15 bg-white/[0.03] text-neutral-300'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-white/25 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className="whitespace-nowrap">{c.name.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium text-neutral-300">Gamcha Pattern</span>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {GAMCHA_PALETTES.map((c) => (
                    <button
                      key={c.hex}
                      onClick={() => onChangeOutfit({ ...outfit, gamchaColor: c.hex })}
                      title={c.name}
                      className={`h-8 px-2.5 rounded-md border flex items-center gap-1.5 text-xs cursor-pointer transition-colors ${
                        outfit.gamchaColor === c.hex
                          ? 'border-amber-400 bg-white/10 text-white'
                          : 'border-white/15 bg-white/[0.03] text-neutral-300'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-white/25 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className="whitespace-nowrap">{c.name.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium text-neutral-300">Headwear</span>
                <div className="grid grid-cols-3 gap-2">
                  {HEADWEAR_OPTIONS.map((hw) => (
                    <button
                      key={hw.id}
                      onClick={() => onChangeOutfit({ ...outfit, headwear: hw.id })}
                      className={`py-2 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer truncate ${
                        outfit.headwear === hw.id
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-white/[0.03] border-white/10 text-neutral-300'
                      }`}
                    >
                      {hw.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'career' && (
            <div className="space-y-4">
              <div>
                <p className="text-xs text-neutral-400">Saved locally on this device</p>
                <h2 className="font-display text-xl font-bold text-white mt-1">
                  Gaon Career Record
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-lg bg-white/[0.04] border border-white/10">
                  <div className="text-xs text-neutral-400">Matches / Wins</div>
                  <div className="font-mono-tabular text-lg font-bold text-white mt-0.5">
                    {career.matchesPlayed} / {career.booyahWins}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-white/[0.04] border border-white/10">
                  <div className="text-xs text-neutral-400">Total Eliminations</div>
                  <div className="font-mono-tabular text-lg font-bold text-amber-400 mt-0.5">
                    {career.totalKills}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-white/[0.04] border border-white/10">
                  <div className="text-xs text-neutral-400">Best Placement</div>
                  <div className="font-mono-tabular text-lg font-bold text-white mt-0.5">
                    {career.matchesPlayed > 0 ? `#${career.bestPlacement}` : '—'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-white/[0.04] border border-white/10">
                  <div className="text-xs text-neutral-400">Highest Damage</div>
                  <div className="font-mono-tabular text-lg font-bold text-white mt-0.5">
                    {career.highestDamage}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 space-y-1.5 text-xs text-neutral-300">
                <div className="font-semibold text-white">Combat Controls</div>
                <p>WASD Move · Shift Sprint · C Crouch · Space Jump</p>
                <p>Left-Click Shoot / Lathi Swing · Right-Click Aim Scope</p>
                <p>1 Primary · 2 Desi Katta · 3 Bans Lathi · F Loot · R Reload</p>
                <p>4 Litti-Chokha Medkit · 5 Sattu Sharbat Power-Up</p>
              </div>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-3">
            <div className="text-xs text-neutral-400">
              <span>{activeSector.hindiSubtitle}</span>
            </div>
            <button
              onClick={onStartMatch}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0E12] font-display font-bold text-xs tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Match
            </button>
          </div>
        </div>

        {/* Bottom-right loadout & special Bihar gear summary */}
        <div className="hidden lg:flex items-center gap-6 rounded-xl bg-[#0D1014]/88 border border-white/12 px-5 py-3.5 pointer-events-auto">
          <div className="flex items-center gap-2.5 text-xs">
            <Crosshair className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <div className="text-neutral-400">Signature Melee</div>
              <div className="font-semibold text-white">Bans Lathi (+14% Speed)</div>
            </div>
          </div>
          <div className="w-px h-7 bg-white/12" />
          <div className="flex items-center gap-2.5 text-xs">
            <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <div className="text-neutral-400">Desi Power-Up</div>
              <div className="font-semibold text-white">Sattu Sharbat (+22% Sprint)</div>
            </div>
          </div>
          <div className="w-px h-7 bg-white/12" />
          <div className="flex items-center gap-2.5 text-xs">
            <UserCheck className="w-4 h-4 text-cyan-400 shrink-0" />
            <div>
              <div className="text-neutral-400">Active Outfit</div>
              <div className="font-semibold text-white">
                {OUTFIT_STYLES.find((s) => s.id === outfit.style)?.name}
              </div>
            </div>
          </div>
          <div className="w-px h-7 bg-white/12" />
          <div className="flex items-center gap-2.5 text-xs">
            <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
            <div>
              <div className="text-neutral-400">Match Grader</div>
              <div className="font-semibold text-white">AI Tactical Debrief</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

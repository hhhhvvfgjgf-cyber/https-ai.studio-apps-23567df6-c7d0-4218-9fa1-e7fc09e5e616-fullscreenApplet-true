import { useRef } from 'react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import { GamePhase, HudSnapshot } from '../types/game';
import { WORLD_HALF_SIZE } from '../game/constants';

interface TacticalHudProps {
  phase: GamePhase;
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRequestLock: () => void;
  onSwitchSlot: (idx: number) => void;
  onUseHeal: (kind: 'medkit' | 'sattu') => void;
  onPickup: () => void;
  onReload: () => void;
  onToggleAim: () => void;
  onToggleCrouch: () => void;
  onJump: () => void;
  onFire: (active: boolean) => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
}

export function TacticalHud({
  phase,
  hud,
  muted,
  onToggleMute,
  onPause,
  onRequestLock,
  onSwitchSlot,
  onUseHeal,
  onPickup,
  onReload,
  onToggleAim,
  onToggleCrouch,
  onJump,
  onFire,
  onTouchMove,
  onTouchLook,
}: TacticalHudProps) {
  const lookTouchRef = useRef<{ x: number; y: number } | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);

  const mapSize = 136;
  const worldToMap = (val: number) => ((val + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * mapSize;
  const scaleRadius = (r: number) => (r / (WORLD_HALF_SIZE * 2)) * mapSize;

  const activeWeapon = hud.weapons[hud.activeSlotIndex];
  const isSniperAds = hud.isAiming && activeWeapon?.id === 'kar98k';

  return (
    <div className="absolute inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Directional Damage Edge Flash */}
      {hud.damageFlashOpacity > 0.02 && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-75"
          style={{
            boxShadow: `inset 0 0 90px rgba(239, 68, 68, ${hud.damageFlashOpacity * 0.72})`,
          }}
        />
      )}

      {/* Sniper Scope Vignette */}
      {isSniperAds && (
        <div
          className="absolute inset-0 pointer-events-none flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at center, transparent 22%, rgba(8, 10, 14, 0.92) 34%)',
          }}
        >
          <div className="w-[340px] h-[340px] rounded-full border border-white/40 relative">
            <div className="absolute inset-x-0 top-1/2 h-px bg-white/35" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-white/35" />
          </div>
        </div>
      )}

      {/* Center Crosshair & Hitmarkers */}
      {phase === 'playing' && !isSniperAds && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-8 h-8 flex items-center justify-center">
            <span className="absolute top-0.5 w-0.5 h-2 bg-white/85" />
            <span className="absolute bottom-0.5 w-0.5 h-2 bg-white/85" />
            <span className="absolute left-0.5 h-0.5 w-2 bg-white/85" />
            <span className="absolute right-0.5 h-0.5 w-2 bg-white/85" />
            <span className="w-1 h-1 rounded-full bg-amber-400" />
            {hud.hitmarkerActive && (
              <div
                className={`absolute inset-0 ${
                  hud.hitmarkerHeadshot ? 'text-red-500' : 'text-amber-400'
                }`}
              >
                <span className="absolute inset-0 flex items-center justify-center font-bold text-xl leading-none">
                  ×
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Parachute Drop Altitude Banner */}
      {phase === 'dropping' && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-[#0D1014]/88 border border-amber-400/50 text-center">
          <div className="font-display text-sm font-bold text-amber-400">
            PARACHUTE DROP · {hud.dropAltitude}m
          </div>
          <div className="text-xs text-neutral-300">Use WASD to steer onto Patna landmarks</div>
        </div>
      )}

      {/* Click-to-Lock Pointer Prompt (Desktop) */}
      {phase === 'playing' && !hud.pointerLocked && (
        <div className="hidden md:flex absolute top-16 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            onClick={onRequestLock}
            className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0E12] font-display font-bold text-xs tracking-wide cursor-pointer"
          >
            Click Viewport to Lock Aim &amp; Shoot
          </button>
        </div>
      )}

      {/* Radio Callout */}
      {hud.radioCallout && (
        <div className="absolute top-28 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-[#0D1014]/88 border border-white/15 text-xs md:text-sm font-medium text-amber-300 max-w-md text-center">
          {hud.radioCallout}
        </div>
      )}

      {/* Reload or Healing / Sattu Drink Progress Bar */}
      {(hud.isReloading || hud.isHealing) && (
        <div className="absolute bottom-32 left-1/2 -translate-x-1/2 w-52 px-3 py-2 rounded-lg bg-[#0D1014]/90 border border-white/15">
          <div className="flex justify-between text-[11px] text-neutral-200 mb-1">
            <span>{hud.isHealing ? hud.healLabel : 'Reloading...'}</span>
            <span className="font-mono-tabular">
              {Math.round((hud.isHealing ? hud.healProgress : hud.reloadProgress) * 100)}%
            </span>
          </div>
          <div className="h-1.5 bg-white/15 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-75 ${
                hud.isHealing ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
              style={{
                width: `${Math.min(100, (hud.isHealing ? hud.healProgress : hud.reloadProgress) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Nearby Loot Prompt */}
      {hud.nearbyLootLabel && phase === 'playing' && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            onClick={onPickup}
            className="px-4 py-2 rounded-lg bg-[#0D1014]/92 border border-amber-400/75 text-xs font-semibold text-white hover:bg-amber-500/20 cursor-pointer"
          >
            [F] Loot: <span className="text-amber-400">{hud.nearbyLootLabel}</span>
          </button>
        </div>
      )}

      {/* TOP-LEFT: Compact Radar Minimap + Zone Status */}
      <div className="absolute top-3 left-3 flex flex-col gap-2 pointer-events-auto">
        <div className="rounded-lg bg-[#0D1014]/88 border border-white/15 p-1.5">
          <svg
            width={mapSize}
            height={mapSize}
            viewBox={`0 0 ${mapSize} ${mapSize}`}
            className="rounded bg-[#1A211A]"
          >
            {/* Ganga River strip on South */}
            <rect
              x={0}
              y={worldToMap(70)}
              width={mapSize}
              height={mapSize - worldToMap(70)}
              fill="#1E5463"
            />
            {/* Current Electric Blue Zone */}
            <circle
              cx={worldToMap(hud.zoneCenterX)}
              cy={worldToMap(hud.zoneCenterZ)}
              r={scaleRadius(hud.zoneRadius)}
              fill="none"
              stroke="#06B6D4"
              strokeWidth="1.6"
            />
            {/* Next Safe Zone */}
            <circle
              cx={worldToMap(hud.nextZoneCenterX)}
              cy={worldToMap(hud.nextZoneCenterZ)}
              r={scaleRadius(hud.nextZoneRadius)}
              fill="none"
              stroke="#F3F4F6"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            {/* Landmarks */}
            <text x={worldToMap(-52)} y={worldToMap(-56)} fill="#D4A373" fontSize="8" fontWeight="700">
              Golghar
            </text>
            <text x={worldToMap(-14)} y={worldToMap(-6)} fill="#FBBF24" fontSize="8" fontWeight="700">
              Bazaar
            </text>
            <text x={worldToMap(34)} y={worldToMap(-44)} fill="#D4A373" fontSize="8" fontWeight="700">
              Tola
            </text>
            <text x={worldToMap(-14)} y={worldToMap(58)} fill="#93C5FD" fontSize="8" fontWeight="700">
              Ghat
            </text>

            {/* Gunfire & Airdrop Pings */}
            {hud.radarPings.map((ping, idx) => {
              if (ping.kind === 'self') return null;
              return (
                <circle
                  key={idx}
                  cx={worldToMap(ping.x)}
                  cy={worldToMap(ping.z)}
                  r={ping.kind === 'airdrop' ? 4 : 3}
                  fill={ping.kind === 'airdrop' ? '#EF4444' : '#F59E0B'}
                />
              );
            })}

            {/* Player Arrow */}
            <g
              transform={`translate(${worldToMap(hud.playerX)}, ${worldToMap(hud.playerZ)}) rotate(${
                (-hud.playerYaw * 180) / Math.PI
              })`}
            >
              <polygon points="0,-5 4,4 0,2 -4,4" fill="#10B981" />
            </g>
          </svg>
          <div className="mt-1.5 flex items-center justify-between text-[11px] px-0.5">
            <span className={hud.outsideZone ? 'text-red-400 font-semibold' : 'text-cyan-400'}>
              {hud.outsideZone
                ? `Outside Zone (${hud.distanceToSafeEdge}m)`
                : `Zone ${hud.zonePhase} · ${hud.zoneState === 'shrinking' ? 'Closing' : 'Wait'}`}
            </span>
            <span className="font-mono-tabular text-white font-semibold">{hud.zoneTimerSec}s</span>
          </div>
        </div>
      </div>

      {/* TOP-RIGHT: Alive / Kills Counter + Kill Feed + Quick Audio/Pause */}
      <div className="absolute top-3 right-3 flex flex-col items-end gap-2 pointer-events-auto">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-4 px-3.5 py-2 rounded-lg bg-[#0D1014]/88 border border-white/15 text-xs">
            <div>
              <span className="text-neutral-400 mr-1.5">Alive</span>
              <span className="font-mono-tabular text-base font-bold text-white">
                {hud.aliveCount}
              </span>
            </div>
            <div className="w-px h-4 bg-white/15" />
            <div>
              <span className="text-neutral-400 mr-1.5">Kills</span>
              <span className="font-mono-tabular text-base font-bold text-amber-400">
                {hud.kills}
              </span>
            </div>
          </div>
          <button
            onClick={onToggleMute}
            aria-label="Toggle sound"
            className="h-9 w-9 flex items-center justify-center rounded-lg bg-[#0D1014]/88 border border-white/15 text-neutral-200 hover:border-amber-400/60 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onPause}
            aria-label="Pause match"
            className="h-9 w-9 flex items-center justify-center rounded-lg bg-[#0D1014]/88 border border-white/15 text-neutral-200 hover:border-amber-400/60 cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {/* Clean Unboxed Kill Feed */}
        <div className="flex flex-col items-end gap-1 text-[11px] pr-1">
          {hud.killFeed.map((item) => (
            <div
              key={item.id}
              className={`px-2.5 py-1 rounded bg-[#0D1014]/80 border ${
                item.isPlayerInvolved ? 'border-amber-400/50 text-amber-200' : 'border-white/10 text-neutral-300'
              }`}
            >
              <span className="font-semibold">{item.killer}</span>
              <span className="mx-1.5 text-neutral-400">[{item.weapon}{item.isHeadshot ? ' · HS' : ''}]</span>
              <span className="font-semibold">{item.victim}</span>
            </div>
          ))}
        </div>
      </div>

      {/* BOTTOM-CENTER: Compact Health, Sattu Power, Weapon Slots & Consumables */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-auto max-w-[96vw]">
        {/* Sattu Power Active Indicator */}
        {hud.sattuBuffSec > 0 && (
          <div className="px-3 py-1 rounded bg-amber-500/20 border border-amber-400/60 text-[11px] font-semibold text-amber-300 font-mono-tabular">
            Sattu Power Active · +22% Speed · {hud.sattuBuffSec}s
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#0D1014]/90 border border-white/15">
          {/* HP & Armor */}
          <div className="w-36 sm:w-44 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-neutral-300 font-medium">
                HP · Helm Lv{hud.helmetTier} · Vest Lv{hud.vestTier}
              </span>
              <span className="font-mono-tabular font-bold text-white">{hud.hp}</span>
            </div>
            <div className="h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  hud.hp > 50 ? 'bg-emerald-400' : hud.hp > 25 ? 'bg-amber-400' : 'bg-red-500'
                }`}
                style={{ width: `${Math.max(0, hud.hp)}%` }}
              />
            </div>
          </div>

          <div className="w-px h-8 bg-white/12 hidden sm:block" />

          {/* 3 Weapon Slots (Primary, Katta, Bans Lathi) */}
          <div className="flex items-center gap-1.5">
            {[0, 1, 2].map((idx) => {
              const w = hud.weapons[idx];
              const active = hud.activeSlotIndex === idx;
              return (
                <button
                  key={idx}
                  onClick={() => onSwitchSlot(idx)}
                  disabled={!w}
                  className={`px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer min-w-[82px] ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-white'
                      : w
                        ? 'bg-white/[0.04] border-white/12 text-neutral-300 hover:border-white/30'
                        : 'bg-white/[0.02] border-white/5 text-neutral-600 cursor-default'
                  }`}
                >
                  <div className="text-[10px] text-neutral-400 whitespace-nowrap">
                    [{idx + 1}] {idx === 2 ? 'Melee' : idx === 1 ? 'Sidearm' : 'Primary'}
                  </div>
                  <div className="text-xs font-semibold truncate max-w-[100px]">
                    {w ? w.name : 'Empty'}
                  </div>
                  {w && (
                    <div className="font-mono-tabular text-[11px] text-amber-300">
                      {w.isMelee ? '∞ Swing' : `${w.magAmmo} / ${w.reserveAmmo}`}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="w-px h-8 bg-white/12 hidden sm:block" />

          {/* Litti Medkit & Sattu Drink Quick Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onUseHeal('medkit')}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 hover:border-emerald-400 text-left cursor-pointer"
            >
              <div className="text-[10px] text-emerald-300">[4] Litti Medkit</div>
              <div className="font-mono-tabular text-xs font-bold text-white">×{hud.medkits}</div>
            </button>
            <button
              onClick={() => onUseHeal('sattu')}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/45 hover:border-amber-400 text-left cursor-pointer"
            >
              <div className="text-[10px] text-amber-300">[5] Sattu Drink</div>
              <div className="font-mono-tabular text-xs font-bold text-white">
                ×{hud.sattuDrinks}
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* MOBILE / TOUCH CONTROLS (Visible on small/touch viewports) */}
      <div className="md:hidden">
        {/* Left Virtual Move Pad */}
        <div
          className="absolute bottom-24 left-4 w-28 h-28 rounded-full bg-white/10 border border-white/20 pointer-events-auto flex items-center justify-center"
          onTouchStart={(e) => {
            const t = e.touches[0];
            joyOriginRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchMove={(e) => {
            if (!joyOriginRef.current) return;
            const t = e.touches[0];
            const dx = Math.max(-1, Math.min(1, (t.clientX - joyOriginRef.current.x) / 40));
            const dy = Math.max(-1, Math.min(1, -(t.clientY - joyOriginRef.current.y) / 40));
            onTouchMove(dx, dy);
          }}
          onTouchEnd={() => {
            joyOriginRef.current = null;
            onTouchMove(0, 0);
          }}
        >
          <span className="text-[10px] text-white/70 font-medium">MOVE</span>
        </div>

        {/* Right Look Swipe Zone */}
        <div
          className="absolute top-20 right-0 bottom-36 w-1/2 pointer-events-auto"
          onTouchStart={(e) => {
            const t = e.touches[0];
            lookTouchRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchMove={(e) => {
            if (!lookTouchRef.current) return;
            const t = e.touches[0];
            onTouchLook(t.clientX - lookTouchRef.current.x, t.clientY - lookTouchRef.current.y);
            lookTouchRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={() => {
            lookTouchRef.current = null;
          }}
        />

        {/* Right Action Buttons */}
        <div className="absolute bottom-24 right-4 flex flex-col items-end gap-2 pointer-events-auto">
          <div className="flex gap-2">
            <button
              onClick={onToggleCrouch}
              className="w-11 h-11 rounded-full bg-[#0D1014]/85 border border-white/20 text-[10px] font-semibold text-white"
            >
              Crouch
            </button>
            <button
              onClick={onJump}
              className="w-11 h-11 rounded-full bg-[#0D1014]/85 border border-white/20 text-[10px] font-semibold text-white"
            >
              Jump
            </button>
            <button
              onClick={onReload}
              className="w-11 h-11 rounded-full bg-[#0D1014]/85 border border-white/20 text-[10px] font-semibold text-white"
            >
              Reload
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleAim}
              className={`w-12 h-12 rounded-full border text-xs font-bold ${
                hud.isAiming
                  ? 'bg-cyan-500 text-black border-cyan-300'
                  : 'bg-[#0D1014]/85 text-white border-white/20'
              }`}
            >
              ADS
            </button>
            <button
              onTouchStart={() => onFire(true)}
              onTouchEnd={() => onFire(false)}
              className="w-16 h-16 rounded-full bg-amber-500 text-[#0B0E12] font-display font-bold text-xs border-2 border-amber-300"
            >
              FIRE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

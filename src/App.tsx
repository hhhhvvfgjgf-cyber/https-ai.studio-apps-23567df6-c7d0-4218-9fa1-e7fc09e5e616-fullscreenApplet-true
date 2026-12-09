import { useCallback, useEffect, useRef, useState } from 'react';
import { LobbyOverlay } from './components/LobbyOverlay';
import { PostMatchModal } from './components/PostMatchModal';
import { TacticalHud } from './components/TacticalHud';
import { soundEngine } from './game/audio';
import { GAMCHA_PALETTES, KURTA_PALETTES, TOTAL_SURVIVORS } from './game/constants';
import { PatnaRoyaleEngine } from './game/engine';
import {
  CareerStats,
  DecisionEvaluation,
  DropSectorId,
  GamePhase,
  HudSnapshot,
  MatchTelemetry,
  OutfitConfig,
} from './types/game';

const CAREER_STORAGE_KEY = 'patna_royale_career_v1';
const OUTFIT_STORAGE_KEY = 'patna_royale_outfit_v1';

const DEFAULT_CAREER: CareerStats = {
  matchesPlayed: 0,
  booyahWins: 0,
  totalKills: 0,
  bestPlacement: 20,
  highestDamage: 0,
  lastPlayedAt: null,
};

const DEFAULT_OUTFIT: OutfitConfig = {
  style: 'kurta_dhoti',
  kurtaColor: KURTA_PALETTES[0].hex,
  gamchaColor: GAMCHA_PALETTES[0].hex,
  headwear: 'gamcha_band',
};

const INITIAL_HUD: HudSnapshot = {
  hp: 100,
  maxHp: 100,
  boost: 0,
  sattuBuffSec: 0,
  helmetTier: 1,
  vestTier: 1,
  aliveCount: TOTAL_SURVIVORS,
  totalSurvivors: TOTAL_SURVIVORS,
  kills: 0,
  damageDealt: 0,
  stance: 'stand',
  isAiming: false,
  isSprinting: false,
  isReloading: false,
  reloadProgress: 0,
  isHealing: false,
  healLabel: '',
  healProgress: 0,
  activeSlotIndex: 1,
  weapons: [null, null, null],
  medkits: 1,
  sattuDrinks: 1,
  nearbyLootLabel: null,
  zonePhase: 1,
  zoneState: 'waiting',
  zoneTimerSec: 18,
  zoneCenterX: 0,
  zoneCenterZ: -6,
  zoneRadius: 112,
  nextZoneCenterX: 0,
  nextZoneCenterZ: -8,
  nextZoneRadius: 72,
  outsideZone: false,
  distanceToSafeEdge: -100,
  playerX: 0,
  playerZ: 0,
  playerYaw: 0,
  hitmarkerActive: false,
  hitmarkerHeadshot: false,
  damageFlashOpacity: 0,
  damageDirectionDeg: null,
  radioCallout: null,
  killFeed: [],
  radarPings: [],
  pointerLocked: false,
  dropAltitude: 44,
};

function loadStoredCareer(): CareerStats {
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return DEFAULT_CAREER;
    return { ...DEFAULT_CAREER, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CAREER;
  }
}

function loadStoredOutfit(): OutfitConfig {
  try {
    const raw = localStorage.getItem(OUTFIT_STORAGE_KEY);
    if (!raw) return DEFAULT_OUTFIT;
    return { ...DEFAULT_OUTFIT, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_OUTFIT;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PatnaRoyaleEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('lobby');
  const [selectedSector, setSelectedSector] = useState<DropSectorId>('bazaar');
  const [outfit, setOutfit] = useState<OutfitConfig>(loadStoredOutfit);
  const [career, setCareer] = useState<CareerStats>(loadStoredCareer);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const [lastTelemetry, setLastTelemetry] = useState<MatchTelemetry | null>(null);
  const [evaluation, setEvaluation] = useState<DecisionEvaluation | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);

  const evaluateMatch = useCallback(async (telemetry: MatchTelemetry) => {
    setEvaluating(true);
    setEvalError(null);
    setEvaluation(null);
    try {
      const res = await fetch('/api/match-evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(telemetry),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Server error ${res.status}`);
      }
      setEvaluation(data.evaluation as DecisionEvaluation);
    } catch (err: unknown) {
      setEvalError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setEvaluating(false);
    }
  }, []);

  const handleMatchEnd = useCallback(
    (telemetry: MatchTelemetry) => {
      setLastTelemetry(telemetry);
      setCareer((prev) => {
        const next: CareerStats = {
          matchesPlayed: prev.matchesPlayed + 1,
          booyahWins: prev.booyahWins + (telemetry.wonMatch ? 1 : 0),
          totalKills: prev.totalKills + telemetry.kills,
          bestPlacement:
            prev.matchesPlayed === 0
              ? telemetry.placement
              : Math.min(prev.bestPlacement, telemetry.placement),
          highestDamage: Math.max(prev.highestDamage, telemetry.damageDealt),
          lastPlayedAt: new Date().toISOString(),
        };
        try {
          localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
      void evaluateMatch(telemetry);
    },
    [evaluateMatch],
  );

  const handleMatchEndRef = useRef(handleMatchEnd);
  handleMatchEndRef.current = handleMatchEnd;

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new PatnaRoyaleEngine(mount, {
      onPhaseChange: (nextPhase) => setPhase(nextPhase),
      onHudUpdate: (snapshot) => setHud(snapshot),
      onMatchEnd: (telemetry) => handleMatchEndRef.current(telemetry),
      onContextLost: (lost) => setContextLost(lost),
    });

    engine.setOutfit(outfit);
    engine.setDropSector(selectedSector);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Mount WebGL canvas once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectSector = (sector: DropSectorId) => {
    setSelectedSector(sector);
    engineRef.current?.setDropSector(sector);
  };

  const handleChangeOutfit = (next: OutfitConfig) => {
    setOutfit(next);
    engineRef.current?.setOutfit(next);
    try {
      localStorage.setItem(OUTFIT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleToggleMute = () => {
    soundEngine.muted = !soundEngine.muted;
    setMuted(soundEngine.muted);
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0B0E12]">
      {/* Isolated WebGL Viewport */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0B0E12]/95 p-6 text-center">
          <div className="max-w-sm space-y-2">
            <h2 className="font-display text-xl font-bold text-amber-400">
              Graphics Context Paused
            </h2>
            <p className="text-sm text-neutral-300">
              WebGL rendering was interrupted. Refresh or click below to restore the Bihar village
              battlefield.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-2 px-4 py-2 rounded-lg bg-amber-500 text-black font-semibold text-xs cursor-pointer"
            >
              Reload Battlefield
            </button>
          </div>
        </div>
      )}

      {phase === 'lobby' && (
        <LobbyOverlay
          selectedSector={selectedSector}
          onSelectSector={handleSelectSector}
          outfit={outfit}
          onChangeOutfit={handleChangeOutfit}
          career={career}
          muted={muted}
          onToggleMute={handleToggleMute}
          onStartMatch={() => engineRef.current?.startMatch()}
        />
      )}

      {(phase === 'dropping' || phase === 'playing') && (
        <TacticalHud
          phase={phase}
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={() => engineRef.current?.pauseGame()}
          onRequestLock={() => engineRef.current?.requestPointerLock()}
          onSwitchSlot={(idx) => engineRef.current?.switchSlot(idx)}
          onUseHeal={(kind) => engineRef.current?.triggerHeal(kind)}
          onPickup={() => engineRef.current?.triggerPickup()}
          onReload={() => engineRef.current?.triggerReload()}
          onToggleAim={() => engineRef.current?.toggleAim()}
          onToggleCrouch={() => engineRef.current?.toggleCrouch()}
          onJump={() => engineRef.current?.triggerJump()}
          onFire={(active) => engineRef.current?.triggerFire(active)}
          onTouchMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onTouchLook={(dx, dy) => engineRef.current?.triggerTouchLook(dx, dy)}
        />
      )}

      {phase === 'paused' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0B0E12]/80 p-4">
          <div className="w-full max-w-xs rounded-xl bg-[#11151B] border border-white/15 p-5 space-y-4 text-center">
            <h2 className="font-display text-xl font-bold text-white">Match Paused</h2>
            <p className="text-xs text-neutral-400">
              Survivors Alive: {hud.aliveCount} · Eliminations: {hud.kills}
            </p>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => engineRef.current?.resumeGame()}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-display font-bold text-xs cursor-pointer"
              >
                Resume Fight
              </button>
              <button
                onClick={() => engineRef.current?.returnToLobby()}
                className="w-full py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-neutral-200 text-xs font-medium cursor-pointer"
              >
                Leave to Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'gameover' && lastTelemetry && (
        <PostMatchModal
          telemetry={lastTelemetry}
          evaluation={evaluation}
          evaluating={evaluating}
          evalError={evalError}
          onRetryEval={() => void evaluateMatch(lastTelemetry)}
          onPlayAgain={() => engineRef.current?.startMatch()}
          onBackToLobby={() => engineRef.current?.returnToLobby()}
        />
      )}
    </main>
  );
}

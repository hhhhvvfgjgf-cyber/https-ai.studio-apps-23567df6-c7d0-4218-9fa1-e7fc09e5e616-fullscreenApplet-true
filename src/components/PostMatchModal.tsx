import { Award, AlertTriangle, RotateCcw, Home, Target, Activity } from 'lucide-react';
import { DecisionEvaluation, MatchTelemetry } from '../types/game';

interface PostMatchModalProps {
  telemetry: MatchTelemetry;
  evaluation: DecisionEvaluation | null;
  evaluating: boolean;
  evalError: string | null;
  onRetryEval: () => void;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

const ARCHETYPE_LABELS: Record<string, { title: string; note: string }> = {
  rusher_baahubali: {
    title: 'Rusher Baahubali',
    note: 'Fearless close-quarters aggression across village lanes.',
  },
  sniper_shikari: {
    title: 'Sniper Shikari',
    note: 'Patient marksman prioritizing accuracy and headshot discipline.',
  },
  tactical_scavenger: {
    title: 'Tactical Scavenger',
    note: 'Smart resource & Sattu timing with adaptive positioning.',
  },
  zone_survivor: {
    title: 'Zone Survivor',
    note: 'Calculated late-game survival and safe-zone awareness.',
  },
};

const FOCUS_LABELS: Record<string, string> = {
  aggressive_push: 'Push mid-game fights earlier to build kill momentum.',
  aim_precision: 'Use ADS zoom on mid-to-long engagements to lift headshot accuracy.',
  healing_timing: 'Trigger Litti Medkits and Sattu Sharbat proactively between fights.',
  zone_rotation: 'Rotate toward the safe circle earlier to avoid Blue Zone chip damage.',
};

export function PostMatchModal({
  telemetry,
  evaluation,
  evaluating,
  evalError,
  onRetryEval,
  onPlayAgain,
  onBackToLobby,
}: PostMatchModalProps) {
  const accuracy =
    telemetry.shotsFired > 0
      ? Math.round((telemetry.shotsHit / telemetry.shotsFired) * 100)
      : 0;

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-[#0B0E12]/88 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-xl bg-[#11151B] border border-white/15 p-6 space-y-6">
        {/* Outcome Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="text-xs font-medium text-amber-400">
              {telemetry.wonMatch
                ? 'WINNER WINNER · LITTI CHOKHA DINNER!'
                : 'MATCH COMPLETE · PATNA GAON DEBRIEF'}
            </div>
            <h2 className="font-display text-3xl font-bold text-white mt-1">
              {telemetry.wonMatch
                ? '#1 Sher-e-Patna Victory'
                : `Rank #${telemetry.placement} of ${telemetry.totalSurvivors}`}
            </h2>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={onBackToLobby}
              className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-neutral-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              Lobby
            </button>
            <button
              onClick={onPlayAgain}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0E12] font-display font-bold text-xs tracking-wide flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Drop Again
            </button>
          </div>
        </div>

        {/* Match Telemetry Row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-3 rounded-lg bg-white/[0.03] border border-white/10">
            <div className="text-[11px] text-neutral-400">Eliminations</div>
            <div className="font-mono-tabular text-xl font-bold text-amber-400 mt-0.5">
              {telemetry.kills}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-white/[0.03] border border-white/10">
            <div className="text-[11px] text-neutral-400">Damage Dealt</div>
            <div className="font-mono-tabular text-xl font-bold text-white mt-0.5">
              {telemetry.damageDealt}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-white/[0.03] border border-white/10">
            <div className="text-[11px] text-neutral-400">Accuracy</div>
            <div className="font-mono-tabular text-xl font-bold text-white mt-0.5">
              {accuracy}%
            </div>
          </div>
          <div className="p-3 rounded-lg bg-white/[0.03] border border-white/10">
            <div className="text-[11px] text-neutral-400">Survival</div>
            <div className="font-mono-tabular text-xl font-bold text-white mt-0.5">
              {telemetry.survivalSeconds}s
            </div>
          </div>
          <div className="p-3 rounded-lg bg-white/[0.03] border border-white/10">
            <div className="text-[11px] text-neutral-400">Headshots</div>
            <div className="font-mono-tabular text-xl font-bold text-cyan-400 mt-0.5">
              {telemetry.headshots}
            </div>
          </div>
        </div>

        {/* Calibrated Tactical Evaluation */}
        <div className="rounded-lg bg-white/[0.03] border border-white/10 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-400" />
              <h3 className="font-display text-sm font-bold text-white">
                Calibrated Combat Evaluation
              </h3>
            </div>
            {evaluation && (
              <span className="text-xs text-neutral-400 font-mono-tabular">
                Discipline {evaluation.combatDiscipline.score.toFixed(2)} / 4.00
              </span>
            )}
          </div>

          {evaluating && (
            <div className="py-6 text-center text-xs text-neutral-400">
              Scoring match telemetry across tactical rubrics...
            </div>
          )}

          {evalError && !evaluating && (
            <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/35 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-red-200">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-red-300">Tactical Evaluation Unavailable</div>
                  <div className="mt-0.5 text-red-200/80">{evalError}</div>
                </div>
              </div>
              <button
                onClick={onRetryEval}
                className="px-3 py-1.5 rounded bg-red-500/20 hover:bg-red-500/30 text-xs font-medium text-red-200 shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {evaluation && !evaluating && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                {/* Playstyle Classification */}
                <div className="p-3.5 rounded-lg bg-[#0D1014] border border-white/10">
                  <div className="text-[11px] text-neutral-400">Combat Archetype</div>
                  <div className="font-display text-base font-bold text-amber-400 mt-0.5">
                    {ARCHETYPE_LABELS[evaluation.playstyle.choice]?.title ??
                      evaluation.playstyle.choice}
                  </div>
                  <p className="text-xs text-neutral-300 mt-1">
                    {ARCHETYPE_LABELS[evaluation.playstyle.choice]?.note}
                  </p>
                  <div className="text-[11px] text-neutral-400 font-mono-tabular mt-2">
                    Confidence: {Math.round(evaluation.playstyle.confidence * 100)}%
                  </div>
                </div>

                {/* Sher-e-Patna Commendation Gate */}
                <div className="p-3.5 rounded-lg bg-[#0D1014] border border-white/10">
                  <div className="text-[11px] text-neutral-400">Sher-e-Patna Commendation</div>
                  <div
                    className={`font-display text-base font-bold mt-0.5 flex items-center gap-1.5 ${
                      evaluation.mvpCommendation.awarded ? 'text-emerald-400' : 'text-neutral-200'
                    }`}
                  >
                    <Award className="w-4 h-4 shrink-0" />
                    {evaluation.mvpCommendation.awarded ? 'Awarded' : 'Not Yet Earned'}
                  </div>
                  <p className="text-xs text-neutral-300 mt-1">
                    {evaluation.mvpCommendation.awarded
                      ? 'Elite survival and elimination efficiency verified.'
                      : 'Reach #1 victory or 5+ kills with sharp accuracy to unlock.'}
                  </p>
                  <div className="text-[11px] text-neutral-400 font-mono-tabular mt-2">
                    Score Probability: {Math.round(evaluation.mvpCommendation.probability * 100)}%
                  </div>
                </div>
              </div>

              {/* Combat Discipline Rubric Bar */}
              <div className="p-3.5 rounded-lg bg-[#0D1014] border border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-300 font-medium">
                    Combat Discipline Rubric
                  </span>
                  <span className="font-mono-tabular font-semibold text-white">
                    {Math.round(evaluation.combatDiscipline.normalized * 100)}%
                  </span>
                </div>
                <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400"
                    style={{
                      width: `${Math.round(evaluation.combatDiscipline.normalized * 100)}%`,
                    }}
                  />
                </div>
                <p className="text-xs text-neutral-400">
                  {evaluation.combatDiscipline.topLevelLabel}
                </p>
              </div>

              {/* Priority Tactical Focus */}
              <div className="flex items-start gap-2.5 text-xs text-neutral-200 pt-1">
                <Target className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-white">Next Match Focus: </span>
                  {FOCUS_LABELS[evaluation.tacticalFocus.choice] ??
                    evaluation.tacticalFocus.choice}
                  <span className="text-neutral-400 font-mono-tabular ml-2">
                    ({Math.round(evaluation.tacticalFocus.confidence * 100)}% conf.)
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

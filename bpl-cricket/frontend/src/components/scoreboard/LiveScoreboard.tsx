import React from 'react';
import { Link } from 'react-router-dom';
import { Eye, Radio, Target, Users, ArrowRight } from 'lucide-react';
import { TeamCrest } from '../common/TeamCrest';
import { getBallChipStyle, getStatusLabel } from '../../utils/format';
import type { MatchSummary } from '../../types';

interface LiveScoreboardProps {
  match: MatchSummary;
  compact?: boolean;
}

export const LiveScoreboard: React.FC<LiveScoreboardProps> = ({ match, compact = false }) => {
  const inn = match.currentInnings || match.innings?.[match.innings.length - 1];
  const prevInn = match.innings?.length > 1 ? match.innings[0] : null;
  const isLive = match.status === 'LIVE' || match.status === 'INNINGS_BREAK';

  const batTeam = inn
    ? inn.battingTeamId === match.homeTeamId
      ? { name: match.homeTeamName, short: match.homeTeamShortName, c1: match.homePrimaryColor, c2: match.homeSecondaryColor }
      : { name: match.awayTeamName, short: match.awayTeamShortName, c1: match.awayPrimaryColor, c2: match.awaySecondaryColor }
    : { name: match.homeTeamName, short: match.homeTeamShortName, c1: match.homePrimaryColor, c2: match.homeSecondaryColor };

  const bowlTeam = inn
    ? inn.bowlingTeamId === match.homeTeamId
      ? { name: match.homeTeamName, short: match.homeTeamShortName, c1: match.homePrimaryColor, c2: match.homeSecondaryColor }
      : { name: match.awayTeamName, short: match.awayTeamShortName, c1: match.awayPrimaryColor, c2: match.awaySecondaryColor }
    : { name: match.awayTeamName, short: match.awayTeamShortName, c1: match.awayPrimaryColor, c2: match.awaySecondaryColor };

  const strikerStats = inn?.battingCard?.find((b) => b.playerId === inn.strikerId);
  const nonStrikerStats = inn?.battingCard?.find((b) => b.playerId === inn.nonStrikerId);
  const bowlerStats = inn?.bowlingCard?.find((b) => b.playerId === inn.currentBowlerId);

  return (
    <div className="bpl-panel-gold rounded-3xl overflow-hidden shadow-2xl">
      {/* Top Broadcast Bar */}
      <div className="px-5 py-3 bg-[#050914]/80 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {isLive ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E53935] text-white text-[10px] font-bold tracking-widest uppercase shadow-live">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> {getStatusLabel(match.status)}
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-[#D8AC45]/20 border border-[#D8AC45]/50 text-[#F2D078] text-[10px] font-bold tracking-widest uppercase">
              {getStatusLabel(match.status)}
            </span>
          )}
          <span className="text-xs text-slate-300 font-medium">
            Match {match.matchNumber} • {match.stage} • {match.venueName || 'BPL Arena'}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
            <Radio className="w-3.5 h-3.5" /> Real-time
          </span>
          {typeof match.viewerCount === 'number' && (
            <span className="inline-flex items-center gap-1">
              <Eye className="w-3.5 h-3.5 text-[#D8AC45]" /> {match.viewerCount} watching
            </span>
          )}
        </div>
      </div>

      {/* Main Score Band */}
      <div className="p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Batting Team Primary Score */}
          <div className="flex items-center gap-4 sm:gap-5">
            <TeamCrest shortName={batTeam.short} primaryColor={batTeam.c1} secondaryColor={batTeam.c2} size="lg" />
            <div>
              <div className="text-xs uppercase tracking-widest text-slate-400 font-semibold flex items-center gap-2">
                {batTeam.name} <span className="text-[#D8AC45]">BATTING</span>
              </div>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="font-display text-5xl sm:text-6xl font-bold tabular-nums tracking-tight text-white leading-none">
                  {inn ? `${inn.totalRuns}/${inn.totalWickets}` : '0/0'}
                </span>
                <span className="font-display text-2xl sm:text-3xl font-semibold tabular-nums text-[#F2D078]">
                  ({inn?.overs || '0.0'} / {match.oversLimit})
                </span>
              </div>
              {prevInn && (
                <p className="text-xs text-slate-300 mt-1.5">
                  {bowlTeam.short} 1st Innings:{' '}
                  <strong className="text-white tabular-nums">
                    {prevInn.totalRuns}/{prevInn.totalWickets} ({prevInn.overs} ov)
                  </strong>
                </p>
              )}
            </div>
          </div>

          {/* Rates / Target Box */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 lg:min-w-[400px]">
            <div className="rounded-xl bg-[#050914]/70 border border-white/10 p-3 text-center">
              <div className="text-[10px] uppercase tracking-widest text-slate-400">CRR</div>
              <div className="font-display text-2xl font-bold text-white tabular-nums mt-0.5">
                {inn?.currentRunRate?.toFixed(2) ?? '0.00'}
              </div>
            </div>
            <div className="rounded-xl bg-[#050914]/70 border border-white/10 p-3 text-center">
              <div className="text-[10px] uppercase tracking-widest text-slate-400">RRR</div>
              <div className="font-display text-2xl font-bold text-[#9A72F0] tabular-nums mt-0.5">
                {inn?.requiredRunRate ? inn.requiredRunRate.toFixed(2) : '—'}
              </div>
            </div>
            <div className="rounded-xl bg-[#050914]/70 border border-white/10 p-3 text-center">
              <div className="text-[10px] uppercase tracking-widest text-slate-400">Target</div>
              <div className="font-display text-2xl font-bold text-[#F2D078] tabular-nums mt-0.5">
                {inn?.target ?? '—'}
              </div>
            </div>
            <div className="rounded-xl bg-[#050914]/70 border border-white/10 p-3 text-center">
              <div className="text-[10px] uppercase tracking-widest text-slate-400">Need</div>
              <div className="font-display text-2xl font-bold text-emerald-400 tabular-nums mt-0.5">
                {inn?.target && inn.runsRequired !== null && inn.runsRequired !== undefined
                  ? `${inn.runsRequired}`
                  : '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Chase Equation / Result Banner */}
        {(match.resultSummary || (inn?.target && inn.runsRequired !== null && inn.ballsRemaining !== null)) && (
          <div className="mt-5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7547D8]/25 via-[#071426]/60 to-[#D8AC45]/20 border border-[#D8AC45]/30 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F2D078]">
              <Target className="w-4 h-4 shrink-0" />
              {match.resultSummary ? (
                <span>{match.resultSummary}</span>
              ) : (
                <span>
                  {batTeam.name} need <strong className="text-white tabular-nums">{inn?.runsRequired}</strong> runs in{' '}
                  <strong className="text-white tabular-nums">{inn?.ballsRemaining}</strong> balls to win
                </span>
              )}
            </div>
            {inn?.activePartnership && (
              <div className="text-xs text-slate-300 inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#9A72F0]" />
                Partnership:{' '}
                <strong className="text-white tabular-nums">
                  {inn.activePartnership.runs} ({inn.activePartnership.balls})
                </strong>
              </div>
            )}
          </div>
        )}

        {/* Current Batters, Bowler & Last 6 Balls */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-[#050914]/65 border border-white/10 p-4">
            <div className="text-[10px] uppercase tracking-widest text-[#D8AC45] font-bold mb-2.5">At The Crease</div>
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white truncate">
                  {strikerStats?.playerName || inn?.strikerName || '—'} <span className="text-[#D8AC45]">*</span>
                </span>
                <span className="tabular-nums font-bold text-white">
                  {strikerStats ? `${strikerStats.runs} (${strikerStats.balls})` : '0 (0)'}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span className="truncate">{nonStrikerStats?.playerName || inn?.nonStrikerName || '—'}</span>
                <span className="tabular-nums">
                  {nonStrikerStats ? `${nonStrikerStats.runs} (${nonStrikerStats.balls})` : '0 (0)'}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#050914]/65 border border-white/10 p-4">
            <div className="text-[10px] uppercase tracking-widest text-[#9A72F0] font-bold mb-2.5">Current Bowler</div>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-white truncate">
                {bowlerStats?.playerName || inn?.currentBowlerName || '—'}
              </span>
              <span className="tabular-nums font-bold text-[#F2D078]">
                {bowlerStats ? `${bowlerStats.wickets}/${bowlerStats.runs} (${bowlerStats.overs})` : '0/0 (0.0)'}
              </span>
            </div>
            {bowlerStats && (
              <div className="mt-2 flex items-center gap-4 text-[11px] text-slate-400">
                <span>Econ: <strong className="text-slate-200 tabular-nums">{bowlerStats.economy.toFixed(2)}</strong></span>
                <span>Dots: <strong className="text-slate-200 tabular-nums">{bowlerStats.dots}</strong></span>
                <span>Maidens: <strong className="text-slate-200 tabular-nums">{bowlerStats.maidens}</strong></span>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[#050914]/65 border border-white/10 p-4">
            <div className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-2.5">Last Six Balls</div>
            <div className="flex items-center flex-wrap gap-2">
              {inn?.lastSixBalls && inn.lastSixBalls.length > 0 ? (
                inn.lastSixBalls.map((tok, i) => (
                  <span
                    key={`${tok}-${i}`}
                    className={`min-w-[34px] h-8 px-2 rounded-full border inline-flex items-center justify-center text-xs font-bold tabular-nums ${getBallChipStyle(tok)}`}
                  >
                    {tok}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500">Waiting for next delivery…</span>
              )}
            </div>
          </div>
        </div>

        {compact && (
          <div className="mt-5 flex justify-end">
            <Link
              to={`/matches/${match.id}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D8AC45] to-[#F2D078] text-[#050914] font-bold text-sm hover:brightness-110 transition shadow-gold"
            >
              Open Live Match Centre <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

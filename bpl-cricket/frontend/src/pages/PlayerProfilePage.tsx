import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Award, Flame, Zap } from 'lucide-react';
import { api } from '../services/api';
import { TeamCrest } from '../components/common/TeamCrest';
import { LoadingSkeleton, ErrorState } from '../components/common/StatusViews';
import type { Player } from '../types';

interface RecentBat {
  matchId: string;
  matchTitle: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  dismissalText: string;
}

interface RecentBowl {
  matchId: string;
  matchTitle: string;
  overs: string;
  runs: number;
  wickets: number;
  economy: number;
}

export const PlayerProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();

  const { data: player, isLoading, isError, refetch } = useQuery({
    queryKey: ['player', id],
    enabled: Boolean(id),
    queryFn: async () =>
      (await api.get(`/players/${id}`)).data.player as Player & {
        recentBatting: RecentBat[];
        recentBowling: RecentBowl[];
      },
  });

  if (isLoading) return <div className="max-w-7xl mx-auto px-4 py-10"><LoadingSkeleton count={3} /></div>;
  if (isError || !player) return <div className="max-w-7xl mx-auto px-4 py-10"><ErrorState onRetry={() => refetch()} /></div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <Link to="/players" className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-[#F2D078]">
        <ArrowLeft className="w-4 h-4" /> All Players
      </Link>

      {/* Hero Card */}
      <div className="bpl-panel-gold rounded-3xl p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <TeamCrest shortName={player.teamShortName || 'BPL'} primaryColor={player.primaryColor} secondaryColor={player.secondaryColor} size="xl" />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-widest text-[#D8AC45]">{player.teamName}</span>
              <span className="text-xs text-slate-400">• {player.role.replace('_', ' ')}</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase text-white mt-0.5">
              {player.name} <span className="text-[#D8AC45]/60">#{player.jerseyNumber ?? '—'}</span>
            </h1>
            <div className="flex flex-wrap gap-4 text-xs text-slate-300 mt-2">
              <span>Batting: <strong className="text-white">{player.battingStyle || '—'}</strong></span>
              <span>Bowling: <strong className="text-white">{player.bowlingStyle || '—'}</strong></span>
              <span>Nationality: <strong className="text-white">{player.nationality}</strong></span>
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-widest text-slate-400">Matches</div>
          <div className="font-display text-5xl font-bold text-[#F2D078] tabular-nums">{player.stats.matches}</div>
        </div>
      </div>

      {player.biography && (
        <div className="bpl-panel rounded-2xl p-6">
          <h2 className="font-display text-xl font-bold uppercase mb-2 flex items-center gap-2">
            <Award className="w-5 h-5 text-[#D8AC45]" /> Biography
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">{player.biography}</p>
        </div>
      )}

      {/* Career Stats Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bpl-panel rounded-3xl p-6">
          <h2 className="font-display text-2xl font-bold uppercase mb-4 flex items-center gap-2 text-orange-400">
            <Flame className="w-5 h-5" /> Batting Career
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['Runs', player.stats.runs],
              ['Average', player.stats.average],
              ['Strike Rate', player.stats.strikeRate],
              ['High Score', player.stats.highestScore],
              ['50s / 100s', `${player.stats.fifties} / ${player.stats.hundreds}`],
              ['Fours', player.stats.fours],
              ['Sixes', player.stats.sixes],
              ['Balls Faced', player.stats.balls],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-xl bg-[#050914]/70 border border-white/10 p-3 text-center">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">{label}</div>
                <div className="font-display text-2xl font-bold text-white tabular-nums mt-0.5">{val}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="bpl-panel rounded-3xl p-6">
          <h2 className="font-display text-2xl font-bold uppercase mb-4 flex items-center gap-2 text-[#b495ff]">
            <Zap className="w-5 h-5" /> Bowling Career
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['Wickets', player.stats.wickets],
              ['Best Figures', player.stats.bestBowling],
              ['Economy', player.stats.economy],
              ['Average', player.stats.bowlingAverage],
              ['Overs', player.stats.overs],
              ['Runs Given', player.stats.runsConceded],
              ['Maidens', player.stats.maidens],
              ['Dot Balls', player.stats.dots],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-xl bg-[#050914]/70 border border-white/10 p-3 text-center">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">{label}</div>
                <div className="font-display text-2xl font-bold text-white tabular-nums mt-0.5">{val}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bpl-panel rounded-3xl p-6">
          <h3 className="font-display text-xl font-bold uppercase mb-3">Recent Batting</h3>
          {player.recentBatting.length === 0 ? (
            <p className="text-sm text-slate-400">No batting innings recorded yet.</p>
          ) : (
            <div className="divide-y divide-white/5 text-sm">
              {player.recentBatting.map((b, i) => (
                <Link key={`${b.matchId}-${i}`} to={`/matches/${b.matchId}`} className="py-3 flex items-center justify-between hover:text-[#F2D078]">
                  <div className="min-w-0 pr-3">
                    <div className="font-semibold truncate">{b.matchTitle}</div>
                    <div className="text-xs text-slate-400">{b.dismissalText}</div>
                  </div>
                  <div className="font-display text-xl font-bold tabular-nums shrink-0">{b.runs} ({b.balls})</div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="bpl-panel rounded-3xl p-6">
          <h3 className="font-display text-xl font-bold uppercase mb-3">Recent Bowling</h3>
          {player.recentBowling.length === 0 ? (
            <p className="text-sm text-slate-400">No bowling spells recorded yet.</p>
          ) : (
            <div className="divide-y divide-white/5 text-sm">
              {player.recentBowling.map((bw, i) => (
                <Link key={`${bw.matchId}-${i}`} to={`/matches/${bw.matchId}`} className="py-3 flex items-center justify-between hover:text-[#F2D078]">
                  <div className="min-w-0 pr-3">
                    <div className="font-semibold truncate">{bw.matchTitle}</div>
                    <div className="text-xs text-slate-400">Econ {bw.economy.toFixed(2)}</div>
                  </div>
                  <div className="font-display text-xl font-bold text-[#c7b3ff] tabular-nums shrink-0">{bw.wickets}/{bw.runs} ({bw.overs})</div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Trophy, Award, Flame, Shield } from 'lucide-react';
import { api } from '../services/api';
import { LoadingSkeleton, ErrorState } from '../components/common/StatusViews';

export const RecordsPage: React.FC = () => {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['records'],
    queryFn: async () => (await api.get('/records')).data,
  });

  if (isLoading) return <div className="max-w-7xl mx-auto px-4 py-10"><LoadingSkeleton count={3} /></div>;
  if (isError) return <div className="max-w-7xl mx-auto px-4 py-10"><ErrorState onRetry={() => refetch()} /></div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#D8AC45] mb-1">
          <Trophy className="w-4 h-4" /> Hall of Milestones
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">BPL Tournament Records</h1>
        <p className="text-slate-400 text-sm mt-1">All-time match records and season highs derived directly from official match archives.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Highest Individual Scores */}
        <div className="bpl-panel rounded-3xl p-6">
          <h2 className="font-display text-2xl font-bold uppercase mb-4 flex items-center gap-2 text-orange-400">
            <Flame className="w-5 h-5" /> Highest Scores
          </h2>
          <div className="divide-y divide-white/5">
            {(data?.highestIndividualScores || []).slice(0, 6).map((r: Record<string, unknown>, i: number) => (
              <Link key={i} to={`/matches/${r.matchId}`} className="py-3 flex items-center justify-between gap-2 hover:text-[#F2D078]">
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{String(r.playerName)}</div>
                  <div className="text-[11px] text-slate-400 truncate">{String(r.teamShortName)} • {String(r.balls)} balls • SR {String(r.strikeRate)}</div>
                </div>
                <div className="font-display text-2xl font-bold text-orange-400 tabular-nums shrink-0">
                  {String(r.runs)}{!r.isOut ? '*' : ''}
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Best Bowling Figures */}
        <div className="bpl-panel rounded-3xl p-6">
          <h2 className="font-display text-2xl font-bold uppercase mb-4 flex items-center gap-2 text-[#b495ff]">
            <Award className="w-5 h-5" /> Best Bowling Figures
          </h2>
          <div className="divide-y divide-white/5">
            {(data?.bestBowlingFigures || []).slice(0, 6).map((r: Record<string, unknown>, i: number) => (
              <Link key={i} to={`/matches/${r.matchId}`} className="py-3 flex items-center justify-between gap-2 hover:text-[#F2D078]">
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{String(r.playerName)}</div>
                  <div className="text-[11px] text-slate-400 truncate">{String(r.teamShortName)} • {String(r.overs)} ov • Econ {String(r.economy)}</div>
                </div>
                <div className="font-display text-2xl font-bold text-[#c7b3ff] tabular-nums shrink-0">
                  {String(r.wickets)}/{String(r.runs)}
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Highest Team Totals */}
        <div className="bpl-panel rounded-3xl p-6">
          <h2 className="font-display text-2xl font-bold uppercase mb-4 flex items-center gap-2 text-[#F2D078]">
            <Shield className="w-5 h-5" /> Highest Team Totals
          </h2>
          <div className="divide-y divide-white/5">
            {(data?.highestTeamTotals || []).slice(0, 6).map((r: Record<string, unknown>, i: number) => (
              <Link key={i} to={`/matches/${r.matchId}`} className="py-3 flex items-center justify-between gap-2 hover:text-[#F2D078]">
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{String(r.teamName)}</div>
                  <div className="text-[11px] text-slate-400 truncate">vs {String(r.opponentShortName)} • {String(r.overs)} ov</div>
                </div>
                <div className="font-display text-2xl font-bold text-[#F2D078] tabular-nums shrink-0">
                  {String(r.totalRuns)}/{String(r.totalWickets)}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

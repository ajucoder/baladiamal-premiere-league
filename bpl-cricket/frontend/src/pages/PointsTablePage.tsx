import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';
import { api } from '../services/api';
import { getSocket } from '../services/socket';
import { TeamCrest } from '../components/common/TeamCrest';
import { LoadingSkeleton, ErrorState } from '../components/common/StatusViews';
import type { PointsRow } from '../types';

export const PointsTablePage: React.FC = () => {
  const queryClient = useQueryClient();

  const { data: table, isLoading, isError, refetch } = useQuery({
    queryKey: ['points-table'],
    queryFn: async () => (await api.get('/points-table')).data.pointsTable as PointsRow[],
  });

  useEffect(() => {
    const socket = getSocket();
    const onUpdate = () => queryClient.invalidateQueries({ queryKey: ['points-table'] });
    socket.on('points:update', onUpdate);
    return () => {
      socket.off('points:update', onUpdate);
    };
  }, [queryClient]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#D8AC45] mb-1">
          <Trophy className="w-4 h-4" /> Official Standings
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">BPL 2027 Points Table</h1>
        <p className="text-slate-400 text-sm mt-1">
          Automatically recalculated from completed league matches using ICC Net Run Rate rules (all-out innings count as full overs quota).
        </p>
      </div>

      {isLoading && <LoadingSkeleton count={3} className="h-20" />}
      {isError && <ErrorState onRetry={() => refetch()} />}

      {!isLoading && !isError && (
        <div className="bpl-panel-gold rounded-3xl overflow-hidden">
          <div className="table-wrapper" tabIndex={0} role="region" aria-label="BPL 2027 Points Table">
            <table className="w-full text-sm">
              <thead className="bg-[#050914]/85 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-4 px-4 text-left">Pos</th>
                  <th className="py-4 px-4 text-left">Team</th>
                  <th className="py-4 px-3 text-center">M</th>
                  <th className="py-4 px-3 text-center">W</th>
                  <th className="py-4 px-3 text-center">L</th>
                  <th className="py-4 px-3 text-center">T</th>
                  <th className="py-4 px-3 text-center">NR</th>
                  <th className="py-4 px-3 text-center">NRR</th>
                  <th className="py-4 px-4 text-center text-[#F2D078]">PTS</th>
                  <th className="py-4 px-4 text-center">Form</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(table || []).map((r) => {
                  const forms = r.recentForm ? r.recentForm.split(',').filter(Boolean) : [];
                  return (
                    <tr key={r.teamId} className={`hover:bg-white/5 transition ${r.position <= 4 ? 'bg-[#D8AC45]/[0.03]' : ''}`}>
                      <td className="py-4 px-4 font-display text-lg font-bold tabular-nums">
                        <span className={r.position <= 4 ? 'text-[#F2D078]' : 'text-slate-400'}>{r.position}</span>
                      </td>
                      <td className="py-4 px-4">
                        <Link to={`/teams/${r.teamId}`} className="flex items-center gap-3 hover:text-[#F2D078]">
                          <TeamCrest shortName={r.teamShortName} primaryColor={r.primaryColor} secondaryColor={r.secondaryColor} size="sm" />
                          <span className="font-semibold whitespace-nowrap">{r.teamName}</span>
                          {r.position <= 4 && (
                            <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">Q</span>
                          )}
                        </Link>
                      </td>
                      <td className="py-4 px-3 text-center tabular-nums">{r.played}</td>
                      <td className="py-4 px-3 text-center tabular-nums text-emerald-400 font-semibold">{r.won}</td>
                      <td className="py-4 px-3 text-center tabular-nums text-rose-400">{r.lost}</td>
                      <td className="py-4 px-3 text-center tabular-nums text-slate-400">{r.tied}</td>
                      <td className="py-4 px-3 text-center tabular-nums text-slate-400">{r.noResult}</td>
                      <td className={`py-4 px-3 text-center tabular-nums font-semibold ${r.nrr >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {r.nrr > 0 ? `+${r.nrr.toFixed(3)}` : r.nrr.toFixed(3)}
                      </td>
                      <td className="py-4 px-4 text-center font-display text-2xl font-bold text-[#F2D078] tabular-nums">{r.points}</td>
                      <td className="py-4 px-4">
                        <div className="flex items-center justify-center gap-1">
                          {forms.length > 0 ? forms.map((f, idx) => (
                            <span
                              key={idx}
                              className={`w-6 h-6 rounded-full text-[10px] font-bold inline-flex items-center justify-center ${
                                f === 'W' ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/50'
                                : f === 'L' ? 'bg-rose-500/25 text-rose-300 border border-rose-500/50'
                                : 'bg-slate-600/30 text-slate-300 border border-slate-500/40'
                              }`}
                            >
                              {f}
                            </span>
                          )) : <span className="text-xs text-slate-500">—</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-6 py-3 bg-[#050914]/70 border-t border-white/10 text-xs text-slate-400 flex flex-wrap gap-4">
            <span>Win = 2 pts • Tie / NR = 1 pt • Loss = 0 pts</span>
            <span className="text-emerald-400">Q = Current Playoff Qualification Zone (Top 4)</span>
          </div>
        </div>
      )}
    </div>
  );
};

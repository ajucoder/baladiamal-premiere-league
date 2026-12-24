import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Flame, Zap } from 'lucide-react';
import { api } from '../services/api';
import { LoadingSkeleton, ErrorState } from '../components/common/StatusViews';
import type { Player } from '../types';

type StatTab = 'orangeCap' | 'purpleCap' | 'mostSixes' | 'mostFours' | 'bestAverage' | 'bestStrikeRate' | 'bestEconomy';

const TABS: Array<{ key: StatTab; label: string; colLabel: string; getter: (p: Player) => string | number }> = [
  { key: 'orangeCap', label: 'Orange Cap (Runs)', colLabel: 'Runs', getter: (p) => p.stats.runs },
  { key: 'purpleCap', label: 'Purple Cap (Wkts)', colLabel: 'Wkts', getter: (p) => p.stats.wickets },
  { key: 'mostSixes', label: 'Most Sixes', colLabel: '6s', getter: (p) => p.stats.sixes },
  { key: 'mostFours', label: 'Most Fours', colLabel: '4s', getter: (p) => p.stats.fours },
  { key: 'bestAverage', label: 'Best Batting Avg', colLabel: 'Avg', getter: (p) => p.stats.average.toFixed(2) },
  { key: 'bestStrikeRate', label: 'Best Strike Rate', colLabel: 'SR', getter: (p) => p.stats.strikeRate.toFixed(1) },
  { key: 'bestEconomy', label: 'Best Economy', colLabel: 'Econ', getter: (p) => p.stats.economy.toFixed(2) },
];

export const StatsPage: React.FC = () => {
  const [active, setActive] = useState<StatTab>('orangeCap');
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['stats'],
    queryFn: async () => (await api.get('/stats')).data,
  });

  const currentTab = TABS.find((t) => t.key === active)!;
  const rows: Player[] = data?.[active] || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#D8AC45] mb-1">
          <BarChart3 className="w-4 h-4" /> Tournament Analytics
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">Statistics & Caps</h1>
        <p className="text-slate-400 text-sm mt-1">All leaderboards are aggregated dynamically from persisted scorecard records.</p>
      </div>

      {/* Cap Spotlight Cards */}
      {data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {data.orangeCap?.[0] && (
            <Link to={`/players/${data.orangeCap[0].id}`} className="rounded-3xl p-6 bg-gradient-to-br from-orange-500/25 via-[#071426] to-[#050914] border border-orange-500/40 flex items-center justify-between hover:scale-[1.01] transition">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-orange-400">
                  <Flame className="w-4 h-4" /> Orange Cap Leader
                </div>
                <div className="font-display text-3xl font-bold text-white mt-1">{data.orangeCap[0].name}</div>
                <div className="text-xs text-slate-300 mt-1">{data.orangeCap[0].teamName} • SR {data.orangeCap[0].stats.strikeRate}</div>
              </div>
              <div className="text-right">
                <div className="font-display text-5xl font-bold text-orange-400 tabular-nums">{data.orangeCap[0].stats.runs}</div>
                <div className="text-[11px] uppercase tracking-wider text-slate-300">Runs</div>
              </div>
            </Link>
          )}
          {data.purpleCap?.[0] && (
            <Link to={`/players/${data.purpleCap[0].id}`} className="rounded-3xl p-6 bg-gradient-to-br from-[#7547D8]/30 via-[#071426] to-[#050914] border border-[#9A72F0]/45 flex items-center justify-between hover:scale-[1.01] transition">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#c7b3ff]">
                  <Zap className="w-4 h-4" /> Purple Cap Leader
                </div>
                <div className="font-display text-3xl font-bold text-white mt-1">{data.purpleCap[0].name}</div>
                <div className="text-xs text-slate-300 mt-1">{data.purpleCap[0].teamName} • Econ {data.purpleCap[0].stats.economy}</div>
              </div>
              <div className="text-right">
                <div className="font-display text-5xl font-bold text-[#c7b3ff] tabular-nums">{data.purpleCap[0].stats.wickets}</div>
                <div className="text-[11px] uppercase tracking-wider text-slate-300">Wickets</div>
              </div>
            </Link>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setActive(t.key)}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
              active === t.key ? 'bg-[#D8AC45] text-[#050914] shadow-gold' : 'bpl-panel text-slate-300 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading && <LoadingSkeleton count={4} className="h-14" />}
      {isError && <ErrorState onRetry={() => refetch()} />}

      {!isLoading && !isError && (
        <div className="bpl-panel rounded-3xl overflow-hidden">
          <div className="table-wrapper" tabIndex={0} role="region" aria-label={currentTab.label}>
            <table className="w-full text-sm">
              <thead className="bg-[#050914]/80 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-3.5 px-4 text-left">Rank</th>
                  <th className="py-3.5 px-4 text-left">Player</th>
                  <th className="py-3.5 px-4 text-left">Team</th>
                  <th className="py-3.5 px-3 text-center">Mat</th>
                  <th className="py-3.5 px-3 text-center">Runs</th>
                  <th className="py-3.5 px-3 text-center">SR</th>
                  <th className="py-3.5 px-3 text-center">Wkts</th>
                  <th className="py-3.5 px-3 text-center">Econ</th>
                  <th className="py-3.5 px-4 text-right text-[#F2D078]">{currentTab.colLabel}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rows.map((p, idx) => (
                  <tr key={p.id} className="hover:bg-white/5 transition">
                    <td className="py-3.5 px-4 font-bold tabular-nums text-slate-300">{idx + 1}</td>
                    <td className="py-3.5 px-4 font-semibold whitespace-nowrap">
                      <Link to={`/players/${p.id}`} className="hover:text-[#F2D078]">{p.name}</Link>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400">{p.teamShortName}</td>
                    <td className="py-3.5 px-3 text-center tabular-nums">{p.stats.matches}</td>
                    <td className="py-3.5 px-3 text-center tabular-nums">{p.stats.runs}</td>
                    <td className="py-3.5 px-3 text-center tabular-nums">{p.stats.strikeRate}</td>
                    <td className="py-3.5 px-3 text-center tabular-nums">{p.stats.wickets}</td>
                    <td className="py-3.5 px-3 text-center tabular-nums">{p.stats.economy}</td>
                    <td className="py-3.5 px-4 text-right font-display text-2xl font-bold text-[#F2D078] tabular-nums">
                      {currentTab.getter(p)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

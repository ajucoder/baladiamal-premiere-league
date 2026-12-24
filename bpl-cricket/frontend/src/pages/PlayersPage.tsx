import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, Users } from 'lucide-react';
import { api } from '../services/api';
import { TeamCrest } from '../components/common/TeamCrest';
import { LoadingSkeleton, ErrorState, EmptyState } from '../components/common/StatusViews';
import type { Player, Team } from '../types';

export const PlayersPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('ALL');
  const [teamId, setTeamId] = useState('ALL');

  const { data: teams } = useQuery({
    queryKey: ['teams'],
    queryFn: async () => (await api.get('/teams')).data.teams as Team[],
  });

  const { data: players, isLoading, isError, refetch } = useQuery({
    queryKey: ['players', search, role, teamId],
    queryFn: async () =>
      (await api.get('/players', { params: { q: search || undefined, role, teamId } })).data.players as Player[],
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#D8AC45] mb-1">
          <Users className="w-4 h-4" /> Player Directory
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">BPL Players</h1>
        <p className="text-slate-400 text-sm mt-1">Explore live statistics automatically calculated from official match scorecards.</p>
      </div>

      {/* Filters */}
      <div className="bpl-panel rounded-2xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search player or team..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-[#050914] border border-white/10 text-sm text-white focus:border-[#D8AC45] focus:outline-none"
          />
        </div>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-[#050914] border border-white/10 text-sm text-white focus:border-[#D8AC45] focus:outline-none"
        >
          <option value="ALL">All Roles</option>
          <option value="BATTER">Batters</option>
          <option value="BOWLER">Bowlers</option>
          <option value="ALL_ROUNDER">All-Rounders</option>
          <option value="WICKET_KEEPER">Wicket-Keepers</option>
        </select>
        <select
          value={teamId}
          onChange={(e) => setTeamId(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-[#050914] border border-white/10 text-sm text-white focus:border-[#D8AC45] focus:outline-none"
        >
          <option value="ALL">All Teams</option>
          {(teams || []).map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </div>

      {isLoading && <LoadingSkeleton count={4} className="h-24" />}
      {isError && <ErrorState onRetry={() => refetch()} />}
      {!isLoading && !isError && (!players || players.length === 0) && (
        <EmptyState title="No players found" description="Try adjusting your search or role filters." />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {(players || []).map((p) => (
          <Link key={p.id} to={`/players/${p.id}`} className="group bpl-panel rounded-2xl p-5 hover:border-[#D8AC45]/50 transition">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <TeamCrest shortName={p.teamShortName || 'BPL'} primaryColor={p.primaryColor} secondaryColor={p.secondaryColor} size="md" />
                <div className="min-w-0">
                  <div className="font-display text-xl font-bold text-white group-hover:text-[#F2D078] transition truncate">{p.name}</div>
                  <div className="text-xs text-slate-400">{p.teamName} • {p.role.replace('_', ' ')}</div>
                </div>
              </div>
              <span className="font-display text-2xl font-bold text-white/20">#{p.jerseyNumber ?? '—'}</span>
            </div>
            <div className="mt-4 pt-3 border-t border-white/10 grid grid-cols-4 gap-2 text-center text-xs">
              <div><div className="text-slate-400">Mat</div><div className="font-bold tabular-nums">{p.stats.matches}</div></div>
              <div><div className="text-slate-400">Runs</div><div className="font-bold text-[#F2D078] tabular-nums">{p.stats.runs}</div></div>
              <div><div className="text-slate-400">SR</div><div className="font-bold tabular-nums">{p.stats.strikeRate}</div></div>
              <div><div className="text-slate-400">Wkts</div><div className="font-bold text-[#b495ff] tabular-nums">{p.stats.wickets}</div></div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

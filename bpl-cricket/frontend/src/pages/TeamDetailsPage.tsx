import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Users, Calendar } from 'lucide-react';
import { api } from '../services/api';
import { TeamCrest } from '../components/common/TeamCrest';
import { MatchCard } from '../components/cards/MatchCard';
import { LoadingSkeleton, ErrorState } from '../components/common/StatusViews';
import type { MatchSummary, Player, Team } from '../types';

export const TeamDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();

  const { data: team, isLoading, isError, refetch } = useQuery({
    queryKey: ['team', id],
    enabled: Boolean(id),
    queryFn: async () =>
      (await api.get(`/teams/${id}`)).data.team as Team & { squad: Player[]; matches: MatchSummary[] },
  });

  if (isLoading) return <div className="max-w-7xl mx-auto px-4 py-10"><LoadingSkeleton count={3} /></div>;
  if (isError || !team) return <div className="max-w-7xl mx-auto px-4 py-10"><ErrorState onRetry={() => refetch()} /></div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <Link to="/teams" className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-[#F2D078]">
        <ArrowLeft className="w-4 h-4" /> All Teams
      </Link>

      {/* Banner */}
      <div
        className="rounded-3xl p-7 sm:p-10 border relative overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${team.primaryColor} 0%, #050914 95%)`,
          borderColor: `${team.secondaryColor}88`,
        }}
      >
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <TeamCrest shortName={team.shortName} primaryColor={team.primaryColor} secondaryColor={team.secondaryColor} size="xl" />
            <div>
              <span className="text-xs uppercase tracking-[0.22em] text-[#F2D078] font-bold">{team.homeCity}</span>
              <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase text-white mt-0.5">{team.name}</h1>
              <p className="text-slate-300 text-sm max-w-xl mt-2">{team.description}</p>
              <div className="flex flex-wrap gap-4 mt-3 text-xs text-slate-300">
                <span>Captain: <strong className="text-white">{team.captainName}</strong></span>
                <span>Vice-Capt: <strong className="text-white">{team.viceCaptainName}</strong></span>
                <span>Head Coach: <strong className="text-white">{team.coachName}</strong></span>
              </div>
            </div>
          </div>

          {team.standing && (
            <div className="grid grid-cols-3 gap-3 bg-black/40 p-4 rounded-2xl border border-white/10 min-w-[240px] text-center">
              <div>
                <div className="text-[10px] uppercase text-slate-400">Rank</div>
                <div className="font-display text-2xl font-bold text-[#F2D078]">#{team.standing.position}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-400">Points</div>
                <div className="font-display text-2xl font-bold text-white">{team.standing.points}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-400">NRR</div>
                <div className="font-display text-2xl font-bold text-emerald-400">
                  {team.standing.nrr > 0 ? `+${team.standing.nrr.toFixed(2)}` : team.standing.nrr.toFixed(2)}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Squad */}
      <section>
        <h2 className="font-display text-3xl font-bold uppercase mb-5 flex items-center gap-2">
          <Users className="w-6 h-6 text-[#D8AC45]" /> Squad ({team.squad.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {team.squad.map((p) => (
            <Link key={p.id} to={`/players/${p.id}`} className="bpl-panel rounded-2xl p-4 hover:border-[#D8AC45]/50 transition flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-white">
                  {p.name}
                  {p.isCaptain && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[#D8AC45]/20 text-[#F2D078] font-bold">C</span>}
                  {p.isWicketKpr && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[#7547D8]/25 text-[#c7b3ff] font-bold">WK</span>}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">{p.role.replace('_', ' ')} • #{p.jerseyNumber ?? '—'}</div>
                <div className="text-[11px] text-slate-300 mt-2 tabular-nums">
                  {p.stats.runs} runs • {p.stats.wickets} wkts
                </div>
              </div>
              <div className="font-display text-3xl font-bold text-white/15">#{p.jerseyNumber ?? '0'}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* Matches */}
      <section>
        <h2 className="font-display text-3xl font-bold uppercase mb-5 flex items-center gap-2">
          <Calendar className="w-6 h-6 text-[#9A72F0]" /> Team Fixtures & Results
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {team.matches.map((m) => <MatchCard key={m.id} match={m} />)}
        </div>
      </section>
    </div>
  );
};

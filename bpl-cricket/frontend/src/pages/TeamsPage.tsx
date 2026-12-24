import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Shield, Users, Trophy, ChevronRight } from 'lucide-react';
import { api } from '../services/api';
import { TeamCrest } from '../components/common/TeamCrest';
import { LoadingSkeleton, ErrorState } from '../components/common/StatusViews';
import type { Team } from '../types';

export const TeamsPage: React.FC = () => {
  const { data: teams, isLoading, isError, refetch } = useQuery({
    queryKey: ['teams'],
    queryFn: async () => (await api.get('/teams')).data.teams as Team[],
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#D8AC45] mb-1">
          <Shield className="w-4 h-4" /> BPL 2027 Franchises
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">Teams</h1>
        <p className="text-slate-400 text-sm mt-1">Six powerhouse franchises battling for the Baladiamal Premiere League crown.</p>
      </div>

      {isLoading && <LoadingSkeleton count={3} className="h-44" />}
      {isError && <ErrorState onRetry={() => refetch()} />}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {(teams || []).map((t) => (
          <Link
            key={t.id}
            to={`/teams/${t.id}`}
            className="group bpl-panel rounded-3xl overflow-hidden hover:border-[#D8AC45]/50 hover:-translate-y-1 transition-all flex flex-col"
          >
            <div
              className="h-28 p-5 flex items-end justify-between relative"
              style={{
                background: `linear-gradient(135deg, ${t.primaryColor} 0%, #050914 95%)`,
                borderBottom: `2px solid ${t.secondaryColor}88`,
              }}
            >
              <TeamCrest shortName={t.shortName} primaryColor={t.primaryColor} secondaryColor={t.secondaryColor} size="xl" />
              {t.standing && (
                <span className="px-3 py-1 rounded-full bg-black/50 border border-[#D8AC45]/40 text-[#F2D078] text-xs font-bold">
                  Rank #{t.standing.position}
                </span>
              )}
            </div>
            <div className="p-6 flex-1 flex flex-col">
              <h2 className="font-display text-2xl font-bold text-white group-hover:text-[#F2D078] transition">{t.name}</h2>
              <p className="text-xs text-slate-400 mt-1 line-clamp-2 flex-1">{t.description}</p>
              <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-3 gap-2 text-center text-xs">
                <div>
                  <div className="text-slate-400">Matches</div>
                  <div className="font-bold text-white tabular-nums">{t.standing?.played ?? 0}</div>
                </div>
                <div>
                  <div className="text-slate-400">Points</div>
                  <div className="font-bold text-[#F2D078] tabular-nums">{t.standing?.points ?? 0}</div>
                </div>
                <div>
                  <div className="text-slate-400">Squad</div>
                  <div className="font-bold text-white tabular-nums inline-flex items-center gap-1">
                    <Users className="w-3 h-3 text-[#9A72F0]" /> {t.squadCount ?? 0}
                  </div>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs">
                <span className="text-slate-400 inline-flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-[#D8AC45]" /> Capt: <strong className="text-white">{t.captainName}</strong>
                </span>
                <span className="text-[#D8AC45] font-semibold inline-flex items-center gap-0.5">
                  Profile <ChevronRight className="w-4 h-4" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

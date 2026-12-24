import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar } from 'lucide-react';
import { api } from '../services/api';
import { MatchCard } from '../components/cards/MatchCard';
import { LoadingSkeleton, ErrorState, EmptyState } from '../components/common/StatusViews';
import type { MatchSummary } from '../types';

interface MatchesPageProps {
  defaultFilter?: 'ALL' | 'LIVE' | 'UPCOMING' | 'COMPLETED';
  title?: string;
  subtitle?: string;
}

export const MatchesPage: React.FC<MatchesPageProps> = ({
  defaultFilter = 'ALL',
  title = 'BPL 2027 Match Centre',
  subtitle = 'Complete schedule, live fixtures, and official results across the season.',
}) => {
  const [filter, setFilter] = useState<'ALL' | 'LIVE' | 'UPCOMING' | 'COMPLETED'>(defaultFilter);

  const { data: matches, isLoading, isError, refetch } = useQuery({
    queryKey: ['matches-all'],
    queryFn: async () => (await api.get('/matches')).data.matches as MatchSummary[],
  });

  const filtered = (matches || []).filter((m) => {
    if (filter === 'ALL') return true;
    if (filter === 'LIVE') return m.status === 'LIVE' || m.status === 'INNINGS_BREAK';
    if (filter === 'UPCOMING') return m.status === 'UPCOMING' || m.status === 'TOSS';
    return m.status === 'COMPLETED' || m.status === 'ABANDONED' || m.status === 'NO_RESULT';
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#D8AC45] mb-1">
            <Calendar className="w-4 h-4" /> BPL 2027 Schedule
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">{title}</h1>
          <p className="text-slate-400 text-sm mt-1">{subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['ALL', 'LIVE', 'UPCOMING', 'COMPLETED'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
                filter === tab
                  ? 'bg-[#D8AC45] text-[#050914] shadow-gold'
                  : 'bpl-panel text-slate-300 hover:text-white'
              }`}
            >
              {tab === 'COMPLETED' ? 'Results' : tab}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <LoadingSkeleton count={4} className="h-36" />}
      {isError && <ErrorState onRetry={() => refetch()} />}
      {!isLoading && !isError && filtered.length === 0 && (
        <EmptyState title="No matches found" description="No fixtures match the selected filter right now." />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((m) => (
          <MatchCard key={m.id} match={m} />
        ))}
      </div>
    </div>
  );
};

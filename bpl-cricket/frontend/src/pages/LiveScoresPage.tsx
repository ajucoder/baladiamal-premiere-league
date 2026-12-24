import React, { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Radio, Globe, Info } from 'lucide-react';
import { api } from '../services/api';
import { getSocket } from '../services/socket';
import { LiveScoreboard } from '../components/scoreboard/LiveScoreboard';
import { MatchCard } from '../components/cards/MatchCard';
import { LoadingSkeleton, ErrorState, EmptyState } from '../components/common/StatusViews';
import type { MatchSummary } from '../types';

export const LiveScoresPage: React.FC = () => {
  const queryClient = useQueryClient();

  const { data: matchesData, isLoading, isError, refetch } = useQuery({
    queryKey: ['matches-live'],
    queryFn: async () => (await api.get('/matches')).data.matches as MatchSummary[],
  });

  const liveList = (matchesData || []).filter((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK');
  const firstLiveId = liveList[0]?.id;

  const { data: featuredDetail } = useQuery({
    queryKey: ['match-detail', firstLiveId],
    enabled: Boolean(firstLiveId),
    queryFn: async () => (await api.get(`/matches/${firstLiveId}`)).data.match as MatchSummary,
  });

  const { data: extData } = useQuery({
    queryKey: ['external-live'],
    queryFn: async () => (await api.get('/external/live')).data,
  });

  useEffect(() => {
    const socket = getSocket();
    const onUpdate = () => {
      queryClient.invalidateQueries({ queryKey: ['matches-live'] });
      if (firstLiveId) queryClient.invalidateQueries({ queryKey: ['match-detail', firstLiveId] });
    };
    socket.on('scores:update', onUpdate);
    return () => {
      socket.off('scores:update', onUpdate);
    };
  }, [queryClient, firstLiveId]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E53935]/20 border border-[#E53935]/50 text-[#ff8a80] text-xs font-bold tracking-widest uppercase mb-2">
            <span className="live-dot" /> Live Broadcast Feed
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">Live Cricket Scores</h1>
          <p className="text-slate-400 text-sm mt-1">Updates instantaneously via Socket.IO — no refresh required.</p>
        </div>
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
          <Radio className="w-4 h-4" /> Real-time Engine Connected
        </div>
      </div>

      {isLoading && <LoadingSkeleton count={2} className="h-44" />}
      {isError && <ErrorState onRetry={() => refetch()} />}

      {!isLoading && !isError && liveList.length === 0 && (
        <EmptyState
          title="No Live BPL Match Right Now"
          description="Check Upcoming Fixtures for the next scheduled kickoff, or open the Scorer Dashboard to start a live match."
        />
      )}

      {featuredDetail && <LiveScoreboard match={featuredDetail} compact />}

      {liveList.length > 1 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {liveList.map((m) => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
      )}

      {/* External Licensed Cricket API Section */}
      <div className="bpl-panel rounded-3xl p-6 border border-[#7547D8]/30">
        <div className="flex items-center gap-2 mb-3">
          <Globe className="w-5 h-5 text-[#9A72F0]" />
          <h2 className="font-display text-2xl font-bold uppercase">External Live Cricket Feed</h2>
        </div>
        {extData?.configured ? (
          extData.matches?.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {extData.matches.map((em: { externalMatchId: string; title: string; format: string; scoreSummary?: string }) => (
                <div key={em.externalMatchId} className="rounded-xl bg-[#050914]/70 border border-white/10 p-4">
                  <div className="text-[10px] uppercase tracking-widest text-[#9A72F0] font-bold">{em.format} • {extData.provider}</div>
                  <div className="font-semibold text-white mt-1">{em.title}</div>
                  {em.scoreSummary && <div className="text-xs text-[#F2D078] mt-1">{em.scoreSummary}</div>}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">Connected to {extData.provider}. No live external fixtures right now.</p>
          )
        ) : (
          <div className="flex items-start gap-3 rounded-xl bg-[#050914]/70 border border-white/10 p-4 text-sm text-slate-300">
            <Info className="w-5 h-5 text-[#D8AC45] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-white">Manual BPL Scoring Mode Active</p>
              <p className="text-xs text-slate-400 mt-1">
                {extData?.message ||
                  'No external cricket data provider credentials are configured. BPL never displays simulated data as genuine live external scores.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

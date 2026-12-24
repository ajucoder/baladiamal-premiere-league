import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MapPin, Shield, Info, Users, BarChart3, FileText, MessageSquare } from 'lucide-react';
import { api } from '../services/api';
import { getSocket } from '../services/socket';
import { LiveScoreboard } from '../components/scoreboard/LiveScoreboard';
import { TeamCrest } from '../components/common/TeamCrest';
import { LoadingSkeleton, ErrorState } from '../components/common/StatusViews';
import { ScoreEventOverlay, type ScoreEventState } from '../components/animations/ScoreEventOverlay';
import { formatMatchDate, formatMatchTime } from '../utils/format';
import type { MatchSummary } from '../types';

type TabKey = 'commentary' | 'scorecard' | 'stats' | 'xi' | 'info';

export const MatchCentrePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabKey>('commentary');
  const [selectedInnings, setSelectedInnings] = useState<number>(0);
  const [eventBanner, setEventBanner] = useState<ScoreEventState | null>(null);
  const [viewerCount, setViewerCount] = useState<number | null>(null);

  const { data: match, isLoading, isError, refetch } = useQuery({
    queryKey: ['match-detail', id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get(`/matches/${id}`)).data.match as MatchSummary,
  });

  useEffect(() => {
    if (!match?.innings?.length) return;
    setSelectedInnings(match.innings.length - 1);
  }, [match?.innings?.length]);

  useEffect(() => {
    if (!id) return;
    const socket = getSocket();
    socket.emit('join:match', id);

    const onUpdate = (updated: MatchSummary) => {
      if (updated?.id === id) {
        queryClient.setQueryData(['match-detail', id], updated);
      }
    };
    const onViewers = (data: { matchId: string; count: number }) => {
      if (data.matchId === id) setViewerCount(data.count);
    };
    const onEvent = (evt: ScoreEventState & { matchId: string }) => {
      if (evt.matchId === id && ['FOUR', 'SIX', 'WICKET', 'MATCH_COMPLETE', 'INNINGS_BREAK'].includes(evt.eventType)) {
        setEventBanner(evt);
        setTimeout(() => setEventBanner(null), 4500);
      }
    };

    socket.on('match:update', onUpdate);
    socket.on('match:viewers', onViewers);
    socket.on('match:event', onEvent);

    return () => {
      socket.emit('leave:match', id);
      socket.off('match:update', onUpdate);
      socket.off('match:viewers', onViewers);
      socket.off('match:event', onEvent);
    };
  }, [id, queryClient]);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <LoadingSkeleton count={3} className="h-48" />
      </div>
    );
  }
  if (isError || !match) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <ErrorState message="Match could not be loaded." onRetry={() => refetch()} />
      </div>
    );
  }

  const displayMatch = viewerCount !== null ? { ...match, viewerCount } : match;
  const activeInn = match.innings?.[selectedInnings] || match.currentInnings || null;

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'commentary', label: 'Live Commentary', icon: <MessageSquare className="w-4 h-4" /> },
    { key: 'scorecard', label: 'Full Scorecard', icon: <FileText className="w-4 h-4" /> },
    { key: 'stats', label: 'Match Statistics', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'xi', label: 'Playing XI', icon: <Users className="w-4 h-4" /> },
    { key: 'info', label: 'Match Info', icon: <Info className="w-4 h-4" /> },
  ];

  const homeXI = (match.playingXI || []).filter((p) => p.teamId === match.homeTeamId);
  const awayXI = (match.playingXI || []).filter((p) => p.teamId === match.awayTeamId);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <ScoreEventOverlay event={eventBanner} />

      <div className="flex items-center justify-between gap-4">
        <Link to="/matches" className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-[#F2D078] transition">
          <ArrowLeft className="w-4 h-4" /> Back to Matches
        </Link>
        {match.tossWinnerName && (
          <span className="text-xs text-amber-200/90 font-medium">
            Toss: <strong>{match.tossWinnerName}</strong> opted to <strong>{match.tossDecision}</strong>
          </span>
        )}
      </div>

      {/* Live Scoreboard */}
      <LiveScoreboard match={displayMatch} />

      {/* Tabs Bar */}
      <div className="overflow-x-auto pb-1">
        <div role="tablist" aria-label="Match centre sections" className="inline-flex gap-2 p-1.5 rounded-2xl bpl-panel min-w-full sm:min-w-0">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={activeTab === t.key}
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition ${
                activeTab === t.key
                  ? 'bg-gradient-to-r from-[#D8AC45] to-[#F2D078] text-[#050914] shadow-gold'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Innings Selector (for commentary / scorecard / stats) */}
      {['commentary', 'scorecard', 'stats'].includes(activeTab) && match.innings?.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {match.innings.map((inn, idx) => (
            <button
              key={inn.inningsNumber}
              onClick={() => setSelectedInnings(idx)}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider border transition ${
                selectedInnings === idx
                  ? 'bg-[#7547D8] border-[#9A72F0] text-white'
                  : 'bpl-panel text-slate-300 border-white/10 hover:border-white/30'
              }`}
            >
              {inn.battingTeamShortName || `Innings ${inn.inningsNumber}`}: {inn.totalRuns}/{inn.totalWickets} ({inn.overs})
            </button>
          ))}
        </div>
      )}

      {/* Tab Content */}
      {activeTab === 'commentary' && (
        <div className="bpl-panel rounded-3xl p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-2xl font-bold uppercase mb-2">Ball-by-Ball Commentary</h2>
          {activeInn?.commentary && activeInn.commentary.length > 0 ? (
            <div className="divide-y divide-white/5">
              {activeInn.commentary.map((c) => {
                const badgeClass =
                  c.eventType === 'WICKET'
                    ? 'bg-[#E53935] text-white'
                    : c.eventType === 'SIX'
                    ? 'bg-[#7547D8] text-white'
                    : c.eventType === 'FOUR'
                    ? 'bg-[#D8AC45] text-[#050914]'
                    : 'bg-white/10 text-slate-200';
                return (
                  <div key={c.id} className="py-3.5 flex items-start gap-4">
                    <span className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums min-w-[52px] text-center ${badgeClass}`}>
                      {c.overLabel}
                    </span>
                    <div className="flex-1 min-w-0">
                      {['FOUR', 'SIX', 'WICKET'].includes(c.eventType) && (
                        <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest mb-1 px-2 py-0.5 rounded bg-white/10 text-[#F2D078]">
                          {c.eventType}
                        </span>
                      )}
                      <p className="text-sm text-slate-200 leading-relaxed">{c.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-slate-400 text-sm py-8 text-center">No deliveries bowled yet in this innings. Live commentary will stream here automatically.</p>
          )}
        </div>
      )}

      {activeTab === 'scorecard' && (
        <div className="space-y-6">
          {!activeInn ? (
            <div className="bpl-panel rounded-3xl p-8 text-center text-slate-400">Match has not started yet.</div>
          ) : (
            <>
              {/* Batting Table */}
              <div className="bpl-panel rounded-3xl overflow-hidden">
                <div className="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-bold uppercase">
                    {activeInn.battingTeamName} Batting
                  </h2>
                  <span className="font-display text-xl font-bold text-[#F2D078] tabular-nums">
                    {activeInn.totalRuns}/{activeInn.totalWickets} ({activeInn.overs} ov)
                  </span>
                </div>
                <div className="table-wrapper" tabIndex={0} role="region" aria-label="Batting scorecard">
                  <table className="w-full text-sm">
                    <thead className="bg-[#050914]/70 text-[11px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="py-3 px-4 text-left">Batter</th>
                        <th className="py-3 px-4 text-left">Dismissal</th>
                        <th className="py-3 px-3 text-right">R</th>
                        <th className="py-3 px-3 text-right">B</th>
                        <th className="py-3 px-3 text-right">4s</th>
                        <th className="py-3 px-3 text-right">6s</th>
                        <th className="py-3 px-4 text-right">SR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {(activeInn.battingCard || []).map((b) => (
                        <tr key={b.playerId} className="hover:bg-white/5">
                          <td className="py-3 px-4 font-semibold whitespace-nowrap">
                            <Link to={`/players/${b.playerId}`} className="hover:text-[#F2D078]">{b.playerName}</Link>
                            {!b.isOut && <span className="text-[#D8AC45] ml-1">*</span>}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-400">{b.dismissalText}</td>
                          <td className="py-3 px-3 text-right font-bold tabular-nums text-white">{b.runs}</td>
                          <td className="py-3 px-3 text-right tabular-nums text-slate-300">{b.balls}</td>
                          <td className="py-3 px-3 text-right tabular-nums text-amber-300">{b.fours}</td>
                          <td className="py-3 px-3 text-right tabular-nums text-[#b495ff]">{b.sixes}</td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-300">{b.strikeRate.toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="px-6 py-3 bg-[#050914]/60 border-t border-white/10 text-xs text-slate-300 flex flex-wrap justify-between gap-2">
                  <span>
                    Extras: <strong className="text-white">{activeInn.extrasTotal ?? 0}</strong>{' '}
                    (wd {activeInn.extrasWides ?? 0}, nb {activeInn.extrasNoBalls ?? 0}, b {activeInn.extrasByes ?? 0}, lb {activeInn.extrasLegByes ?? 0})
                  </span>
                  <span>
                    Total: <strong className="text-[#F2D078]">{activeInn.totalRuns}/{activeInn.totalWickets}</strong> ({activeInn.overs} overs, CRR {activeInn.currentRunRate?.toFixed(2)})
                  </span>
                </div>
              </div>

              {/* Fall of Wickets */}
              {activeInn.fallOfWickets && activeInn.fallOfWickets.length > 0 && (
                <div className="bpl-panel rounded-3xl p-5 sm:p-6">
                  <h3 className="font-display text-lg font-bold uppercase text-[#E53935] mb-3">Fall of Wickets</h3>
                  <div className="flex flex-wrap gap-2">
                    {activeInn.fallOfWickets.map((f) => (
                      <div key={f.wicketNumber} className="px-3 py-2 rounded-xl bg-[#050914]/70 border border-white/10 text-xs">
                        <strong className="text-white tabular-nums">{f.wicketNumber}-{f.score}</strong>{' '}
                        <span className="text-slate-300">({f.playerName}, {f.overs} ov)</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Bowling Table */}
              <div className="bpl-panel rounded-3xl overflow-hidden">
                <div className="px-6 py-4 border-b border-white/10">
                  <h2 className="font-display text-2xl font-bold uppercase">{activeInn.bowlingTeamName} Bowling</h2>
                </div>
                <div className="table-wrapper" tabIndex={0} role="region" aria-label="Bowling scorecard">
                  <table className="w-full text-sm">
                    <thead className="bg-[#050914]/70 text-[11px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="py-3 px-4 text-left">Bowler</th>
                        <th className="py-3 px-3 text-right">O</th>
                        <th className="py-3 px-3 text-right">M</th>
                        <th className="py-3 px-3 text-right">R</th>
                        <th className="py-3 px-3 text-right">W</th>
                        <th className="py-3 px-3 text-right">WD</th>
                        <th className="py-3 px-3 text-right">NB</th>
                        <th className="py-3 px-4 text-right">Econ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {(activeInn.bowlingCard || []).map((bw) => (
                        <tr key={bw.playerId} className="hover:bg-white/5">
                          <td className="py-3 px-4 font-semibold whitespace-nowrap">
                            <Link to={`/players/${bw.playerId}`} className="hover:text-[#F2D078]">{bw.playerName}</Link>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">{bw.overs}</td>
                          <td className="py-3 px-3 text-right tabular-nums">{bw.maidens}</td>
                          <td className="py-3 px-3 text-right tabular-nums">{bw.runs}</td>
                          <td className="py-3 px-3 text-right font-bold tabular-nums text-[#F2D078]">{bw.wickets}</td>
                          <td className="py-3 px-3 text-right tabular-nums text-slate-400">{bw.wides}</td>
                          <td className="py-3 px-3 text-right tabular-nums text-slate-400">{bw.noBalls}</td>
                          <td className="py-3 px-4 text-right tabular-nums">{bw.economy.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'stats' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Partnerships */}
          <div className="bpl-panel rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase">Partnerships</h2>
            {activeInn?.partnerships && activeInn.partnerships.length > 0 ? (
              <div className="space-y-3">
                {activeInn.partnerships.map((p) => (
                  <div key={p.wicketNumber} className="rounded-xl bg-[#050914]/70 border border-white/10 p-4">
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                      <span>{p.wicketNumber} Wicket {p.isActive ? '• Current' : ''}</span>
                      <span className="font-bold text-[#F2D078] tabular-nums">{p.runs} runs ({p.balls} balls)</span>
                    </div>
                    <div className="flex items-center justify-between text-sm font-semibold">
                      <span className="truncate">{p.batterOneName} ({p.batterOneRuns})</span>
                      <span className="truncate text-right">{p.batterTwoName} ({p.batterTwoRuns})</span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-white/10 overflow-hidden flex">
                      <div
                        className="h-full bg-[#D8AC45]"
                        style={{ width: `${p.runs > 0 ? Math.min(100, (p.batterOneRuns / p.runs) * 100) : 50}%` }}
                      />
                      <div
                        className="h-full bg-[#7547D8]"
                        style={{ width: `${p.runs > 0 ? Math.min(100, (p.batterTwoRuns / p.runs) * 100) : 50}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400 text-sm">Partnership data will appear as deliveries are recorded.</p>
            )}
          </div>

          {/* Innings Comparison */}
          <div className="bpl-panel rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase">Innings Comparison</h2>
            {match.innings.map((inn) => (
              <div key={inn.inningsNumber} className="rounded-xl bg-[#050914]/70 border border-white/10 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">{inn.battingTeamName}</span>
                  <span className="font-display text-xl font-bold text-[#F2D078] tabular-nums">
                    {inn.totalRuns}/{inn.totalWickets} ({inn.overs})
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs pt-2 border-t border-white/5">
                  <div>
                    <div className="text-slate-400">Run Rate</div>
                    <div className="font-bold text-white tabular-nums">{inn.currentRunRate?.toFixed(2) ?? '0.00'}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Boundaries</div>
                    <div className="font-bold text-amber-300 tabular-nums">
                      {(inn.battingCard || []).reduce((acc, b) => acc + b.fours, 0)} fours / {(inn.battingCard || []).reduce((acc, b) => acc + b.sixes, 0)} sixes
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Extras</div>
                    <div className="font-bold text-[#b495ff] tabular-nums">{inn.extrasTotal ?? 0}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'xi' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            { name: match.homeTeamName, short: match.homeTeamShortName, c1: match.homePrimaryColor, c2: match.homeSecondaryColor, list: homeXI },
            { name: match.awayTeamName, short: match.awayTeamShortName, c1: match.awayPrimaryColor, c2: match.awaySecondaryColor, list: awayXI },
          ].map((side) => (
            <div key={side.short} className="bpl-panel rounded-3xl p-6">
              <div className="flex items-center gap-3 mb-4">
                <TeamCrest shortName={side.short} primaryColor={side.c1} secondaryColor={side.c2} size="md" />
                <h2 className="font-display text-2xl font-bold uppercase">{side.name} XI</h2>
              </div>
              {side.list.length > 0 ? (
                <ul className="divide-y divide-white/5">
                  {side.list.map((p) => (
                    <li key={p.playerId} className="py-2.5 flex items-center justify-between text-sm">
                      <Link to={`/players/${p.playerId}`} className="font-semibold hover:text-[#F2D078]">
                        {p.playerName}
                        {Boolean(p.isCaptain) && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[#D8AC45]/20 text-[#F2D078] font-bold">C</span>}
                        {Boolean(p.isKeeper) && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[#7547D8]/25 text-[#c7b3ff] font-bold">WK</span>}
                      </Link>
                      <span className="text-xs text-slate-400">{p.role.replace('_', ' ')}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-400 text-sm">Playing XI will be announced after the toss.</p>
              )}
            </div>
          ))}
        </div>
      )}

      {activeTab === 'info' && (
        <div className="bpl-panel rounded-3xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3 text-sm">
            <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#D8AC45]" /> Match Details
            </h2>
            <div className="grid grid-cols-2 gap-y-2.5 border-t border-white/10 pt-3">
              <span className="text-slate-400">Fixture</span><span className="font-semibold">{match.title}</span>
              <span className="text-slate-400">Stage</span><span className="font-semibold">{match.stage}</span>
              <span className="text-slate-400">Format</span><span className="font-semibold">{match.format} ({match.oversLimit} overs/side)</span>
              <span className="text-slate-400">Date</span><span className="font-semibold">{formatMatchDate(match.scheduledAt)}</span>
              <span className="text-slate-400">Time</span><span className="font-semibold">{formatMatchTime(match.scheduledAt)}</span>
              <span className="text-slate-400">Toss</span><span className="font-semibold">{match.tossWinnerName ? `${match.tossWinnerName} (${match.tossDecision})` : 'Pending'}</span>
              <span className="text-slate-400">Official Scorer</span><span className="font-semibold">{match.scorerName || 'BPL Panel'}</span>
            </div>
          </div>
          <div className="space-y-3 text-sm">
            <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#9A72F0]" /> Venue Information
            </h2>
            <div className="grid grid-cols-2 gap-y-2.5 border-t border-white/10 pt-3">
              <span className="text-slate-400">Stadium</span><span className="font-semibold">{match.venueName || 'TBD'}</span>
              <span className="text-slate-400">City</span><span className="font-semibold">{match.venueCity || 'Baladiamal'}</span>
              <span className="text-slate-400">Capacity</span><span className="font-semibold">{match.venueCapacity?.toLocaleString() || '—'}</span>
              <span className="text-slate-400">Pitch Report</span><span className="font-semibold">{match.venuePitchType || 'Balanced T20 surface'}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

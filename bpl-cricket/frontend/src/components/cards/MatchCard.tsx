import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Calendar, Eye, ChevronRight } from 'lucide-react';
import { TeamCrest } from '../common/TeamCrest';
import { formatMatchDate, formatMatchTime, getStatusLabel } from '../../utils/format';
import type { MatchSummary } from '../../types';

export const MatchCard: React.FC<{ match: MatchSummary }> = ({ match }) => {
  const isLive = match.status === 'LIVE' || match.status === 'INNINGS_BREAK';
  const inn1 = match.innings?.find((i) => i.inningsNumber === 1);
  const inn2 = match.innings?.find((i) => i.inningsNumber === 2);

  const scoreFor = (teamId: string) => {
    const i = [inn1, inn2].find((x) => x && x.battingTeamId === teamId);
    if (!i) return null;
    return `${i.totalRuns}/${i.totalWickets} (${i.overs})`;
  };

  const homeScore = scoreFor(match.homeTeamId);
  const awayScore = scoreFor(match.awayTeamId);

  return (
    <Link
      to={`/matches/${match.id}`}
      className={`group block rounded-2xl p-5 transition-all duration-300 hover:-translate-y-1 ${
        isLive ? 'bpl-panel-gold shadow-gold' : 'bpl-panel hover:border-[#D8AC45]/45'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          {isLive ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E53935]/20 border border-[#E53935]/50 text-[#ff8a80] text-[10px] font-bold tracking-widest uppercase">
              <span className="live-dot" /> {getStatusLabel(match.status)}
            </span>
          ) : (
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase border ${
                match.status === 'COMPLETED'
                  ? 'bg-[#D8AC45]/15 text-[#F2D078] border-[#D8AC45]/40'
                  : 'bg-[#7547D8]/15 text-[#c7b3ff] border-[#7547D8]/40'
              }`}
            >
              {getStatusLabel(match.status)}
            </span>
          )}
          <span className="text-[11px] text-slate-400 font-medium">
            Match {match.matchNumber} • {match.format}
          </span>
        </div>
        {isLive && typeof match.viewerCount === 'number' && match.viewerCount > 0 && (
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-300">
            <Eye className="w-3.5 h-3.5 text-[#D8AC45]" /> {match.viewerCount}
          </span>
        )}
      </div>

      {/* Teams & Scores */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <TeamCrest
              shortName={match.homeTeamShortName}
              primaryColor={match.homePrimaryColor}
              secondaryColor={match.homeSecondaryColor}
              size="sm"
            />
            <span className={`font-semibold text-sm truncate ${match.winnerId === match.homeTeamId ? 'text-[#F2D078]' : 'text-white'}`}>
              {match.homeTeamName}
            </span>
          </div>
          <span className="font-display text-lg font-bold tabular-nums text-white shrink-0">
            {homeScore || <span className="text-slate-500 text-sm font-sans">—</span>}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <TeamCrest
              shortName={match.awayTeamShortName}
              primaryColor={match.awayPrimaryColor}
              secondaryColor={match.awaySecondaryColor}
              size="sm"
            />
            <span className={`font-semibold text-sm truncate ${match.winnerId === match.awayTeamId ? 'text-[#F2D078]' : 'text-white'}`}>
              {match.awayTeamName}
            </span>
          </div>
          <span className="font-display text-lg font-bold tabular-nums text-white shrink-0">
            {awayScore || <span className="text-slate-500 text-sm font-sans">—</span>}
          </span>
        </div>
      </div>

      {/* Footer Info */}
      <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
        <div className="min-w-0">
          {match.resultSummary ? (
            <p className="text-xs font-semibold text-[#F2D078] truncate">{match.resultSummary}</p>
          ) : isLive && inn2 && inn2.target ? (
            <p className="text-xs font-semibold text-amber-300 truncate">
              Target {inn2.target} • Need {Math.max(0, inn2.target - inn2.totalRuns)} runs from {Math.max(0, match.oversLimit * 6 - inn2.legalBalls)} balls
            </p>
          ) : (
            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1 truncate">
                <Calendar className="w-3 h-3 text-[#D8AC45]" />
                {formatMatchDate(match.scheduledAt)} {formatMatchTime(match.scheduledAt)}
              </span>
            </div>
          )}
          {match.venueName && (
            <p className="text-[11px] text-slate-400 inline-flex items-center gap-1 mt-0.5 truncate max-w-full">
              <MapPin className="w-3 h-3 text-[#7547D8] shrink-0" /> {match.venueName}
            </p>
          )}
        </div>
        <span className="shrink-0 inline-flex items-center gap-0.5 text-xs font-semibold text-[#D8AC45] group-hover:translate-x-1 transition-transform">
          Centre <ChevronRight className="w-4 h-4" />
        </span>
      </div>
    </Link>
  );
};

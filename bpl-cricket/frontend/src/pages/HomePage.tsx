import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import {
  ArrowRight,
  Award,
  Flame,
  Newspaper,
  Play,
  Trophy,
  Zap,
  Shield,
  Calendar,
} from 'lucide-react';
import { api } from '../services/api';
import { getSocket } from '../services/socket';
import { LiveScoreboard } from '../components/scoreboard/LiveScoreboard';
import { MatchCard } from '../components/cards/MatchCard';
import { TeamCrest } from '../components/common/TeamCrest';
import { LoadingSkeleton, ErrorState } from '../components/common/StatusViews';
import { ScoreEventOverlay, type ScoreEventState } from '../components/animations/ScoreEventOverlay';
import type { MatchSummary, NewsArticle, PointsRow, Player, Sponsor, Team, MediaItem } from '../types';

export const HomePage: React.FC = () => {
  const heroRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const [liveEvent, setLiveEvent] = useState<ScoreEventState | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['home'],
    queryFn: async () => (await api.get('/home')).data,
  });

  // Real-time Socket.IO listener for homepage live scoreboard & points updates
  useEffect(() => {
    const socket = getSocket();
    const featuredId = data?.featuredLive?.id as string | undefined;
    if (featuredId) socket.emit('join:match', featuredId);

    const onScoreUpdate = () => {
      queryClient.invalidateQueries({ queryKey: ['home'] });
    };
    const onMatchEvent = (evt: ScoreEventState & { matchId: string }) => {
      if (['FOUR', 'SIX', 'WICKET', 'MATCH_COMPLETE'].includes(evt.eventType)) {
        setLiveEvent(evt);
        setTimeout(() => setLiveEvent(null), 4200);
      }
    };
    socket.on('scores:update', onScoreUpdate);
    socket.on('points:update', onScoreUpdate);
    socket.on('match:event', onMatchEvent);

    return () => {
      if (featuredId) socket.emit('leave:match', featuredId);
      socket.off('scores:update', onScoreUpdate);
      socket.off('points:update', onScoreUpdate);
      socket.off('match:event', onMatchEvent);
    };
  }, [data?.featuredLive?.id, queryClient]);

  // Subtle GSAP hero reveal respecting reduced-motion
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!heroRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero-reveal', {
        y: 26,
        opacity: 0,
        duration: 0.75,
        stagger: 0.1,
        ease: 'power3.out',
      });
    }, heroRef);
    return () => ctx.revert();
  }, []);

  const featuredLive: MatchSummary | null = data?.featuredLive ?? null;
  const upcoming: MatchSummary[] = data?.upcomingMatches ?? [];
  const results: MatchSummary[] = data?.recentResults ?? [];
  const pointsTable: PointsRow[] = data?.pointsTable ?? [];
  const teams: Team[] = data?.teams ?? [];
  const topRuns: Player[] = data?.topRunScorers ?? [];
  const topWickets: Player[] = data?.topWicketTakers ?? [];
  const news: NewsArticle[] = data?.news ?? [];
  const highlights: MediaItem[] = data?.highlights ?? [];
  const sponsors: Sponsor[] = data?.sponsors ?? [];
  const summary = data?.tournamentSummary;

  return (
    <div>
      <ScoreEventOverlay event={liveEvent} />

      {/* HERO SECTION */}
      <section ref={heroRef} className="relative min-h-[600px] lg:min-h-[670px] flex items-center overflow-hidden">
        <img
          src="/images/stadium-hero.jpg"
          alt="Baladiamal International Arena packed under floodlights"
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
        />
        <div className="absolute inset-0 bpl-hero-mesh" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center w-full">
          <div className="lg:col-span-7 space-y-6">
            <div className="hero-reveal inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#D8AC45]/15 border border-[#D8AC45]/45 text-[#F2D078] text-xs font-bold tracking-[0.2em] uppercase">
              <Trophy className="w-3.5 h-3.5" /> Official Season • BPL 2027
            </div>
            <h1 className="hero-reveal font-display text-5xl sm:text-6xl lg:text-7xl font-bold leading-[0.95] uppercase tracking-tight">
              <span className="text-white block">Baladiamal</span>
              <span className="bpl-gold-text block mt-1">Premiere League</span>
            </h1>
            <p className="hero-reveal text-sm sm:text-base font-bold tracking-[0.28em] text-[#c7b3ff] uppercase">
              The Game. The Glory. The League.
            </p>
            <p className="hero-reveal text-slate-300 max-w-xl text-sm sm:text-base leading-relaxed">
              Follow every ball live under floodlights with real-time Socket.IO scoreboards, full ICC-compliant scorecards, Orange & Purple Cap races, and official franchise coverage.
            </p>
            <div className="hero-reveal flex flex-wrap gap-3 pt-2">
              <Link
                to="/live"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#D8AC45] to-[#F2D078] text-[#050914] font-bold text-sm hover:brightness-110 transition shadow-gold"
              >
                <span className="w-2 h-2 rounded-full bg-[#E53935]" /> Watch Live Scores
              </Link>
              <Link
                to="/matches/upcoming"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/10 border border-white/20 text-white font-semibold text-sm hover:bg-white/15 backdrop-blur transition"
              >
                <Calendar className="w-4 h-4 text-[#D8AC45]" /> Fixtures & Results
              </Link>
              <Link
                to="/points-table"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#7547D8]/25 border border-[#7547D8]/50 text-[#e4d9ff] font-semibold text-sm hover:bg-[#7547D8]/35 transition"
              >
                Points Table <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Animated Trophy Visual */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8 }}
              className="relative"
            >
              <div className="absolute -inset-6 bg-gradient-to-tr from-[#7547D8]/30 via-transparent to-[#D8AC45]/35 blur-3xl rounded-full" />
              <div className="relative rounded-3xl overflow-hidden border border-[#D8AC45]/45 shadow-2xl max-w-[300px] sm:max-w-[340px] bg-[#050914]">
                <img
                  src="/images/bpl-trophy.jpg"
                  alt="BPL 2027 Golden Championship Trophy"
                  className="w-full h-auto object-cover"
                />
                <div className="p-4 bg-gradient-to-t from-[#050914] via-[#071426]/95 to-transparent -mt-16 relative z-10 text-center">
                  <div className="text-[10px] uppercase tracking-[0.22em] text-[#D8AC45] font-bold">Championship Silverware</div>
                  <div className="font-display text-xl font-bold text-white mt-0.5">The Golden Crown 2027</div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16 -mt-8 relative z-20">
        {isLoading && <LoadingSkeleton count={2} className="h-52" />}
        {isError && <ErrorState onRetry={() => refetch()} />}

        {/* LIVE SCOREBOARD */}
        {featuredLive && (
          <section aria-label="Featured live match scoreboard">
            <LiveScoreboard match={featuredLive} compact />
          </section>
        )}

        {/* TOURNAMENT STATS STRIP */}
        {summary && (
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Runs', value: summary.totalRuns.toLocaleString(), color: 'text-[#F2D078]' },
              { label: 'Total Wickets', value: summary.totalWickets, color: 'text-[#ff8a80]' },
              { label: 'Total Sixes', value: summary.totalSixes, color: 'text-[#c7b3ff]' },
              { label: 'Total Fours', value: summary.totalFours, color: 'text-emerald-400' },
              { label: 'Matches Played', value: `${summary.completedMatches}/${summary.totalMatches}`, color: 'text-white' },
              { label: 'Live Now', value: summary.liveMatches, color: 'text-[#E53935]' },
            ].map((stat) => (
              <div key={stat.label} className="bpl-panel rounded-2xl p-4 text-center">
                <div className={`font-display text-3xl font-bold tabular-nums ${stat.color}`}>{stat.value}</div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mt-1">{stat.label}</div>
              </div>
            ))}
          </section>
        )}

        {/* UPCOMING & RECENT RESULTS */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide flex items-center gap-2">
                <Calendar className="w-6 h-6 text-[#D8AC45]" /> Upcoming Matches
              </h2>
              <Link to="/matches/upcoming" className="text-xs font-bold text-[#D8AC45] hover:underline inline-flex items-center gap-1">
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid gap-4">
              {upcoming.map((m) => <MatchCard key={m.id} match={m} />)}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide flex items-center gap-2">
                <Award className="w-6 h-6 text-[#9A72F0]" /> Recent Results
              </h2>
              <Link to="/matches/results" className="text-xs font-bold text-[#D8AC45] hover:underline inline-flex items-center gap-1">
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid gap-4">
              {results.map((m) => <MatchCard key={m.id} match={m} />)}
            </div>
          </div>
        </section>

        {/* POINTS TABLE + ORANGE / PURPLE CAP */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bpl-panel rounded-3xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#D8AC45]" /> Points Table — BPL 2027
              </h2>
              <Link to="/points-table" className="text-xs font-bold text-[#D8AC45] hover:underline">Full Table</Link>
            </div>
            <div className="table-wrapper" tabIndex={0} role="region" aria-label="BPL 2027 Points Table">
              <table className="w-full text-sm">
                <thead className="bg-[#050914]/70 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-3 px-4 text-left">#</th>
                    <th className="py-3 px-4 text-left">Team</th>
                    <th className="py-3 px-3 text-center">P</th>
                    <th className="py-3 px-3 text-center">W</th>
                    <th className="py-3 px-3 text-center">L</th>
                    <th className="py-3 px-3 text-center">NRR</th>
                    <th className="py-3 px-4 text-center text-[#F2D078]">PTS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {pointsTable.map((row) => (
                    <tr key={row.teamId} className="hover:bg-white/5 transition">
                      <td className="py-3 px-4 font-bold tabular-nums text-slate-300">{row.position}</td>
                      <td className="py-3 px-4">
                        <Link to={`/teams/${row.teamId}`} className="flex items-center gap-2.5 hover:text-[#F2D078]">
                          <TeamCrest shortName={row.teamShortName} primaryColor={row.primaryColor} secondaryColor={row.secondaryColor} size="xs" />
                          <span className="font-semibold whitespace-nowrap">{row.teamName}</span>
                        </Link>
                      </td>
                      <td className="py-3 px-3 text-center tabular-nums">{row.played}</td>
                      <td className="py-3 px-3 text-center tabular-nums text-emerald-400 font-semibold">{row.won}</td>
                      <td className="py-3 px-3 text-center tabular-nums text-rose-400">{row.lost}</td>
                      <td className="py-3 px-3 text-center tabular-nums text-xs">{row.nrr > 0 ? `+${row.nrr.toFixed(3)}` : row.nrr.toFixed(3)}</td>
                      <td className="py-3 px-4 text-center font-display text-lg font-bold text-[#F2D078] tabular-nums">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 grid gap-5">
            {/* Orange Cap */}
            <div className="bpl-panel rounded-3xl p-5 border border-orange-500/25">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-xl font-bold uppercase flex items-center gap-2 text-orange-400">
                  <Flame className="w-5 h-5" /> Orange Cap Leaders
                </h3>
                <Link to="/stats" className="text-xs font-semibold text-[#D8AC45] hover:underline">All Stats</Link>
              </div>
              <div className="space-y-2.5">
                {topRuns.slice(0, 4).map((p, idx) => (
                  <Link key={p.id} to={`/players/${p.id}`} className="flex items-center justify-between p-2.5 rounded-xl bg-[#050914]/60 hover:bg-white/5 transition">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${idx === 0 ? 'bg-orange-500 text-white' : 'bg-white/10 text-slate-300'}`}>{idx + 1}</span>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{p.name}</div>
                        <div className="text-[11px] text-slate-400">{p.teamShortName} • SR {p.stats.strikeRate}</div>
                      </div>
                    </div>
                    <div className="font-display text-xl font-bold text-orange-400 tabular-nums">{p.stats.runs}</div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Purple Cap */}
            <div className="bpl-panel rounded-3xl p-5 border border-[#7547D8]/35">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-xl font-bold uppercase flex items-center gap-2 text-[#b495ff]">
                  <Zap className="w-5 h-5" /> Purple Cap Leaders
                </h3>
                <Link to="/stats" className="text-xs font-semibold text-[#D8AC45] hover:underline">All Stats</Link>
              </div>
              <div className="space-y-2.5">
                {topWickets.slice(0, 4).map((p, idx) => (
                  <Link key={p.id} to={`/players/${p.id}`} className="flex items-center justify-between p-2.5 rounded-xl bg-[#050914]/60 hover:bg-white/5 transition">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${idx === 0 ? 'bg-[#7547D8] text-white' : 'bg-white/10 text-slate-300'}`}>{idx + 1}</span>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{p.name}</div>
                        <div className="text-[11px] text-slate-400">{p.teamShortName} • Econ {p.stats.economy}</div>
                      </div>
                    </div>
                    <div className="font-display text-xl font-bold text-[#c7b3ff] tabular-nums">{p.stats.wickets}</div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FEATURED TEAMS */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase flex items-center gap-2">
              <Shield className="w-6 h-6 text-[#D8AC45]" /> BPL 2027 Franchises
            </h2>
            <Link to="/teams" className="text-xs font-bold text-[#D8AC45] hover:underline">Explore All Teams</Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {teams.map((t) => (
              <Link
                key={t.id}
                to={`/teams/${t.id}`}
                className="group bpl-panel rounded-2xl p-5 flex flex-col items-center text-center hover:border-[#D8AC45]/50 hover:-translate-y-1 transition-all"
              >
                <TeamCrest shortName={t.shortName} primaryColor={t.primaryColor} secondaryColor={t.secondaryColor} size="lg" />
                <div className="font-display text-base font-bold mt-3 text-white group-hover:text-[#F2D078] transition">{t.name}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{t.homeCity}</div>
              </Link>
            ))}
          </div>
        </section>

        {/* VIDEO HIGHLIGHTS */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase flex items-center gap-2">
              <Play className="w-6 h-6 text-[#E53935]" /> Video Highlights
            </h2>
            <Link to="/highlights" className="text-xs font-bold text-[#D8AC45] hover:underline">All Highlights</Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {highlights.map((h) => (
              <Link key={h.id} to="/highlights" className="group bpl-panel rounded-2xl overflow-hidden hover:border-[#D8AC45]/45 transition">
                <div className="relative aspect-video overflow-hidden">
                  <img src={h.thumbnailUrl || h.url} alt={h.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050914] via-transparent to-transparent" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-[#D8AC45]/90 text-[#050914] flex items-center justify-center shadow-gold group-hover:scale-110 transition">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </div>
                  </div>
                  {h.duration && (
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-[11px] font-bold tabular-nums">{h.duration}</span>
                  )}
                </div>
                <div className="p-4">
                  <div className="text-[10px] uppercase tracking-widest text-[#D8AC45] font-bold">{h.category}</div>
                  <h3 className="font-semibold text-sm text-white mt-1 line-clamp-2">{h.title}</h3>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* LATEST NEWS */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase flex items-center gap-2">
              <Newspaper className="w-6 h-6 text-[#9A72F0]" /> Latest Cricket News
            </h2>
            <Link to="/news" className="text-xs font-bold text-[#D8AC45] hover:underline">All Articles</Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {news.slice(0, 3).map((article) => (
              <Link key={article.id} to={`/news/${article.id}`} className="group bpl-panel rounded-2xl overflow-hidden hover:border-[#D8AC45]/45 transition flex flex-col">
                <div className="aspect-[16/10] overflow-hidden">
                  <img src={article.imageUrl || '/images/stadium-hero.jpg'} alt={article.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#9A72F0]">{article.category}</span>
                  <h3 className="font-display text-xl font-bold text-white mt-1.5 group-hover:text-[#F2D078] transition line-clamp-2">{article.title}</h3>
                  <p className="text-xs text-slate-400 mt-2 line-clamp-2 flex-1">{article.excerpt}</p>
                  <div className="mt-4 text-[11px] text-slate-500 flex items-center justify-between">
                    <span>{article.authorName}</span>
                    <span>{article.views.toLocaleString()} views</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* SPONSORS */}
        {sponsors.length > 0 && (
          <section className="bpl-panel rounded-3xl p-8 text-center">
            <div className="text-[11px] uppercase tracking-[0.25em] text-[#D8AC45] font-bold mb-6">Official League Partners</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {sponsors.map((sp) => (
                <div key={sp.id} className="rounded-xl bg-[#050914]/70 border border-white/10 p-4 flex flex-col items-center justify-center">
                  <span className="font-display text-lg font-bold tracking-wider text-white">{sp.name}</span>
                  <span className="text-[10px] uppercase tracking-widest text-slate-400 mt-1">{sp.tier} Partner</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

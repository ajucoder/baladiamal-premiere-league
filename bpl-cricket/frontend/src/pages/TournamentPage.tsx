import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Trophy, MapPin, Shield, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import { LoadingSkeleton, ErrorState } from '../components/common/StatusViews';

export const TournamentPage: React.FC = () => {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['tournament'],
    queryFn: async () => (await api.get('/tournament')).data,
  });

  if (isLoading) return <div className="max-w-7xl mx-auto px-4 py-10"><LoadingSkeleton count={3} /></div>;
  if (isError) return <div className="max-w-7xl mx-auto px-4 py-10"><ErrorState onRetry={() => refetch()} /></div>;

  const trn = data?.tournament;
  const venues = data?.venues || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      <div className="rounded-3xl overflow-hidden relative border border-[#D8AC45]/35">
        <img src="/images/stadium-hero.jpg" alt="BPL Arena" className="w-full h-72 object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050914] via-[#071426]/75 to-transparent flex flex-col justify-end p-8">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-[#D8AC45]">
            <Trophy className="w-4 h-4" /> Official Tournament Guide
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-bold uppercase mt-1">{trn?.name || 'Baladiamal Premiere League'}</h1>
          <p className="text-slate-300 text-sm max-w-2xl mt-2">{trn?.description}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bpl-panel rounded-3xl p-6 space-y-3">
          <h2 className="font-display text-2xl font-bold uppercase text-[#F2D078]">Competition Format</h2>
          <ul className="space-y-2 text-sm text-slate-300">
            <li className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> {trn?.format || 'T20'} format ({trn?.oversPerSide || 20} overs per side)</li>
            <li className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> 6 Franchises competing in round-robin league stage</li>
            <li className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> Top 4 qualify for high-stakes Playoffs</li>
            <li className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> Win: {trn?.pointsForWin ?? 2} pts • Tie/NR: {trn?.pointsForTie ?? 1} pt</li>
          </ul>
        </div>
        <div className="bpl-panel rounded-3xl p-6 space-y-3">
          <h2 className="font-display text-2xl font-bold uppercase text-[#c7b3ff]">Playing Conditions</h2>
          <ul className="space-y-2 text-sm text-slate-300">
            <li className="flex items-start gap-2"><Shield className="w-4 h-4 text-[#9A72F0] shrink-0 mt-0.5" /> Free Hit after every No-Ball</li>
            <li className="flex items-start gap-2"><Shield className="w-4 h-4 text-[#9A72F0] shrink-0 mt-0.5" /> Standard ICC Net Run Rate tie-breaker</li>
            <li className="flex items-start gap-2"><Shield className="w-4 h-4 text-[#9A72F0] shrink-0 mt-0.5" /> Orange Cap (Most Runs) & Purple Cap (Most Wickets)</li>
            <li className="flex items-start gap-2"><Shield className="w-4 h-4 text-[#9A72F0] shrink-0 mt-0.5" /> Real-time ball-by-ball audit-tracked scoring</li>
          </ul>
        </div>
        <div className="bpl-panel rounded-3xl overflow-hidden flex items-center gap-4 p-5">
          <img src="/images/bpl-trophy.jpg" alt="BPL Trophy" className="w-24 h-28 object-cover rounded-xl border border-[#D8AC45]/40 shrink-0" />
          <div>
            <div className="text-[10px] uppercase tracking-widest text-[#D8AC45] font-bold">Season 2027</div>
            <h3 className="font-display text-2xl font-bold text-white">The Golden Crown</h3>
            <p className="text-xs text-slate-400 mt-1">Grand Final at Baladiamal International Arena on 18 Jan 2027.</p>
            <Link to="/points-table" className="inline-block mt-3 text-xs font-bold text-[#F2D078] hover:underline">View Standings →</Link>
          </div>
        </div>
      </div>

      {/* Venues */}
      <section>
        <h2 className="font-display text-3xl font-bold uppercase mb-5 flex items-center gap-2">
          <MapPin className="w-6 h-6 text-[#D8AC45]" /> Official Stadiums & Venues
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {venues.map((v: Record<string, unknown>) => (
            <div key={String(v.id)} className="bpl-panel rounded-2xl overflow-hidden">
              <img src={String(v.imageUrl || '/images/stadium-hero.jpg')} alt={String(v.name)} className="w-full h-36 object-cover" />
              <div className="p-4">
                <h3 className="font-display text-xl font-bold text-white">{String(v.name)}</h3>
                <p className="text-xs text-[#D8AC45] mt-0.5">{String(v.city)}, {String(v.country)}</p>
                <p className="text-xs text-slate-400 mt-2">Capacity: {v.capacity ? Number(v.capacity).toLocaleString() : '—'}</p>
                <p className="text-xs text-slate-400">Surface: {String(v.pitchType || 'Balanced')}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

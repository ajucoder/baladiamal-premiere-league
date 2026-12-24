import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Shield,
  Users,
  Calendar,
  Newspaper,
  Trash2,
  Plus,
  Activity,
  Award,
  CheckCircle2,
  MessageSquare,
} from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { MatchSummary, Team, Player, NewsArticle, Sponsor } from '../types';

type AdminTab = 'overview' | 'teams' | 'players' | 'matches' | 'news' | 'sponsors' | 'users' | 'inquiries';

export const AdminDashboardPage: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AdminTab>(user?.role === 'EDITOR' ? 'news' : 'overview');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Forms
  const [newTeam, setNewTeam] = useState({ name: '', shortName: '', homeCity: '', captainName: '', primaryColor: '#0B2447', secondaryColor: '#D8AC45' });
  const [newPlayer, setNewPlayer] = useState({ name: '', role: 'BATTER', teamId: '', jerseyNumber: 10 });
  const [newMatch, setNewMatch] = useState({ title: '', homeTeamId: '', awayTeamId: '', scheduledAt: '2027-01-05T14:00', format: 'T20', oversLimit: 20 });
  const [newNews, setNewNews] = useState({ title: '', category: 'Announcement', excerpt: '', content: '' });
  const [newSponsor, setNewSponsor] = useState({ name: '', tier: 'Official' });
  const [newUser, setNewUser] = useState({ fullName: '', email: '', password: '', role: 'SCORER' });

  const { data: overview } = useQuery({
    queryKey: ['admin-overview'],
    enabled: Boolean(user && (isAdmin || user.role === 'EDITOR')),
    queryFn: async () => (await api.get('/admin/overview')).data,
  });
  const { data: teams } = useQuery({ queryKey: ['teams'], queryFn: async () => (await api.get('/teams')).data.teams as Team[] });
  const { data: players } = useQuery({ queryKey: ['players-admin'], queryFn: async () => (await api.get('/players')).data.players as Player[] });
  const { data: matches } = useQuery({ queryKey: ['matches-all'], queryFn: async () => (await api.get('/matches')).data.matches as MatchSummary[] });
  const { data: news } = useQuery({ queryKey: ['news-admin'], queryFn: async () => (await api.get('/news')).data.news as NewsArticle[] });
  const { data: sponsors } = useQuery({ queryKey: ['sponsors'], queryFn: async () => (await api.get('/sponsors')).data.sponsors as Sponsor[] });
  const { data: usersData } = useQuery({
    queryKey: ['admin-users'],
    enabled: Boolean(isAdmin),
    queryFn: async () => (await api.get('/admin/users')).data.users as Array<{ id: string; fullName: string; email: string; role: string }>,
  });
  const { data: inquiries } = useQuery({
    queryKey: ['admin-inquiries'],
    enabled: Boolean(isAdmin),
    queryFn: async () => (await api.get('/admin/inquiries')).data.inquiries as Array<{ id: string; name: string; email: string; subject: string; message: string; createdAt: string }>,
  });

  if (!user || (!isAdmin && user.role !== 'EDITOR')) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold uppercase text-[#E53935]">Admin Access Required</h1>
        <p className="text-sm text-slate-400">Please log in with an Administrator or Editor account.</p>
        <Link to="/login" className="inline-block px-5 py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm">Go to Login</Link>
      </div>
    );
  }

  const notify = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    queryClient.invalidateQueries({ queryKey: ['teams'] });
    queryClient.invalidateQueries({ queryKey: ['players-admin'] });
    queryClient.invalidateQueries({ queryKey: ['matches-all'] });
    queryClient.invalidateQueries({ queryKey: ['news-admin'] });
    queryClient.invalidateQueries({ queryKey: ['sponsors'] });
    queryClient.invalidateQueries({ queryKey: ['admin-users'] });
  };

  const handleAction = async (fn: () => Promise<unknown>, okMsg: string) => {
    try {
      await fn();
      refreshAll();
      notify('ok', okMsg);
    } catch (err) {
      notify('err', getErrorMessage(err));
    }
  };

  const kpis = overview?.kpis;
  const visibleTabs: AdminTab[] = isAdmin
    ? ['overview', 'teams', 'players', 'matches', 'news', 'sponsors', 'users', 'inquiries']
    : ['overview', 'news'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#D8AC45]">
            <Shield className="w-4 h-4" /> League Control Centre
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase">Admin Dashboard</h1>
        </div>
        <Link to="/scorer" className="px-4 py-2 rounded-xl bg-[#7547D8] text-white text-xs font-bold hover:brightness-110">
          Open Scorer Console →
        </Link>
      </div>

      {toast && (
        <div className={`p-3 rounded-xl text-sm font-semibold flex items-center gap-2 ${toast.type === 'ok' ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300' : 'bg-[#E53935]/15 border border-[#E53935]/40 text-red-300'}`}>
          <CheckCircle2 className="w-4 h-4" /> {toast.text}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {visibleTabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
              tab === t ? 'bg-[#D8AC45] text-[#050914] shadow-gold' : 'bpl-panel text-slate-300 hover:text-white'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {kpis && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                ['Tournaments', kpis.totalTournaments, 'text-[#F2D078]'],
                ['Teams', kpis.totalTeams, 'text-white'],
                ['Players', kpis.totalPlayers, 'text-sky-400'],
                ['Total Matches', kpis.totalMatches, 'text-[#c7b3ff]'],
                ['Live Matches', kpis.liveMatches, 'text-[#E53935]'],
                ['Upcoming', kpis.upcomingMatches, 'text-amber-300'],
                ['Completed', kpis.completedMatches, 'text-emerald-400'],
                ['Registered Users', kpis.registeredUsers, 'text-white'],
              ].map(([label, val, color]) => (
                <div key={String(label)} className="bpl-panel rounded-2xl p-5">
                  <div className={`font-display text-4xl font-bold tabular-nums ${color}`}>{val}</div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 mt-1">{label}</div>
                </div>
              ))}
            </div>
          )}

          <div className="bpl-panel rounded-3xl p-6">
            <h2 className="font-display text-xl font-bold uppercase mb-4 flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#D8AC45]" /> Recent Audit Logs
            </h2>
            <div className="divide-y divide-white/5 text-xs">
              {(overview?.recentAuditLogs || []).map((log: Record<string, unknown>) => (
                <div key={String(log.id)} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#F2D078] mr-2">{String(log.action)}</span>
                    <span className="text-slate-300">{String(log.entityType)}</span>
                    {log.userEmail ? <span className="text-slate-500 ml-2">by {String(log.userEmail)}</span> : null}
                  </div>
                  <span className="text-slate-500 tabular-nums">{String(log.createdAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TEAMS */}
      {tab === 'teams' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await api.post('/admin/teams', newTeam);
                setNewTeam({ name: '', shortName: '', homeCity: '', captainName: '', primaryColor: '#0B2447', secondaryColor: '#D8AC45' });
              }, 'Team created!');
            }}
            className="lg:col-span-4 bpl-panel-gold rounded-3xl p-6 space-y-3 h-fit"
          >
            <h2 className="font-display text-xl font-bold uppercase flex items-center gap-2"><Plus className="w-5 h-5" /> Add Team</h2>
            <input required placeholder="Team Name" value={newTeam.name} onChange={(e) => setNewTeam({ ...newTeam, name: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <input required placeholder="Short Code (e.g. BR)" value={newTeam.shortName} onChange={(e) => setNewTeam({ ...newTeam, shortName: e.target.value.toUpperCase() })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <input placeholder="Home City" value={newTeam.homeCity} onChange={(e) => setNewTeam({ ...newTeam, homeCity: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <input placeholder="Captain Name" value={newTeam.captainName} onChange={(e) => setNewTeam({ ...newTeam, captainName: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm">Create Team</button>
          </form>
          <div className="lg:col-span-8 bpl-panel rounded-3xl p-6 divide-y divide-white/5">
            {(teams || []).map((t) => (
              <div key={t.id} className="py-3 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-white">{t.name} ({t.shortName})</div>
                  <div className="text-xs text-slate-400">{t.homeCity} • Capt: {t.captainName || '—'}</div>
                </div>
                <button onClick={() => handleAction(() => api.delete(`/admin/teams/${t.id}`), 'Team deleted')} className="p-2 rounded-lg text-rose-400 hover:bg-rose-500/10"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PLAYERS */}
      {tab === 'players' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await api.post('/admin/players', { ...newPlayer, jerseyNumber: Number(newPlayer.jerseyNumber) });
                setNewPlayer({ name: '', role: 'BATTER', teamId: '', jerseyNumber: 10 });
              }, 'Player added!');
            }}
            className="lg:col-span-4 bpl-panel-gold rounded-3xl p-6 space-y-3 h-fit"
          >
            <h2 className="font-display text-xl font-bold uppercase flex items-center gap-2"><Users className="w-5 h-5" /> Add Player</h2>
            <input required placeholder="Player Name" value={newPlayer.name} onChange={(e) => setNewPlayer({ ...newPlayer, name: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <select value={newPlayer.role} onChange={(e) => setNewPlayer({ ...newPlayer, role: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
              <option value="BATTER">Batter</option>
              <option value="BOWLER">Bowler</option>
              <option value="ALL_ROUNDER">All-Rounder</option>
              <option value="WICKET_KEEPER">Wicket-Keeper</option>
            </select>
            <select value={newPlayer.teamId} onChange={(e) => setNewPlayer({ ...newPlayer, teamId: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
              <option value="">Assign Team</option>
              {(teams || []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <input type="number" placeholder="Jersey #" value={newPlayer.jerseyNumber} onChange={(e) => setNewPlayer({ ...newPlayer, jerseyNumber: Number(e.target.value) })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm">Add Player</button>
          </form>
          <div className="lg:col-span-8 bpl-panel rounded-3xl p-6 max-h-[540px] overflow-y-auto divide-y divide-white/5">
            {(players || []).map((p) => (
              <div key={p.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <span className="font-semibold text-white">{p.name}</span>
                  <span className="text-xs text-slate-400 ml-2">{p.teamShortName} • {p.role.replace('_', ' ')}</span>
                </div>
                <button onClick={() => handleAction(() => api.delete(`/admin/players/${p.id}`), 'Player removed')} className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MATCHES */}
      {tab === 'matches' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await api.post('/admin/matches', {
                  ...newMatch,
                  scheduledAt: new Date(newMatch.scheduledAt).toISOString(),
                  oversLimit: Number(newMatch.oversLimit),
                });
                setNewMatch({ title: '', homeTeamId: '', awayTeamId: '', scheduledAt: '2027-01-05T14:00', format: 'T20', oversLimit: 20 });
              }, 'Match scheduled!');
            }}
            className="lg:col-span-4 bpl-panel-gold rounded-3xl p-6 space-y-3 h-fit"
          >
            <h2 className="font-display text-xl font-bold uppercase flex items-center gap-2"><Calendar className="w-5 h-5" /> Schedule Match</h2>
            <input required placeholder="Match Title" value={newMatch.title} onChange={(e) => setNewMatch({ ...newMatch, title: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <select required value={newMatch.homeTeamId} onChange={(e) => setNewMatch({ ...newMatch, homeTeamId: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
              <option value="">Home Team</option>
              {(teams || []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <select required value={newMatch.awayTeamId} onChange={(e) => setNewMatch({ ...newMatch, awayTeamId: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
              <option value="">Away Team</option>
              {(teams || []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <input type="datetime-local" value={newMatch.scheduledAt} onChange={(e) => setNewMatch({ ...newMatch, scheduledAt: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={newMatch.format} onChange={(e) => setNewMatch({ ...newMatch, format: e.target.value })} className="px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
                <option value="T20">T20</option>
                <option value="ODI">ODI</option>
                <option value="CUSTOM">Custom</option>
              </select>
              <input type="number" min={1} max={50} value={newMatch.oversLimit} onChange={(e) => setNewMatch({ ...newMatch, oversLimit: Number(e.target.value) })} className="px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm">Create Fixture</button>
          </form>
          <div className="lg:col-span-8 bpl-panel rounded-3xl p-6 divide-y divide-white/5">
            {(matches || []).map((m) => (
              <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <div className="font-semibold text-white">M{m.matchNumber}: {m.title}</div>
                  <div className="text-xs text-slate-400">{m.status} • {m.format} ({m.oversLimit} ov)</div>
                </div>
                <div className="flex items-center gap-2">
                  <Link to={`/matches/${m.id}`} className="text-xs text-[#D8AC45] hover:underline font-semibold">Open</Link>
                  <button onClick={() => handleAction(() => api.delete(`/admin/matches/${m.id}`), 'Match deleted')} className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* NEWS */}
      {tab === 'news' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await api.post('/admin/news', newNews);
                setNewNews({ title: '', category: 'Announcement', excerpt: '', content: '' });
              }, 'Article published!');
            }}
            className="lg:col-span-5 bpl-panel-gold rounded-3xl p-6 space-y-3 h-fit"
          >
            <h2 className="font-display text-xl font-bold uppercase flex items-center gap-2"><Newspaper className="w-5 h-5" /> Publish Article</h2>
            <input required placeholder="Headline" value={newNews.title} onChange={(e) => setNewNews({ ...newNews, title: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <select value={newNews.category} onChange={(e) => setNewNews({ ...newNews, category: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
              <option>Announcement</option>
              <option>Match Report</option>
              <option>Preview</option>
              <option>Interview</option>
              <option>Feature</option>
            </select>
            <input required placeholder="Short Excerpt (min 10 chars)" value={newNews.excerpt} onChange={(e) => setNewNews({ ...newNews, excerpt: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <textarea required rows={4} placeholder="Full article content..." value={newNews.content} onChange={(e) => setNewNews({ ...newNews, content: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm">Publish Now</button>
          </form>
          <div className="lg:col-span-7 bpl-panel rounded-3xl p-6 divide-y divide-white/5">
            {(news || []).map((a) => (
              <div key={a.id} className="py-3 flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">{a.title}</div>
                  <div className="text-xs text-slate-400">{a.category} • {a.views} views</div>
                </div>
                <button onClick={() => handleAction(() => api.delete(`/admin/news/${a.id}`), 'Article deleted')} className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SPONSORS */}
      {tab === 'sponsors' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await api.post('/admin/sponsors', newSponsor);
                setNewSponsor({ name: '', tier: 'Official' });
              }, 'Sponsor added!');
            }}
            className="lg:col-span-4 bpl-panel-gold rounded-3xl p-6 space-y-3 h-fit"
          >
            <h2 className="font-display text-xl font-bold uppercase flex items-center gap-2"><Award className="w-5 h-5" /> Add Sponsor</h2>
            <input required placeholder="Sponsor Name" value={newSponsor.name} onChange={(e) => setNewSponsor({ ...newSponsor, name: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <select value={newSponsor.tier} onChange={(e) => setNewSponsor({ ...newSponsor, tier: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
              <option>Title</option><option>Official</option><option>Associate</option><option>Broadcast</option>
            </select>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm">Add Sponsor</button>
          </form>
          <div className="lg:col-span-8 bpl-panel rounded-3xl p-6 divide-y divide-white/5">
            {(sponsors || []).map((s) => (
              <div key={s.id} className="py-3 flex items-center justify-between">
                <div><div className="font-semibold text-white">{s.name}</div><div className="text-xs text-slate-400">{s.tier} Partner</div></div>
                <button onClick={() => handleAction(() => api.delete(`/admin/sponsors/${s.id}`), 'Sponsor deleted')} className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* USERS */}
      {tab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await api.post('/admin/users', newUser);
                setNewUser({ fullName: '', email: '', password: '', role: 'SCORER' });
              }, 'User created!');
            }}
            className="lg:col-span-4 bpl-panel-gold rounded-3xl p-6 space-y-3 h-fit"
          >
            <h2 className="font-display text-xl font-bold uppercase">Add Staff / Scorer</h2>
            <input required placeholder="Full Name" value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <input required type="email" placeholder="Email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <input required type="password" placeholder="Password (min 6)" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
            <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
              <option value="SCORER">Scorer</option><option value="EDITOR">Editor</option><option value="ADMIN">Admin</option><option value="VIEWER">Viewer</option>
            </select>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm">Create Account</button>
          </form>
          <div className="lg:col-span-8 bpl-panel rounded-3xl p-6 divide-y divide-white/5">
            {(usersData || []).map((u) => (
              <div key={u.id} className="py-3 flex items-center justify-between text-sm">
                <div><div className="font-semibold text-white">{u.fullName}</div><div className="text-xs text-slate-400">{u.email}</div></div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#7547D8]/25 text-[#e4d9ff] text-[10px] font-bold uppercase">{u.role}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* INQUIRIES */}
      {tab === 'inquiries' && (
        <div className="bpl-panel rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold uppercase flex items-center gap-2"><MessageSquare className="w-5 h-5 text-[#D8AC45]" /> Contact Inquiries</h2>
          {(!inquiries || inquiries.length === 0) ? (
            <p className="text-sm text-slate-400">No inquiries submitted yet.</p>
          ) : (
            <div className="divide-y divide-white/5">
              {inquiries.map((inq) => (
                <div key={inq.id} className="py-4 space-y-1 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#F2D078]">{inq.subject}</span>
                    <span className="text-xs text-slate-500">{inq.createdAt}</span>
                  </div>
                  <div className="text-xs text-slate-400">{inq.name} ({inq.email})</div>
                  <p className="text-slate-200 pt-1">{inq.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

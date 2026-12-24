import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Undo2,
  ArrowLeftRight,
  Play,
  Pause,
  Flag,
  Edit3,
  AlertOctagon,
  Radio,
  ExternalLink,
  CheckCircle2,
  X,
} from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { getSocket } from '../services/socket';
import { getBallChipStyle, getStatusLabel } from '../utils/format';
import type { MatchSummary, DeliveryRow, Player } from '../types';

const WICKET_TYPES = ['BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET', 'RETIRED_OUT'] as const;

export const ScorerDashboardPage: React.FC = () => {
  const { user, isScorer } = useAuth();
  const queryClient = useQueryClient();
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Extras / Wicket modals
  const [extraModal, setExtraModal] = useState<null | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE'>(null);
  const [extraRuns, setExtraRuns] = useState(1);
  const [extraBatRuns, setExtraBatRuns] = useState(0);

  const [wicketModal, setWicketModal] = useState(false);
  const [wicketType, setWicketType] = useState<(typeof WICKET_TYPES)[number]>('CAUGHT');
  const [fielderName, setFielderName] = useState('');
  const [dismissedId, setDismissedId] = useState('');
  const [newBatterId, setNewBatterId] = useState('');

  // Edit previous delivery modal
  const [editingDelivery, setEditingDelivery] = useState<DeliveryRow | null>(null);
  const [editRuns, setEditRuns] = useState(0);
  const [editExtraType, setEditExtraType] = useState<DeliveryRow['extraType']>('NONE');
  const [editExtraRuns, setEditExtraRuns] = useState(0);

  // Start Innings config
  const [startBatTeamId, setStartBatTeamId] = useState('');
  const [startStrikerId, setStartStrikerId] = useState('');
  const [startNonStrikerId, setStartNonStrikerId] = useState('');
  const [startBowlerId, setStartBowlerId] = useState('');

  const { data: matches } = useQuery({
    queryKey: ['matches-all'],
    queryFn: async () => (await api.get('/matches')).data.matches as MatchSummary[],
  });

  useEffect(() => {
    if (!selectedMatchId && matches?.length) {
      const live = matches.find((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK');
      setSelectedMatchId(live?.id || matches[0].id);
    }
  }, [matches, selectedMatchId]);

  const { data: match, refetch } = useQuery({
    queryKey: ['match-detail', selectedMatchId],
    enabled: Boolean(selectedMatchId),
    queryFn: async () => (await api.get(`/matches/${selectedMatchId}`)).data.match as MatchSummary,
  });

  useEffect(() => {
    if (!selectedMatchId) return;
    const socket = getSocket();
    socket.emit('join:match', selectedMatchId);
    const onUpdate = (updated: MatchSummary) => {
      if (updated?.id === selectedMatchId) {
        queryClient.setQueryData(['match-detail', selectedMatchId], updated);
      }
    };
    socket.on('match:update', onUpdate);
    return () => {
      socket.emit('leave:match', selectedMatchId);
      socket.off('match:update', onUpdate);
    };
  }, [selectedMatchId, queryClient]);

  if (!user || !isScorer) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold uppercase text-[#E53935]">Scorer Access Required</h1>
        <p className="text-sm text-slate-400">Only authorized BPL scorers and administrators can access the live scoring console.</p>
        <Link to="/login" className="inline-block px-5 py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm">Sign In as Scorer</Link>
      </div>
    );
  }

  const inn = match?.currentInnings || null;
  const battingSquad: Player[] =
    !match || !inn
      ? match?.homeSquad || []
      : inn.battingTeamId === match.homeTeamId
      ? match.homeSquad || []
      : match.awaySquad || [];
  const bowlingSquad: Player[] =
    !match || !inn
      ? match?.awaySquad || []
      : inn.bowlingTeamId === match.homeTeamId
      ? match.homeSquad || []
      : match.awaySquad || [];

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 3500);
  };

  const scoreBall = async (payload: Record<string, unknown>) => {
    if (!selectedMatchId || busy) return;
    setBusy(true);
    try {
      const idempotencyKey = `ball-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const { data } = await api.post(`/matches/${selectedMatchId}/deliveries`, {
        inningsId: inn?.id,
        strikerId: inn?.strikerId,
        nonStrikerId: inn?.nonStrikerId,
        bowlerId: inn?.currentBowlerId,
        idempotencyKey,
        ...payload,
      });
      queryClient.setQueryData(['match-detail', selectedMatchId], data.match);
      queryClient.invalidateQueries({ queryKey: ['matches-all'] });
      notify('ok', data.duplicate ? 'Duplicate ball ignored.' : 'Delivery recorded & broadcast live!');
    } catch (err) {
      notify('err', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    if (!selectedMatchId || busy) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/matches/${selectedMatchId}/deliveries/undo`, { inningsId: inn?.id });
      queryClient.setQueryData(['match-detail', selectedMatchId], data.match);
      notify('ok', 'Last delivery undone.');
    } catch (err) {
      notify('err', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const updateCrease = async (patch: Record<string, unknown>) => {
    if (!selectedMatchId) return;
    try {
      const { data } = await api.post(`/matches/${selectedMatchId}/crease`, { inningsId: inn?.id, ...patch });
      queryClient.setQueryData(['match-detail', selectedMatchId], data.match);
      notify('ok', 'Crease updated.');
    } catch (err) {
      notify('err', getErrorMessage(err));
    }
  };

  const handleStartInnings = async (inningsNumber: number) => {
    if (!match) return;
    const batId = startBatTeamId || (inningsNumber === 2 ? inn?.bowlingTeamId || match.awayTeamId : match.homeTeamId);
    const bowlId = batId === match.homeTeamId ? match.awayTeamId : match.homeTeamId;
    const batList = batId === match.homeTeamId ? match.homeSquad || [] : match.awaySquad || [];
    const bowlList = bowlId === match.homeTeamId ? match.homeSquad || [] : match.awaySquad || [];
    try {
      const { data } = await api.post(`/matches/${match.id}/innings/start`, {
        inningsNumber,
        battingTeamId: batId,
        bowlingTeamId: bowlId,
        strikerId: startStrikerId || batList[0]?.id,
        nonStrikerId: startNonStrikerId || batList[1]?.id,
        bowlerId: startBowlerId || bowlList[6]?.id || bowlList[0]?.id,
        tossWinnerId: inningsNumber === 1 ? batId : undefined,
        tossDecision: inningsNumber === 1 ? 'BAT' : undefined,
      });
      queryClient.setQueryData(['match-detail', match.id], data.match);
      notify('ok', `Innings ${inningsNumber} is now LIVE!`);
    } catch (err) {
      notify('err', getErrorMessage(err));
    }
  };

  const handleEndInnings = async () => {
    if (!selectedMatchId) return;
    try {
      const { data } = await api.post(`/matches/${selectedMatchId}/innings/end`, { inningsId: inn?.id });
      queryClient.setQueryData(['match-detail', selectedMatchId], data.match);
      notify('ok', 'Innings closed.');
    } catch (err) {
      notify('err', getErrorMessage(err));
    }
  };

  const handleStatusChange = async (status: string) => {
    if (!selectedMatchId) return;
    try {
      const { data } = await api.patch(`/matches/${selectedMatchId}/status`, { status });
      queryClient.setQueryData(['match-detail', selectedMatchId], data.match);
      notify('ok', `Match status updated to ${status}`);
    } catch (err) {
      notify('err', getErrorMessage(err));
    }
  };

  const saveEditDelivery = async () => {
    if (!editingDelivery || !selectedMatchId) return;
    try {
      const { data } = await api.put(`/matches/${selectedMatchId}/deliveries/${editingDelivery.id}`, {
        runsOffBat: editRuns,
        extraType: editExtraType,
        extraRuns: editExtraRuns,
      });
      queryClient.setQueryData(['match-detail', selectedMatchId], data.match);
      setEditingDelivery(null);
      notify('ok', 'Previous delivery corrected & scorecard replayed.');
    } catch (err) {
      notify('err', getErrorMessage(err));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#9A72F0]">
            <Radio className="w-4 h-4 text-emerald-400" /> Official Live Scorer Console
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase">Scorer Dashboard</h1>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={selectedMatchId}
            onChange={(e) => setSelectedMatchId(e.target.value)}
            className="px-4 py-2.5 rounded-xl bg-[#071426] border border-[#D8AC45]/40 text-sm text-white font-semibold"
          >
            {(matches || []).map((m) => (
              <option key={m.id} value={m.id}>
                [{getStatusLabel(m.status)}] M{m.matchNumber}: {m.homeTeamShortName} vs {m.awayTeamShortName}
              </option>
            ))}
          </select>
          {match && (
            <Link
              to={`/matches/${match.id}`}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 text-xs font-bold hover:bg-white/15"
            >
              View Live Centre <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-sm font-semibold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
              : 'bg-[#E53935]/15 border border-[#E53935]/40 text-red-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {feedback.text}
        </div>
      )}

      {match && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Scoreboard & Controls */}
          <div className="lg:col-span-8 space-y-5">
            {/* Live Score Header */}
            <div className="bpl-panel-gold rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-widest text-[#D8AC45] font-bold">
                  {getStatusLabel(match.status)} • {match.title}
                </div>
                <div className="font-display text-5xl font-bold tabular-nums mt-1">
                  {inn ? `${inn.totalRuns}/${inn.totalWickets}` : '0/0'}{' '}
                  <span className="text-2xl text-[#F2D078]">({inn?.overs || '0.0'} / {match.oversLimit})</span>
                </div>
                {inn?.target && (
                  <div className="text-xs text-amber-200 mt-1">
                    Target {inn.target} • Need {inn.runsRequired} off {inn.ballsRemaining} balls
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {(inn?.lastSixBalls || []).map((tok, i) => (
                  <span key={`${tok}-${i}`} className={`min-w-[34px] h-8 px-2 rounded-full border inline-flex items-center justify-center text-xs font-bold ${getBallChipStyle(tok)}`}>
                    {tok}
                  </span>
                ))}
              </div>
            </div>

            {/* If no active innings OR innings break */}
            {(!inn || Boolean(inn.isCompleted)) && match.status !== 'COMPLETED' && (
              <div className="bpl-panel rounded-3xl p-6 space-y-4 border border-[#7547D8]/40">
                <h2 className="font-display text-2xl font-bold uppercase text-[#c7b3ff]">
                  {inn?.inningsNumber === 1 ? 'Start 2nd Innings' : 'Start 1st Innings'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select value={startBatTeamId} onChange={(e) => setStartBatTeamId(e.target.value)} className="px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
                    <option value="">Select Batting Team</option>
                    <option value={match.homeTeamId}>{match.homeTeamName}</option>
                    <option value={match.awayTeamId}>{match.awayTeamName}</option>
                  </select>
                  <select value={startStrikerId} onChange={(e) => setStartStrikerId(e.target.value)} className="px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
                    <option value="">Default Opening Striker</option>
                    {battingSquad.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <select value={startNonStrikerId} onChange={(e) => setStartNonStrikerId(e.target.value)} className="px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
                    <option value="">Default Non-Striker</option>
                    {battingSquad.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <select value={startBowlerId} onChange={(e) => setStartBowlerId(e.target.value)} className="px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
                    <option value="">Default Opening Bowler</option>
                    {bowlingSquad.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <button
                  onClick={() => handleStartInnings(inn?.inningsNumber === 1 ? 2 : 1)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm hover:bg-[#F2D078]"
                >
                  <Play className="w-4 h-4" /> Start Innings {inn?.inningsNumber === 1 ? 2 : 1}
                </button>
              </div>
            )}

            {/* Active Ball-by-Ball Scoring Keypad */}
            {inn && !inn.isCompleted && (
              <div className="bpl-panel rounded-3xl p-6 space-y-5">
                {/* Crease Selectors */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] uppercase tracking-widest text-[#D8AC45] font-bold">Striker *</label>
                    <select
                      value={inn.strikerId || ''}
                      onChange={(e) => updateCrease({ strikerId: e.target.value })}
                      className="w-full mt-1 px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm"
                    >
                      <option value="">Select Striker</option>
                      {battingSquad.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Non-Striker</label>
                    <select
                      value={inn.nonStrikerId || ''}
                      onChange={(e) => updateCrease({ nonStrikerId: e.target.value })}
                      className="w-full mt-1 px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm"
                    >
                      <option value="">Select Non-Striker</option>
                      {battingSquad.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] uppercase tracking-widest text-[#9A72F0] font-bold">Bowler</label>
                    <select
                      value={inn.currentBowlerId || ''}
                      onChange={(e) => updateCrease({ bowlerId: e.target.value })}
                      className="w-full mt-1 px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm"
                    >
                      <option value="">Select Bowler</option>
                      {bowlingSquad.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                </div>

                {/* Primary Run Buttons */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                  {[
                    { r: 0, label: 'DOT', cls: 'bg-white/10 hover:bg-white/20 text-white' },
                    { r: 1, label: '1', cls: 'bg-[#0E203D] hover:bg-[#1a335c] text-white border border-white/15' },
                    { r: 2, label: '2', cls: 'bg-[#0E203D] hover:bg-[#1a335c] text-white border border-white/15' },
                    { r: 3, label: '3', cls: 'bg-[#0E203D] hover:bg-[#1a335c] text-white border border-white/15' },
                    { r: 4, label: '4', cls: 'bg-gradient-to-br from-[#D8AC45] to-[#B88628] text-[#050914] shadow-gold' },
                    { r: 6, label: '6', cls: 'bg-gradient-to-br from-[#7547D8] to-[#5B21B6] text-white shadow-purple' },
                  ].map((btn) => (
                    <button
                      key={btn.label}
                      disabled={busy}
                      onClick={() => scoreBall({ runsOffBat: btn.r, extraType: 'NONE' })}
                      className={`h-16 rounded-2xl font-display text-2xl font-bold transition active:scale-95 disabled:opacity-50 ${btn.cls}`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                {/* Extras & Wicket Row */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {(['WIDE', 'NO_BALL', 'BYE', 'LEG_BYE'] as const).map((ex) => (
                    <button
                      key={ex}
                      disabled={busy}
                      onClick={() => { setExtraModal(ex); setExtraRuns(1); setExtraBatRuns(0); }}
                      className="h-12 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300 font-bold text-xs uppercase tracking-wider hover:bg-amber-500/25 transition"
                    >
                      {ex.replace('_', ' ')}
                    </button>
                  ))}
                  <button
                    disabled={busy}
                    onClick={() => { setWicketModal(true); setDismissedId(inn.strikerId || ''); }}
                    className="h-12 rounded-xl bg-[#E53935] text-white font-display text-lg font-bold tracking-wider hover:bg-red-600 transition shadow-live flex items-center justify-center gap-1.5"
                  >
                    <AlertOctagon className="w-4 h-4" /> WICKET
                  </button>
                </div>

                {/* Action Utility Buttons */}
                <div className="pt-3 border-t border-white/10 flex flex-wrap gap-2">
                  <button onClick={() => updateCrease({ swapStrike: true })} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 border border-white/15 text-xs font-bold hover:bg-white/10">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[#D8AC45]" /> Swap Strike
                  </button>
                  <button onClick={handleUndo} disabled={busy} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 border border-white/15 text-xs font-bold hover:bg-white/10">
                    <Undo2 className="w-3.5 h-3.5 text-amber-400" /> Undo Last Ball
                  </button>
                  <button onClick={handleEndInnings} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-200 text-xs font-bold hover:bg-purple-500/30">
                    <Flag className="w-3.5 h-3.5" /> End Innings
                  </button>
                  <button onClick={() => handleStatusChange(match.status === 'PAUSED' ? 'LIVE' : 'PAUSED')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 border border-white/15 text-xs font-bold hover:bg-white/10">
                    {match.status === 'PAUSED' ? <><Play className="w-3.5 h-3.5 text-emerald-400" /> Resume</> : <><Pause className="w-3.5 h-3.5 text-slate-300" /> Pause</>}
                  </button>
                  <button onClick={() => handleStatusChange('ABANDONED')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-bold hover:bg-red-500/25">
                    Abandon
                  </button>
                  <button onClick={() => refetch()} className="ml-auto px-3.5 py-2 rounded-xl bg-white/5 text-xs text-slate-400 hover:text-white">
                    Refresh State
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Recent Deliveries Log with Edit */}
          <div className="lg:col-span-4 bpl-panel rounded-3xl p-5 space-y-3 max-h-[650px] overflow-y-auto">
            <h2 className="font-display text-xl font-bold uppercase">Ball History (Edit Enabled)</h2>
            {inn?.deliveries && inn.deliveries.length > 0 ? (
              <div className="divide-y divide-white/5">
                {inn.deliveries.map((d) => (
                  <div key={d.id} className="py-3 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-[#F2D078] tabular-nums">
                        {d.overNumber}.{d.ballInOver} • {d.isWicket ? 'WICKET' : `${d.totalRuns} run(s)`}
                        {d.extraType !== 'NONE' && <span className="text-amber-300 ml-1">({d.extraType})</span>}
                      </div>
                      <div className="text-slate-300 mt-0.5 line-clamp-2">{d.commentaryText}</div>
                    </div>
                    <button
                      onClick={() => {
                        setEditingDelivery(d);
                        setEditRuns(d.runsOffBat);
                        setEditExtraType(d.extraType);
                        setEditExtraRuns(d.extraRuns);
                      }}
                      className="shrink-0 p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300"
                      title="Edit delivery"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-6 text-center">No balls recorded in this innings yet.</p>
            )}
          </div>
        </div>
      )}

      {/* Extras Modal */}
      {extraModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bpl-panel-gold rounded-3xl p-6 max-w-sm w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold uppercase">{extraModal.replace('_', ' ')}</h3>
              <button onClick={() => setExtraModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <div>
              <label className="text-xs text-slate-400">Extra Runs ({extraModal === 'WIDE' || extraModal === 'NO_BALL' ? 'includes 1 penalty run' : 'runs taken'})</label>
              <input type="number" min={1} max={7} value={extraRuns} onChange={(e) => setExtraRuns(Number(e.target.value))} className="w-full mt-1 px-4 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-white" />
            </div>
            {extraModal === 'NO_BALL' && (
              <div>
                <label className="text-xs text-slate-400">Runs off the Bat (0, 1, 2, 4, 6)</label>
                <input type="number" min={0} max={6} value={extraBatRuns} onChange={(e) => setExtraBatRuns(Number(e.target.value))} className="w-full mt-1 px-4 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-white" />
              </div>
            )}
            <button
              onClick={async () => {
                await scoreBall({ extraType: extraModal, extraRuns, runsOffBat: extraModal === 'NO_BALL' ? extraBatRuns : 0 });
                setExtraModal(null);
              }}
              className="w-full py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm"
            >
              Record {extraModal.replace('_', ' ')}
            </button>
          </div>
        </div>
      )}

      {/* Wicket Modal */}
      {wicketModal && inn && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bpl-panel-gold rounded-3xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold uppercase text-[#E53935]">Record Wicket</h3>
              <button onClick={() => setWicketModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-400">Dismissal Type</label>
                <select value={wicketType} onChange={(e) => setWicketType(e.target.value as (typeof WICKET_TYPES)[number])} className="w-full mt-1 px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
                  {WICKET_TYPES.map((w) => <option key={w} value={w}>{w.replace('_', ' ')}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400">Dismissed Batter</label>
                <select value={dismissedId} onChange={(e) => setDismissedId(e.target.value)} className="w-full mt-1 px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
                  <option value={inn.strikerId || ''}>{inn.strikerName || 'Striker'}</option>
                  <option value={inn.nonStrikerId || ''}>{inn.nonStrikerName || 'Non-Striker'}</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400">Fielder / Keeper (optional)</label>
                <input value={fielderName} onChange={(e) => setFielderName(e.target.value)} placeholder="e.g. Aarav Kulkarni" className="w-full mt-1 px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm" />
              </div>
              <div>
                <label className="text-xs text-slate-400">Next Batter</label>
                <select value={newBatterId} onChange={(e) => setNewBatterId(e.target.value)} className="w-full mt-1 px-3 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm">
                  <option value="">Select Incoming Batter</option>
                  {battingSquad.filter((p) => p.id !== inn.strikerId && p.id !== inn.nonStrikerId).map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <button
              onClick={async () => {
                await scoreBall({
                  isWicket: true,
                  wicketType,
                  dismissedPlayerId: dismissedId || inn.strikerId,
                  fielderName: fielderName || null,
                  newBatterId: newBatterId || null,
                });
                setWicketModal(false);
                setFielderName('');
                setNewBatterId('');
              }}
              className="w-full py-3 rounded-xl bg-[#E53935] text-white font-bold text-sm hover:bg-red-600"
            >
              Confirm Wicket
            </button>
          </div>
        </div>
      )}

      {/* Edit Delivery Modal */}
      {editingDelivery && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bpl-panel-gold rounded-3xl p-6 max-w-sm w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold uppercase">Edit Ball {editingDelivery.overNumber}.{editingDelivery.ballInOver}</h3>
              <button onClick={() => setEditingDelivery(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-400">Runs off Bat</label>
                <input type="number" min={0} max={6} value={editRuns} onChange={(e) => setEditRuns(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-xl bg-[#050914] border border-white/15" />
              </div>
              <div>
                <label className="text-xs text-slate-400">Extra Type</label>
                <select value={editExtraType} onChange={(e) => setEditExtraType(e.target.value as DeliveryRow['extraType'])} className="w-full mt-1 px-3 py-2 rounded-xl bg-[#050914] border border-white/15">
                  <option value="NONE">None</option>
                  <option value="WIDE">Wide</option>
                  <option value="NO_BALL">No-Ball</option>
                  <option value="BYE">Bye</option>
                  <option value="LEG_BYE">Leg Bye</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400">Extra Runs</label>
                <input type="number" min={0} max={7} value={editExtraRuns} onChange={(e) => setEditExtraRuns(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-xl bg-[#050914] border border-white/15" />
              </div>
            </div>
            <button onClick={saveEditDelivery} className="w-full py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm">
              Save & Replay Scorecard
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

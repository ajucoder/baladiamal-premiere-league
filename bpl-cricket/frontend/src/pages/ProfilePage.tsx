import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User as UserIcon, Shield, ClipboardList, CheckCircle2, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, getErrorMessage } from '../services/api';
import { roleLabel } from '../utils/format';

export const ProfilePage: React.FC = () => {
  const { user, refreshProfile, logout, isAdmin, isScorer } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold uppercase">Sign In Required</h1>
        <p className="text-sm text-slate-400">Please log in to view and manage your profile.</p>
        <Link to="/login" className="inline-block px-5 py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm">Go to Login</Link>
      </div>
    );
  }

  const updateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(''); setErr('');
    try {
      await api.put('/auth/profile', { fullName, phone });
      await refreshProfile();
      setMsg('Profile updated successfully.');
    } catch (error) {
      setErr(getErrorMessage(error));
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(''); setErr('');
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword(''); setNewPassword('');
      setMsg('Password updated successfully.');
    } catch (error) {
      setErr(getErrorMessage(error));
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="bpl-panel-gold rounded-3xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#D8AC45]/20 border border-[#D8AC45]/50 flex items-center justify-center">
            <UserIcon className="w-8 h-8 text-[#F2D078]" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold uppercase">{user.fullName}</h1>
            <p className="text-sm text-slate-300">{user.email}</p>
            <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-[#7547D8]/25 border border-[#7547D8]/50 text-[#e4d9ff] text-[10px] font-bold uppercase tracking-widest">
              {roleLabel(user.role)}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {isScorer && (
            <Link to="/scorer" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7547D8] text-white text-xs font-bold">
              <ClipboardList className="w-4 h-4" /> Scorer Console
            </Link>
          )}
          {(isAdmin || user.role === 'EDITOR') && (
            <Link to="/admin" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D8AC45] text-[#050914] text-xs font-bold">
              <Shield className="w-4 h-4" /> Admin Panel
            </Link>
          )}
          <button
            onClick={async () => { await logout(); navigate('/'); }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 text-xs font-bold hover:bg-white/15"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </div>

      {msg && <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-sm flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> {msg}</div>}
      {err && <div className="p-3 rounded-xl bg-[#E53935]/15 border border-[#E53935]/40 text-red-300 text-sm">{err}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form onSubmit={updateProfile} className="bpl-panel rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold uppercase">Account Details</h2>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="w-full px-4 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm text-white" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone Number" className="w-full px-4 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm text-white" />
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm">Save Changes</button>
        </form>

        <form onSubmit={changePassword} className="bpl-panel rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold uppercase">Change Password</h2>
          <input required type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current Password" className="w-full px-4 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm text-white" />
          <input required type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New Password (min 6 chars)" className="w-full px-4 py-2.5 rounded-xl bg-[#050914] border border-white/15 text-sm text-white" />
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#7547D8] text-white font-bold text-sm">Update Password</button>
        </form>
      </div>
    </div>
  );
};

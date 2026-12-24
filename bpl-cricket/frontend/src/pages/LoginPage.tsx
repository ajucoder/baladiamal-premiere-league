import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, ClipboardList, UserCheck, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, getErrorMessage } from '../services/api';
import { BplLogo } from '../components/common/BplLogo';

type Mode = 'login' | 'register' | 'forgot';

export const LoginPage: React.FC = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const u = await login(email, password);
        if (u.role === 'SCORER') navigate('/scorer');
        else if (u.role === 'SUPER_ADMIN' || u.role === 'ADMIN' || u.role === 'EDITOR') navigate('/admin');
        else navigate('/profile');
      } else if (mode === 'register') {
        await register(fullName, email, password);
        navigate('/profile');
      } else {
        const { data } = await api.post('/auth/forgot-password', { email });
        setNotice(data.message);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-6 bpl-panel-gold rounded-3xl p-7 sm:p-9 space-y-6">
        <BplLogo size="md" showTagline />
        <div>
          <h1 className="font-display text-3xl font-bold uppercase">
            {mode === 'login' ? 'Sign In To BPL' : mode === 'register' ? 'Create Fan Account' : 'Reset Password'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Public fans can watch live matches without logging in. Staff sign in to manage or score.
          </p>
        </div>

        <div className="flex gap-2 p-1 rounded-xl bg-[#050914] border border-white/10">
          {(['login', 'register', 'forgot'] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => { setMode(m); setError(''); setNotice(''); }}
              className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition ${
                mode === m ? 'bg-[#D8AC45] text-[#050914]' : 'text-slate-400 hover:text-white'
              }`}
            >
              {m === 'forgot' ? 'Reset' : m}
            </button>
          ))}
        </div>

        {error && <div className="p-3 rounded-xl bg-[#E53935]/15 border border-[#E53935]/40 text-red-300 text-xs">{error}</div>}
        {notice && <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs">{notice}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <input
              required
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#050914] border border-white/15 text-sm text-white focus:border-[#D8AC45] focus:outline-none"
            />
          )}
          <input
            required
            type="email"
            placeholder="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-[#050914] border border-white/15 text-sm text-white focus:border-[#D8AC45] focus:outline-none"
          />
          {mode !== 'forgot' && (
            <input
              required
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#050914] border border-white/15 text-sm text-white focus:border-[#D8AC45] focus:outline-none"
            />
          )}
          <button
            disabled={loading}
            type="submit"
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D8AC45] to-[#F2D078] text-[#050914] font-bold text-sm hover:brightness-110 transition shadow-gold disabled:opacity-60"
          >
            {loading ? 'Processing...' : mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Request Reset Link'}
          </button>
        </form>
      </div>

      {/* Seeded Role Accounts Quick Fill */}
      <div className="lg:col-span-6 space-y-4">
        <div className="bpl-panel rounded-3xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#F2D078] font-display text-xl font-bold uppercase">
            <KeyRound className="w-5 h-5" /> Seeded Demo Accounts
          </div>
          <p className="text-xs text-slate-400">
            Click any role below to populate the login form and test role-based dashboards (real JWT + bcrypt auth verified on the backend):
          </p>
          <div className="space-y-2.5 pt-2">
            {[
              { icon: <Shield className="w-4 h-4 text-[#F2D078]" />, label: 'Super Admin', email: 'admin@bplcricket.com', pass: 'Admin@BPL2027', desc: 'Full league control, CRUD, users, audit logs' },
              { icon: <ClipboardList className="w-4 h-4 text-[#9A72F0]" />, label: 'Official Scorer', email: 'scorer@bplcricket.com', pass: 'Scorer@BPL2027', desc: 'Ball-by-ball live scoring console for assigned matches' },
              { icon: <UserCheck className="w-4 h-4 text-emerald-400" />, label: 'Media Editor', email: 'editor@bplcricket.com', pass: 'Editor@BPL2027', desc: 'Publish news articles & gallery highlights' },
              { icon: <UserCheck className="w-4 h-4 text-sky-400" />, label: 'Fan Viewer', email: 'fan@bplcricket.com', pass: 'Fan@BPL2027', desc: 'Standard spectator profile' },
            ].map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => fillDemo(acc.email, acc.pass)}
                className="w-full text-left p-3.5 rounded-xl bg-[#050914]/70 border border-white/10 hover:border-[#D8AC45]/50 transition flex items-start gap-3"
              >
                <div className="mt-0.5">{acc.icon}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-white">{acc.label}</span>
                    <span className="text-[10px] text-[#D8AC45] uppercase font-bold">Use →</span>
                  </div>
                  <div className="text-[11px] text-slate-300 font-mono mt-0.5">{acc.email} / {acc.pass}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{acc.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import {
  Menu,
  X,
  User as UserIcon,
  Shield,
  ClipboardList,
  LogOut,
  ChevronDown,
  Radio,
  Trophy,
} from 'lucide-react';
import { BplLogo } from '../components/common/BplLogo';
import { useAuth } from '../context/AuthContext';

export const MainLayout: React.FC = () => {
  const { user, isAdmin, isScorer, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
    setMobileOpen(false);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
      isActive ? 'text-[#F2D078] bg-[#D8AC45]/10' : 'text-slate-200 hover:text-white hover:bg-white/5'
    }`;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#050914] text-white">
        {/* Top Navbar */}
        <header className="sticky top-0 z-40 bg-[#050914]/88 backdrop-blur-xl border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <Link to="/" className="shrink-0" onClick={() => setMobileOpen(false)}>
              <BplLogo size="sm" />
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
              <NavLink to="/" end className={navLinkClass}>Home</NavLink>
              <NavLink to="/live" className={({ isActive }) => `inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition ${isActive ? 'bg-[#E53935]/20 text-[#ff8a80]' : 'text-[#ff8a80] hover:bg-[#E53935]/10'}`}>
                <span className="live-dot" /> Live
              </NavLink>

              {/* Matches Dropdown */}
              <div className="relative group">
                <button type="button" className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold text-slate-200 hover:text-white hover:bg-white/5">
                  Matches <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <div className="absolute left-0 top-full pt-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all w-48">
                  <div className="bpl-panel rounded-xl p-1.5 shadow-2xl border border-[#D8AC45]/25">
                    <Link to="/matches" className="block px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-white/10 hover:text-[#F2D078]">All Matches</Link>
                    <Link to="/matches/upcoming" className="block px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-white/10 hover:text-[#F2D078]">Upcoming Fixtures</Link>
                    <Link to="/matches/results" className="block px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-white/10 hover:text-[#F2D078]">Recent Results</Link>
                  </div>
                </div>
              </div>

              <NavLink to="/teams" className={navLinkClass}>Teams</NavLink>
              <NavLink to="/players" className={navLinkClass}>Players</NavLink>
              <NavLink to="/points-table" className={navLinkClass}>Points Table</NavLink>

              {/* Stats & League Dropdown */}
              <div className="relative group">
                <button type="button" className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold text-slate-200 hover:text-white hover:bg-white/5">
                  Stats <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <div className="absolute left-0 top-full pt-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all w-48">
                  <div className="bpl-panel rounded-xl p-1.5 shadow-2xl border border-[#D8AC45]/25">
                    <Link to="/stats" className="block px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-white/10 hover:text-[#F2D078]">Statistics & Caps</Link>
                    <Link to="/records" className="block px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-white/10 hover:text-[#F2D078]">All-Time Records</Link>
                    <Link to="/tournament" className="block px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-white/10 hover:text-[#F2D078]">Tournament Info</Link>
                  </div>
                </div>
              </div>

              {/* Media Dropdown */}
              <div className="relative group">
                <button type="button" className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold text-slate-200 hover:text-white hover:bg-white/5">
                  Media <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <div className="absolute left-0 top-full pt-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all w-48">
                  <div className="bpl-panel rounded-xl p-1.5 shadow-2xl border border-[#D8AC45]/25">
                    <Link to="/news" className="block px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-white/10 hover:text-[#F2D078]">Latest News</Link>
                    <Link to="/gallery" className="block px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-white/10 hover:text-[#F2D078]">Photo Gallery</Link>
                    <Link to="/highlights" className="block px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-white/10 hover:text-[#F2D078]">Video Highlights</Link>
                  </div>
                </div>
              </div>

              <NavLink to="/about" className={navLinkClass}>About</NavLink>
            </nav>

            {/* Right Auth / Role Actions */}
            <div className="hidden lg:flex items-center gap-2">
              {user ? (
                <>
                  {isScorer && (
                    <Link
                      to="/scorer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7547D8]/25 border border-[#7547D8]/50 text-[#e4d9ff] text-xs font-bold hover:bg-[#7547D8]/40 transition"
                    >
                      <ClipboardList className="w-3.5 h-3.5" /> Scorer
                    </Link>
                  )}
                  {(isAdmin || user.role === 'EDITOR') && (
                    <Link
                      to="/admin"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D8AC45]/20 border border-[#D8AC45]/50 text-[#F2D078] text-xs font-bold hover:bg-[#D8AC45]/30 transition"
                    >
                      <Shield className="w-3.5 h-3.5" /> Admin
                    </Link>
                  )}
                  <Link
                    to="/profile"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs font-semibold text-white hover:bg-white/10 transition"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-[#D8AC45]" /> {user.fullName.split(' ')[0]}
                  </Link>
                  <button
                    onClick={handleLogout}
                    title="Logout"
                    className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#D8AC45] to-[#F2D078] text-[#050914] text-xs font-bold uppercase tracking-wider hover:brightness-110 transition shadow-gold"
                >
                  Login
                </Link>
              )}
            </div>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-slate-200 hover:bg-white/10"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

          {/* Mobile Drawer */}
          {mobileOpen && (
            <div className="lg:hidden border-t border-white/10 bg-[#071426] px-4 py-4 space-y-1 max-h-[82vh] overflow-y-auto">
              {[
                ['/', 'Home'],
                ['/live', 'Live Scores'],
                ['/matches', 'All Matches'],
                ['/matches/upcoming', 'Upcoming Matches'],
                ['/matches/results', 'Recent Results'],
                ['/teams', 'Teams'],
                ['/players', 'Players'],
                ['/points-table', 'Points Table'],
                ['/stats', 'Statistics & Caps'],
                ['/records', 'Records'],
                ['/tournament', 'Tournament'],
                ['/news', 'News'],
                ['/gallery', 'Photo Gallery'],
                ['/highlights', 'Video Highlights'],
                ['/about', 'About BPL'],
                ['/contact', 'Contact'],
              ].map(([to, label]) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className="block px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-200 hover:bg-white/10 hover:text-[#F2D078]"
                >
                  {label}
                </Link>
              ))}
              <div className="pt-3 mt-3 border-t border-white/10 space-y-2">
                {user ? (
                  <>
                    {isScorer && (
                      <Link to="/scorer" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 rounded-lg bg-[#7547D8]/25 text-[#e4d9ff] text-sm font-bold">
                        Scorer Dashboard
                      </Link>
                    )}
                    {(isAdmin || user.role === 'EDITOR') && (
                      <Link to="/admin" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 rounded-lg bg-[#D8AC45]/20 text-[#F2D078] text-sm font-bold">
                        Admin Dashboard
                      </Link>
                    )}
                    <Link to="/profile" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 rounded-lg bg-white/5 text-white text-sm font-semibold">
                      My Profile ({user.fullName})
                    </Link>
                    <button onClick={handleLogout} className="w-full text-left px-3 py-2.5 rounded-lg text-red-400 text-sm font-semibold hover:bg-white/5">
                      Logout
                    </button>
                  </>
                ) : (
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="block text-center px-4 py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] text-sm font-bold">
                    Login / Register
                  </Link>
                )}
              </div>
            </div>
          )}
        </header>

        {/* Page Content */}
        <main className="flex-1">
          <Outlet />
        </main>

        {/* Footer */}
        <footer className="mt-20 border-t border-white/10 bg-[#04070F]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-4">
              <BplLogo size="md" showTagline />
              <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                The official digital cricket broadcasting and live ball-by-ball scoring platform for the Baladiamal Premiere League 2027.
              </p>
              <div className="inline-flex items-center gap-2 text-xs text-emerald-400 font-semibold">
                <Radio className="w-3.5 h-3.5" /> Powered by Real-Time Socket.IO Scoring Engine
              </div>
            </div>

            <div>
              <h4 className="font-display text-sm uppercase tracking-widest text-[#D8AC45] mb-3 font-bold">Match Hub</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><Link to="/live" className="hover:text-white transition">Live Scores</Link></li>
                <li><Link to="/matches" className="hover:text-white transition">All Matches</Link></li>
                <li><Link to="/matches/upcoming" className="hover:text-white transition">Upcoming Fixtures</Link></li>
                <li><Link to="/matches/results" className="hover:text-white transition">Recent Results</Link></li>
                <li><Link to="/points-table" className="hover:text-white transition">Points Table</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-display text-sm uppercase tracking-widest text-[#D8AC45] mb-3 font-bold">League & Stats</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><Link to="/teams" className="hover:text-white transition">Franchise Teams</Link></li>
                <li><Link to="/players" className="hover:text-white transition">Player Directory</Link></li>
                <li><Link to="/stats" className="hover:text-white transition">Orange & Purple Caps</Link></li>
                <li><Link to="/records" className="hover:text-white transition">Tournament Records</Link></li>
                <li><Link to="/tournament" className="hover:text-white transition">BPL 2027 Format</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-display text-sm uppercase tracking-widest text-[#D8AC45] mb-3 font-bold">Media & Official</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><Link to="/news" className="hover:text-white transition">Latest Cricket News</Link></li>
                <li><Link to="/gallery" className="hover:text-white transition">Photo Gallery</Link></li>
                <li><Link to="/highlights" className="hover:text-white transition">Video Highlights</Link></li>
                <li><Link to="/about" className="hover:text-white transition">About BPL</Link></li>
                <li><Link to="/contact" className="hover:text-white transition">Contact Us</Link></li>
              </ul>
            </div>
          </div>

          <div className="border-t border-white/10 py-5 px-4 text-center text-xs text-slate-500">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
              <span>© {new Date().getFullYear()} Baladiamal Premiere League (BPL). All rights reserved.</span>
              <span className="inline-flex items-center gap-1.5 text-[#D8AC45]/80">
                <Trophy className="w-3.5 h-3.5" /> THE GAME. THE GLORY. THE LEAGUE.
              </span>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
};

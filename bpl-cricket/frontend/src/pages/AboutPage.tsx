import React from 'react';
import { Link } from 'react-router-dom';
import { Trophy, Shield, Radio, Users } from 'lucide-react';
import { BplLogo } from '../components/common/BplLogo';

export const AboutPage: React.FC = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-12">
    <div className="bpl-panel-gold rounded-3xl p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
      <div className="lg:col-span-7 space-y-5">
        <BplLogo size="lg" showTagline />
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase leading-tight">
          Built For Champions. <span className="bpl-gold-text">Powered For Fans.</span>
        </h1>
        <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
          The Baladiamal Premiere League (BPL) was founded to celebrate high-voltage T20 cricket, discover emerging regional stars, and deliver an international-grade stadium and digital broadcast experience to every fan.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link to="/live" className="px-5 py-2.5 rounded-xl bg-[#D8AC45] text-[#050914] font-bold text-sm hover:bg-[#F2D078] transition">
            Watch Live Scores
          </Link>
          <Link to="/contact" className="px-5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white font-semibold text-sm hover:bg-white/15 transition">
            Get in Touch
          </Link>
        </div>
      </div>
      <div className="lg:col-span-5 flex justify-center">
        <img src="/images/bpl-trophy.jpg" alt="BPL Trophy" className="rounded-3xl max-w-[300px] border border-[#D8AC45]/45 shadow-2xl" />
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
      {[
        { icon: <Trophy className="w-6 h-6 text-[#D8AC45]" />, title: 'Elite Competition', desc: 'Six fiercely competitive franchises competing across iconic floodlit venues.' },
        { icon: <Radio className="w-6 h-6 text-[#E53935]" />, title: 'Real-Time Scoring', desc: 'Ball-by-ball Socket.IO engine updating thousands of viewers instantaneously.' },
        { icon: <Shield className="w-6 h-6 text-[#9A72F0]" />, title: 'Integrity & Audits', desc: 'Role-protected scoring console with transactional event replay and audit logs.' },
        { icon: <Users className="w-6 h-6 text-emerald-400" />, title: 'Community First', desc: 'Connecting players, coaches, officials, sponsors, and passionate supporters.' },
      ].map((f) => (
        <div key={f.title} className="bpl-panel rounded-2xl p-6 space-y-3">
          {f.icon}
          <h2 className="font-display text-xl font-bold uppercase">{f.title}</h2>
          <p className="text-xs text-slate-400 leading-relaxed">{f.desc}</p>
        </div>
      ))}
    </div>
  </div>
);

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Trophy, Zap, AlertOctagon } from 'lucide-react';

export interface ScoreEventState {
  eventType: string;
  bannerTitle?: string;
  bannerSubtitle?: string;
  timestamp: string;
}

const STYLE_BY_EVENT: Record<string, { bg: string; border: string; icon: React.ReactNode; label: string }> = {
  SIX: {
    bg: 'from-[#7547D8]/95 via-[#5B21B6]/95 to-[#071426]/95',
    border: 'border-[#F2D078]',
    icon: <Flame className="w-9 h-9 text-[#F2D078]" />,
    label: 'MAXIMUM SIX!',
  },
  FOUR: {
    bg: 'from-[#D8AC45]/95 via-[#B88628]/95 to-[#071426]/95',
    border: 'border-white',
    icon: <Zap className="w-9 h-9 text-[#050914]" />,
    label: 'BOUNDARY FOUR!',
  },
  WICKET: {
    bg: 'from-[#E53935]/95 via-[#991B1B]/95 to-[#050914]/95',
    border: 'border-[#F2D078]',
    icon: <AlertOctagon className="w-9 h-9 text-white" />,
    label: 'WICKET!',
  },
  MATCH_COMPLETE: {
    bg: 'from-[#D8AC45]/95 via-[#7547D8]/95 to-[#071426]/95',
    border: 'border-[#F2D078]',
    icon: <Trophy className="w-9 h-9 text-white" />,
    label: 'MATCH COMPLETE!',
  },
};

export const ScoreEventOverlay: React.FC<{ event: ScoreEventState | null }> = ({ event }) => {
  const cfg = event ? STYLE_BY_EVENT[event.eventType] : null;
  return (
    <AnimatePresence>
      {event && cfg && (
        <motion.div
          key={event.timestamp}
          initial={{ opacity: 0, y: -32, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -24, scale: 0.94 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-lg pointer-events-none"
          role="status"
          aria-live="assertive"
        >
          <div className={`rounded-2xl p-4 sm:p-5 bg-gradient-to-r ${cfg.bg} border-2 ${cfg.border} shadow-2xl flex items-center gap-4`}>
            <div className="shrink-0">{cfg.icon}</div>
            <div className="min-w-0">
              <div className={`font-display text-2xl sm:text-3xl font-bold tracking-wider uppercase ${event.eventType === 'FOUR' ? 'text-[#050914]' : 'text-white'}`}>
                {event.bannerTitle || cfg.label}
              </div>
              {event.bannerSubtitle && (
                <p className={`text-xs sm:text-sm line-clamp-2 mt-0.5 ${event.eventType === 'FOUR' ? 'text-[#071426] font-medium' : 'text-white/90'}`}>
                  {event.bannerSubtitle}
                </p>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
